/**
 * Schritte: Für jeden Laufweg werden feste Aufsetzpunkte auf dem Boden berechnet. Ein Standfuß
 * bleibt genau dort, bis er abhebt – die Figur rutscht nicht über das Feld.
 */
import type { MoveStyle, Vec2 } from '../domain/schema';
import type { Foot } from './body';
import { clamp, smooth01, wrapAngle } from './math3';

interface StyleDef {
  /** Schrittlänge in m */
  step: number;
  /** Anteil Flugphase je Schritt (0 = Gehen) */
  flight: number;
  /** Fußhöhe in der Schwungphase */
  lift: number;
  /** halbe Spurbreite */
  width: number;
  /** Abdruck der Ferse beim Abheben */
  push: number;
}
const DEF: Record<MoveStyle, StyleDef> = {
  walk: { step: 0.68, flight: 0, lift: 0.07, width: 0.09, push: 0.9 },
  jog: { step: 0.95, flight: 0.1, lift: 0.24, width: 0.08, push: 1.1 },
  run: { step: 1.2, flight: 0.16, lift: 0.34, width: 0.07, push: 1.2 },
  sprint: { step: 1.55, flight: 0.22, lift: 0.42, width: 0.06, push: 1.25 },
  approach: { step: 1.15, flight: 0.14, lift: 0.26, width: 0.1, push: 1.1 },
  skip: { step: 0.95, flight: 0.14, lift: 0.42, width: 0.09, push: 0.8 },
  back: { step: 0.62, flight: 0.05, lift: 0.12, width: 0.13, push: 0.4 },
  crossover: { step: 0.95, flight: 0.1, lift: 0.18, width: 0.12, push: 0.8 },
  shuffle: { step: 0.75, flight: 0, lift: 0.07, width: 0.27, push: 0.2 },
};

export interface GaitState {
  /** Fortschritt in Schritten */
  step: number;
  /** 1 = linker Fuß setzt vorn auf, −1 = rechter */
  w: number;
  feet: [Foot, Foot];
}

/**
 * @param from,to Laufweg (Füße kommen unter der Endposition an)
 * @param s Weganteil 0…1 (Position des Körpers auf dem Weg)
 * @param heading Blickrichtung; bei Seitwärtsschritten verschieden von der Laufrichtung
 */
export function gaitAt(from: Vec2, to: Vec2, s: number, style: MoveStyle, heading: number, ground: (x: number, y: number) => number): GaitState {
  const def = DEF[style];
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const D = Math.hypot(dx, dy);
  const ux = D > 1e-6 ? dx / D : 0;
  const uy = D > 1e-6 ? dy / D : 0;
  const u = clamp(s, 0, 1);
  // rechts der Blickrichtung (Feldkoordinaten)
  const rx = Math.cos(heading);
  const ry = Math.sin(heading);
  const lateral = ux * rx + uy * ry;
  const place = (d: number, side: -1 | 1, width: number, lift: number, pitch: number, yaw: number): Foot => {
    const x = from[0] + ux * d + rx * side * width;
    const y = from[1] + uy * d + ry * side * width;
    return { x, y, h: ground(x, y) + lift, yaw, pitch };
  };

  if (style === 'shuffle' && Math.abs(lateral) > 0.45) {
    // Nachstellschritte: vorderer Fuß öffnet, hinterer schließt – Füße kreuzen nie
    const M = Math.max(1, Math.round(D / def.step));
    const q = u * M;
    const j = Math.min(M - 1, Math.floor(q));
    const f = q - j;
    const S = D / M;
    const lead = lateral > 0 ? 1 : -1;
    const foot = (side: -1 | 1): Foot => {
      const v = side === lead ? clamp(f / 0.55, 0, 1) : clamp((f - 0.42) / 0.58, 0, 1);
      const e = smooth01(v);
      return place((j + e) * S, side, def.width, def.lift * Math.sin(Math.PI * v), 0.12 + def.push * Math.sin(Math.PI * v), heading + side * 0.15);
    };
    return { step: q, w: 0, feet: [foot(-1), foot(1)] };
  }

  const M = Math.max(2, Math.round(D / def.step) + 1);
  const L = D / M;
  const q = u * M;
  const fl = def.flight;
  // Aufsetzpunkt k (Fuß wechselt mit k): Start und Ende mit beiden Füßen am Platz
  const plant = (k: number) => (k <= 0 ? 0 : k >= M - 1 ? D : (k + 0.5) * L);
  // gerader Index = linker Fuß; beim Anlauf ist der vorletzte Schritt rechts, der letzte links (Rechtshänder)
  const parity = (M % 2 === 0 ? 0 : 1) as 0 | 1;
  const forward = Math.abs(lateral) < 0.8 && ux * Math.sin(heading) - uy * Math.cos(heading) > 0;
  const foot = (side: -1 | 1): Foot => {
    const mine = side < 0 ? parity : 1 - parity;
    const yaw = heading + side * 0.08;
    // k0 = letzter Aufsetzpunkt dieses Fußes, dessen Standphase begonnen hat
    let k = Math.floor(q - fl);
    if (((k % 2) + 2) % 2 !== mine) k--;
    k = Math.max(k, -1 + ((((-1 % 2) + 2) % 2) !== mine ? 1 : 0));
    const width = def.width;
    // Abheben und Aufsetzen; der erste und letzte Schritt liegen vollständig im Laufweg
    const leave = Math.max(0, k + 1 - fl);
    const arrive = Math.min(M, k + 2 + fl);
    if (k >= M - 1 || q <= leave) {
      // Stand: Ferse hebt gegen Ende der Stützphase ab
      const roll = k >= M - 1 ? 0 : smooth01((q - (k + 0.55)) / 0.5);
      return place(plant(k), side, width, 0, forward ? def.push * 0.6 * roll : 0.15, yaw);
    }
    const v = clamp((q - leave) / Math.max(1e-6, arrive - leave), 0, 1);
    const e = v * v * (3 - 2 * v) * 0.6 + v * 0.4;
    const d = plant(k) + (plant(Math.min(k + 2, M)) - plant(k)) * e;
    // Fuß schwingt hinten hoch (Anfersen) und setzt vorn mit der Ferse bzw. flach auf
    const arc = Math.sin(Math.PI * Math.pow(v, 0.8));
    const pitch = forward ? def.push * (1 - smooth01(v / 0.85)) - 0.22 * smooth01((v - 0.7) / 0.2) * (1 - smooth01((v - 0.92) / 0.08)) : 0.3 * Math.sin(Math.PI * v) + 0.15;
    return place(d, side, width, def.lift * arc, Math.max(-0.25, pitch), yaw);
  };
  // Arm-/Hüftschwung: Kosinus zwischen den Aufsetzzeiten beider Füße (Fuß k setzt bei q ≈ k auf)
  const amp = smooth01(q / 0.6) * smooth01((M - q) / 0.6);
  const w = Math.cos(Math.PI * (q - parity)) * amp;
  return { step: q, w, feet: [foot(-1), foot(1)] };
}

// ------------------------------------------------------------------ Füße im Stand

interface PlantedFoot extends Foot {
  u: number;
  from: Foot;
  dur: number;
  /** Restversatz zur Vorgabe (klingt ab) */
  off: [number, number, number, number, number];
}

const angDiff = (a: number, b: number) => wrapAngle(a - b);

/**
 * Hält die Füße einer Figur zwischen den Bewegungen am Boden: Ändert sich die gewünschte
 * Fußstellung (Drehung, neue Haltung), folgt ein kurzer Schritt statt eines Rutschens.
 */
export class FootPlanter {
  private f: PlantedFoot[] | null = null;
  private driven = true;

  reset() {
    this.f = null;
  }

  /**
   * @param want gewünschte Füße (Welt)
   * @param drive true: Vorgabe exakt übernehmen (Laufen, Sprung, Übungen mit eigener Fußführung)
   */
  update(want: [Foot, Foot], drive: boolean, dt: number): [Foot, Foot] {
    if (!this.f) {
      this.f = want.map((w) => ({ ...w, u: 1, from: { ...w }, dur: 0.2, off: [0, 0, 0, 0, 0] })) as PlantedFoot[];
      this.driven = drive;
      return want;
    }
    const f = this.f;
    if (drive) {
      const k = Math.exp(-dt * 16);
      f.forEach((p, i) => {
        const w = want[i];
        if (!this.driven) p.off = [p.x - w.x, p.y - w.y, p.h - w.h, angDiff(p.yaw, w.yaw), p.pitch - w.pitch];
        else p.off = p.off.map((v) => v * k) as PlantedFoot['off'];
        p.x = w.x + p.off[0];
        p.y = w.y + p.off[1];
        p.h = Math.max(w.h, w.h + p.off[2]);
        p.yaw = w.yaw + p.off[3];
        p.pitch = w.pitch + p.off[4];
        p.u = 1;
      });
      this.driven = true;
      return [f[0], f[1]];
    }
    if (this.driven) f.forEach((p) => (p.u = 1));
    this.driven = false;
    f.forEach((p, i) => {
      const w = want[i];
      const other = f[1 - i];
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      const turn = Math.abs(angDiff(p.yaw, w.yaw));
      if (p.u >= 1 && (d > 0.06 || turn > 0.32) && (other.u >= 1 || other.u > 0.55 || d > 0.4)) {
        p.from = { x: p.x, y: p.y, h: p.h, yaw: p.yaw, pitch: p.pitch };
        p.u = 0;
        p.dur = 0.17 + Math.min(0.12, d * 0.2);
      }
      if (p.u < 1) {
        p.u = Math.min(1, p.u + dt / p.dur);
        const e = smooth01(p.u);
        const lift = Math.min(0.11, 0.03 + d * 0.25 + turn * 0.03);
        p.x = p.from.x + (w.x - p.from.x) * e;
        p.y = p.from.y + (w.y - p.from.y) * e;
        p.h = p.from.h + (w.h - p.from.h) * e + lift * Math.sin(Math.PI * p.u);
        p.yaw = p.from.yaw + angDiff(w.yaw, p.from.yaw) * e;
        p.pitch = p.from.pitch + (w.pitch - p.from.pitch) * e + 0.35 * Math.sin(Math.PI * p.u);
      } else {
        const k = 1 - Math.exp(-dt * 18);
        p.h += (w.h - p.h) * k;
        p.pitch += (w.pitch - p.pitch) * k;
      }
    });
    return [f[0], f[1]];
  }
}
