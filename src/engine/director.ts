/**
 * Regie: berechnet vorab, wohin die Kamera schaut und wie schnell abgespielt wird.
 *
 * Kamera: Zu jedem Zeitpunkt gibt es einen Bereich, der groß im Bild sein soll – der handelnde
 * Spieler, der Ball und rechtzeitig der nächste Spieler. Der Verlauf wird über die Zeit geglättet
 * (mit Vorausschau), damit die Kamera ruhig mitfährt und schon da ist, bevor etwas passiert.
 *
 * Tempo: Rund um Ballkontakte der verfolgten Aktion läuft die Szene in Zeitlupe, Leerlauf schneller.
 */
import type { TouchAct } from '../domain/schema';
import { TOUCH_WINDOW, halfAirtime } from './constants';
import { add, clamp, cross, dot, mul, norm, smooth01, sub, type V3 } from './math3';
import { actorPosAt, evaluate, type CompiledScene, type CompiledTouch } from './timeline';

const DT = 0.1;

export interface Shot {
  /** Mittelpunkt des Bildausschnitts (Feld x, y und Höhe) */
  x: number;
  y: number;
  z: number;
  /** halbe Ausdehnung in Feldbreite (x), Feldlänge (y) und Höhe */
  hx: number;
  hy: number;
  hz: number;
}
const SHOT_KEYS = ['x', 'y', 'z', 'hx', 'hy', 'hz'] as const;

export interface Direction {
  /** Kameraseite: +1 = Seitenlinie x > 0, −1 = gegenüber (weniger verdeckte Aktionen) */
  side: 1 | -1;
  /** verfolgte Ballkontakte */
  hero: CompiledTouch[];
  /** Spieler, die gerade gezeigt werden sollen (nie ausblenden) */
  focus(t: number): Set<string> | undefined;
  /** waagerechte Blickrichtung (Ziel → Kamera, Feld x/y) zum Zeitpunkt t */
  view(t: number): [number, number];
  shot(t: number): Shot;
  rate(t: number): number;
  /** Dauer eines Durchlaufs in Echtzeit bei automatischem Tempo */
  realDuration: number;
}

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}
const grow = (b: Box | null, x: number, y: number, z0: number, z1: number, r: number): Box =>
  b
    ? { x0: Math.min(b.x0, x - r), x1: Math.max(b.x1, x + r), y0: Math.min(b.y0, y - r), y1: Math.max(b.y1, y + r), z0: Math.min(b.z0, z0), z1: Math.max(b.z1, z1) }
    : { x0: x - r, x1: x + r, y0: y - r, y1: y + r, z0, z1 };
const spread = (b: Box) => Math.max(b.x1 - b.x0, b.y1 - b.y0);

/** Reichweite, bis zu der zwei Spieler gemeinsam im Bild bleiben */
const PAIR = 4.4;
/** Gruppen bis zu dieser Ausdehnung werden zusammen gezeigt */
const GROUP = 5;

/**
 * Verfolgte Aktionskette: ein Ball wird vom ersten bis zum letzten Kontakt begleitet, danach
 * wechselt die Regie zum Ball mit dem nächsten Kontakt.
 */
function heroChain(cs: CompiledScene): CompiledTouch[] {
  const chain: CompiledTouch[] = [];
  let i = 0;
  const all = cs.touches;
  while (i < all.length) {
    const start = all[i];
    // bei gleichzeitigem Beginn bevorzugt die Aktion von Team A mit der längsten Kette
    const same = all.filter((t) => t.t >= start.t && t.t < start.t + 0.25 && all.find((q) => q.ball === t.ball && q.t >= start.t) === t);
    const score = (t: CompiledTouch) => all.filter((q) => q.ball === t.ball && q.t >= t.t).length + (cs.actors.get(t.actor)!.team === 'A' ? 0.5 : 0);
    const pick = same.reduce((a, b) => (score(b) > score(a) ? b : a), start);
    let last = pick;
    for (const q of all) {
      if (q.ball !== pick.ball || q.t < pick.t) continue;
      // lange Pause am selben Ball: zu einer anderen Aktion wechseln
      if (q !== pick && q.t - last.t > 3.2) break;
      chain.push(q);
      last = q;
    }
    const lastT = last.t;
    i = all.findIndex((t) => t.t > lastT + 1.2);
    if (i < 0) break;
  }
  return chain;
}

/** Aktionen, bei denen die Technik im Mittelpunkt steht (Zeitlupe) */
const SLOW: Partial<Record<TouchAct, [number, number, number]>> = {
  // [Beginn vor Kontakt, Ende nach Kontakt, Tempo]
  serve: [0.95, 0.3, 0.45],
  jumpserve: [0.9, 0.35, 0.4],
  underserve: [0.45, 0.25, 0.5],
  attack: [0.55, 0.3, 0.38],
  tip: [0.55, 0.3, 0.42],
  block: [0.5, 0.3, 0.42],
  standattack: [0.45, 0.2, 0.55],
  hit: [0.4, 0.2, 0.6],
  pass: [0.32, 0.24, 0.45],
  dig: [0.32, 0.24, 0.45],
  set: [0.3, 0.24, 0.45],
  overhead: [0.3, 0.24, 0.45],
  jumpset: [0.45, 0.3, 0.42],
};

export function direct(cs: CompiledScene): Direction {
  const n = Math.max(2, Math.ceil(cs.duration / DT) + 1);
  const hero = heroChain(cs);
  const poses = cs.scene.poses.filter((p) => p.pose !== 'ready' && p.pose !== 'stand' && cs.actors.has(p.a));
  const boxes: Box[] = [];
  let lastHero: string | undefined;

  for (let i = 0; i < n; i++) {
    const t = Math.min(cs.duration, i * DT);
    const f = evaluate(cs, t);
    const at = new Map(f.actors.map((a) => [a.id, a]));
    let b: Box | null = null;
    const body = (id: string) => {
      const a = at.get(id)!;
      const low = a.motion === 'plank' || a.motion === 'pushup' || a.motion === 'climber' || a.motion === 'lie' || a.motion === 'sit';
      const reach = a.tau !== undefined && a.motion !== 'catch' && a.motion !== 'pass' && a.motion !== 'dig' ? 2.35 : 1.95;
      b = grow(b, a.x, a.y, a.ground, low ? a.ground + 1.1 : Math.max(a.z, a.ground) + reach, low ? 1.0 : 0.55);
    };

    // 1. Ballaktion: voriger und nächster Spieler der verfolgten Kette
    let prev: CompiledTouch | undefined;
    let next: CompiledTouch | undefined;
    for (const tc of hero) {
      if (tc.t <= t) prev = tc;
      else {
        next = tc;
        break;
      }
    }
    const nextLead = next ? Math.max(1.0, TOUCH_WINDOW[next.act][0] + 0.25) : 0;
    const flying = prev && next && prev.ball === next.ball;
    const gap = prev && next ? Math.hypot(at.get(prev.actor)!.x - at.get(next.actor)!.x, at.get(prev.actor)!.y - at.get(next.actor)!.y) : 0;
    const prevLive = prev && (t - prev.t < (flying ? 0.55 : 1.1) || (flying && gap <= PAIR));
    const nextLive = next && (next.t - t < nextLead || flying);
    if (prevLive || nextLive) {
      const p = prevLive ? at.get(prev!.actor)! : undefined;
      const q = nextLive ? at.get(next!.actor)! : undefined;
      const far = p && q ? gap : 0;
      const ball = f.balls.find((x) => x.id === (nextLive ? next! : prev!).ball && x.visible);
      if (p && q && far > PAIR) {
        // weite Bälle (Aufschlag): erst beim Schlagenden bleiben, dann rechtzeitig zum Nächsten
        const u = (t - prev!.t) / (next!.t - prev!.t);
        const b0 = f.balls.find((x) => x.id === next!.ball && x.visible);
        if (u < 0.14) body(prev!.actor);
        else if (u < (far > 7.5 ? 0.58 : 0.42) && b0) {
          // unterwegs: dem Ball folgen
          b = grow(b, b0.pos[0], b0.pos[1], Math.max(0, b0.pos[2] - 2.4), b0.pos[2] + 0.3, 1.0);
        } else body(next!.actor);
      } else {
        if (p) body(prev!.actor);
        if (q) body(next!.actor);
      }
      if (ball && b) {
        // Ball mitnehmen, solange er in Reichweite des Ausschnitts ist
        const c: Box = b;
        const dx = Math.max(c.x0 - ball.pos[0], ball.pos[0] - c.x1, 0);
        const dy = Math.max(c.y0 - ball.pos[1], ball.pos[1] - c.y1, 0);
        const d = Math.hypot(dx, dy);
        if (d < 3.6) b = grow(b, ball.pos[0], ball.pos[1], c.z0, Math.max(c.z1, Math.min(5, ball.pos[2] + 0.2)), 0.2);
      }
      lastHero = (nextLive ? next! : prev!).actor;
    } else {
      // 2. Übung ohne Ball: wer gerade etwas tut; 3. sonst wer läuft
      const active = poses.filter((p) => t >= p.t - 0.5 && t <= p.t + p.d + 0.2).map((p) => p.a);
      const moving = f.actors.filter((a) => a.motion === 'move').map((a) => a.id);
      const list = active.length ? active : moving;
      if (list.length) {
        const main = lastHero && list.includes(lastHero) ? lastHero : (list.find((id) => cs.actors.get(id)!.team !== 'C') ?? list[0]);
        lastHero = main;
        body(main);
        // Nachbarn mit aufnehmen, solange die Gruppe kompakt bleibt
        const m = at.get(main)!;
        const others = [...new Set(list)].filter((id) => id !== main).sort((x, y) => Math.hypot(at.get(x)!.x - m.x, at.get(x)!.y - m.y) - Math.hypot(at.get(y)!.x - m.x, at.get(y)!.y - m.y));
        // Kleingruppen ohne Ball ganz zeigen, statt die vorderste Person anzuschneiden
        const limit = !hero.length && others.length <= 3 ? GROUP * 1.6 : GROUP;
        for (const id of others) {
          const keep: Box | null = b;
          body(id);
          if (b && spread(b) > limit) b = keep;
        }
      }
    }
    if (!b) {
      // Pause: Ausschnitt halten, am Anfang der Spieler mit der ersten Aktion
      if (boxes.length) b = boxes[boxes.length - 1];
      else {
        const first = hero[0]?.actor ?? poses[0]?.a ?? cs.scene.moves[0]?.a ?? f.actors[0].id;
        lastHero = at.has(first) ? first : f.actors[0].id;
        body(lastHero);
      }
    }
    boxes.push(b!);
  }

  // Ausdehnung vorausschauend weiten (Maximum ±0,35 s), dann alles glätten
  const raw = boxes.map((b) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, hx: (b.x1 - b.x0) / 2, hy: (b.y1 - b.y0) / 2, hz: (b.z1 - b.z0) / 2 }));
  const wide = raw.map((s, i) => {
    const o = { ...s };
    for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) {
      o.hx = Math.max(o.hx, Math.min(raw[j].hx, s.hx + 1.2));
      o.hy = Math.max(o.hy, Math.min(raw[j].hy, s.hy + 1.2));
      o.hz = Math.max(o.hz, raw[j].hz);
    }
    return o;
  });
  const smooth = pushIn(cs, hero, calmPans(gauss(wide, 3), gauss(wide, 9)));

  const side = chooseSide(cs, hero);
  // Aktionen am Netz schräg über das Netz hinweg zeigen: Blocker und Angreifer stehen dann nicht hintereinander
  const atNet = hero.filter((h) => Math.abs(h.point[1]) < 2.5);
  const across = cs.scene.noNet ? 0 : Math.sign(atNet.reduce((n, h) => n - Math.sign(h.point[1]), 0)) || (atNet.length ? -1 : 0);
  const fixed = hero.length ? undefined : profileView(cs, poses);
  const rates = tempo(cs, hero);
  const at = (t: number) => {
    const x = clamp(t / DT, 0, n - 1);
    const i = Math.min(n - 2, Math.floor(x));
    return { i, u: x - i };
  };
  const dir: Direction = {
    side: fixed ? (fixed[0] >= 0 ? 1 : -1) : side,
    hero,
    view(t) {
      if (fixed) return fixed;
      // leicht von vorn (vom Netz aus gesehen), damit Gesicht, Arme und Schlagbewegung sichtbar sind
      const { i, u } = at(t);
      const y = smooth[i].y + (smooth[i + 1].y - smooth[i].y) * u;
      const g = across ? Math.exp(-((y / 2.2) ** 2)) : 0;
      return [side, -0.42 * Math.tanh(y / 2.5) * (1 - g) + 0.72 * across * g];
    },
    focus(t) {
      if (!hero.length) return undefined;
      const k = hero.findIndex((h) => h.t > t);
      const i1 = k < 0 ? hero.length - 1 : k;
      return new Set([hero[i1].actor, hero[Math.max(0, i1 - 1)].actor]);
    },
    shot(t) {
      const { i, u } = at(t);
      const o = {} as Shot;
      for (const k of SHOT_KEYS) o[k] = smooth[i][k] + (smooth[i + 1][k] - smooth[i][k]) * u;
      return o;
    },
    rate(t) {
      const { i, u } = at(t);
      return rates[i] + (rates[i + 1] - rates[i]) * u;
    },
    realDuration: 0,
  };
  // schnelle Kamerafahrten (Aufschlag quer übers Feld) laufen langsamer, damit das Auge folgt
  const cams = Array.from({ length: n }, (_, i) => cameraAt(dir, i * DT, 1.6).pos);
  const limited = rates.map((r, i) => {
    const j = Math.min(n - 1, i + 1);
    const v = Math.hypot(cams[j][0] - cams[i][0], cams[j][1] - cams[i][1], cams[j][2] - cams[i][2]) / DT;
    return v > 8 ? Math.min(r, Math.max(0.45, 8 / v)) : r;
  });
  for (let i = 0; i < n; i++) rates[i] = (limited[Math.max(0, i - 1)] + limited[i] * 2 + limited[Math.min(n - 1, i + 1)]) / 4;
  for (let i = 0; i < n - 1; i++) dir.realDuration += DT / rates[i];
  return dir;
}

export const AUTO_FOV = 34;

export interface CameraFrame {
  /** three.js-Koordinaten */
  pos: V3;
  target: V3;
  right: V3;
  up: V3;
  dir: V3;
}

/** Kameraposition, bei der der Ausschnitt zum Zeitpunkt t vollständig und möglichst groß im Bild ist */
export function cameraAt(d: Direction, t: number, aspect: number): CameraFrame {
  const s = d.shot(t);
  // nah = etwa Augenhöhe, weit = erhöht, Bodenübungen etwas von oben
  const wide = clamp((Math.max(s.hx, s.hy) - 1.2) / 3.5, 0, 1);
  const low = clamp((1 - s.hz) / 0.4, 0, 1);
  const [ax, ay] = d.view(t);
  const l = Math.hypot(ax, ay);
  const dir = norm([ax / l, 0.18 + 0.3 * wide + 0.2 * low, ay / l]);
  const right = norm(cross([0, 1, 0], dir));
  const up = cross(dir, right);
  const tan = Math.tan(((AUTO_FOV / 2) * Math.PI) / 180);
  const tanU = tan * aspect * 0.95;
  // Mitte minimal nach oben versetzt: Platz für den Bodenschatten; Hinweise stehen unter dem Bild
  const shift = tan * 0.02;
  let D = 3.2;
  for (let i = 0; i < 8; i++) {
    const p: V3 = [i & 1 ? s.hx : -s.hx, i & 2 ? s.hz : -s.hz, i & 4 ? s.hy : -s.hy];
    const along = dot(p, dir);
    const v = dot(p, up);
    D = Math.max(D, Math.abs(dot(p, right)) / tanU + along, (v > 0 ? v / (tan * 0.97 - shift) : -v / (tan * 0.97 - shift * 1.2)) + along);
  }
  const target = add([s.x, s.z, s.y], mul(up, -D * shift));
  return { pos: add(target, mul(dir, D)), target, right, up, dir };
}

/** Bildposition eines Feldpunkts: −1…1 waagerecht und senkrecht */
export function project(c: CameraFrame, p: [number, number, number], aspect: number): [number, number] {
  const q = sub([p[0], p[2], p[1]], c.pos);
  const depth = -dot(q, c.dir);
  const tan = Math.tan(((AUTO_FOV / 2) * Math.PI) / 180);
  return [dot(q, c.right) / depth / (tan * aspect), dot(q, c.up) / depth / tan];
}

function gauss(list: Shot[], sigma: number): Shot[] {
  const R = Math.ceil(sigma * 2.5);
  const w = Array.from({ length: R * 2 + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * sigma * sigma)));
  return list.map((_, i) => {
    const o: Shot = { x: 0, y: 0, z: 0, hx: 0, hy: 0, hz: 0 };
    let sum = 0;
    for (let j = -R; j <= R; j++) {
      const s = list[clamp(i + j, 0, list.length - 1)];
      sum += w[j + R];
      for (const k of SHOT_KEYS) o[k] += s[k] * w[j + R];
    }
    for (const k of SHOT_KEYS) o[k] /= sum;
    return o;
  });
}

/** Weite Schwenks (Wechsel zu einer anderen Aktion) langsamer ausführen als das Mitgehen mit dem Ball */
function calmPans(a: Shot[], slow: Shot[]): Shot[] {
  const n = a.length;
  const v = a.map((s, i) => {
    const q = a[Math.min(n - 1, i + 1)];
    return smooth01((Math.hypot(q.x - s.x, q.y - s.y) / DT - 7) / 5);
  });
  const w = v.map((_, i) => {
    let m = 0;
    for (let j = -12; j <= 12; j++) m = Math.max(m, v[clamp(i + j, 0, n - 1)] * (1 - smooth01((Math.abs(j) - 4) / 9)));
    return m;
  });
  return a.map((s, i) => {
    const o = {} as Shot;
    for (const k of SHOT_KEYS) o[k] = s[k] + (slow[i][k] - s[k]) * w[i];
    return o;
  });
}

/** Im Moment des Ballkontakts rückt der handelnde Spieler groß in die Mitte, am stärksten beim Aufschlag */
function pushIn(cs: CompiledScene, hero: CompiledTouch[], list: Shot[]): Shot[] {
  const out = list.map((s) => ({ ...s }));
  for (const tc of hero) {
    const serve = tc.act === 'serve' || tc.act === 'underserve' || tc.act === 'jumpserve';
    const pre = serve ? 0.75 : 0.12;
    const post = serve ? 0.12 : 0.1;
    const max = serve ? 1 : 0.62;
    const tr = cs.actors.get(tc.actor)!;
    for (let i = 0; i < out.length; i++) {
      const d = i * DT - tc.t;
      const w = max * smooth01(1 - (d < 0 ? -d - pre : d - post) / 0.5);
      if (w <= 0) continue;
      const p = actorPosAt(tr, Math.min(cs.duration, i * DT)).pos;
      // Körper und Treffpunkt samt Anwurf
      const reach = 0.75;
      const x0 = Math.min(p[0], tc.point[0]) - reach;
      const x1 = Math.max(p[0], tc.point[0]) + reach;
      const y0 = Math.min(p[1], tc.point[1]) - reach;
      const y1 = Math.max(p[1], tc.point[1]) + reach;
      const top = Math.max(1.95, tc.point[2] + (serve ? 0.45 : 0.25));
      const close: Shot = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: top / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: top / 2 };
      const s = out[i];
      for (const k of SHOT_KEYS) s[k] += (close[k] - s[k]) * w;
    }
  }
  return out;
}

/** Übungen ohne Ball: von schräg vorn-seitlich zeigen, damit Körperlinie und Gelenke erkennbar sind */
function profileView(cs: CompiledScene, poses: CompiledScene['scene']['poses']): [number, number] {
  let c = 0;
  let s = 0;
  let fx = 0;
  let fy = 0;
  for (const p of poses) {
    const a = evaluate(cs, Math.min(cs.duration, p.t + p.d / 2)).actors.find((x) => x.id === p.a)!;
    c += Math.cos(2 * a.heading) * p.d;
    s += Math.sin(2 * a.heading) * p.d;
    fx += Math.sin(a.heading) * p.d;
    fy -= Math.cos(a.heading) * p.d;
  }
  if (!poses.length) return [1, 0.2];
  const h = 0.5 * Math.atan2(s, c); // Achse, in der die meisten schauen
  const axis: [number, number] = [Math.sin(h), -Math.cos(h)];
  const front = axis[0] * fx + axis[1] * fy >= 0 ? 1 : -1;
  let px = -axis[1];
  let py = axis[0];
  if (px < -0.05 || (Math.abs(px) <= 0.05 && py < 0)) [px, py] = [-px, -py];
  return [px + axis[0] * front * 0.42, py + axis[1] * front * 0.42];
}

/** Seitenlinie wählen, von der aus weniger Spieler die Aktion verdecken */
function chooseSide(cs: CompiledScene, hero: CompiledTouch[]): 1 | -1 {
  let score = 0.5; // im Zweifel die gewohnte Trainerseite
  for (const tc of hero) {
    const me = actorPosAt(cs.actors.get(tc.actor)!, tc.t).pos;
    score += Math.sin(tc.heading) * 0.8; // lieber die Vorderseite zeigen
    for (const tr of cs.actors.values()) {
      if (tr.id === tc.actor) continue;
      const p = actorPosAt(tr, tc.t).pos;
      const dx = p[0] - me[0];
      if (Math.abs(p[1] - me[1]) < 0.7 && Math.abs(dx) > 0.3) score += dx > 0 ? -1 : 1;
    }
  }
  return score >= 0 ? 1 : -1;
}

function tempo(cs: CompiledScene, hero: CompiledTouch[]): number[] {
  const n = Math.max(2, Math.ceil(cs.duration / DT) + 1);
  const rate = new Array<number>(n).fill(1);
  // Die ersten beiden Ausführungen je Technik deutlich, weitere nur leicht verlangsamt
  const seen = new Map<TouchAct, number>();
  for (const tc of hero) {
    const def = SLOW[tc.act];
    if (!def) continue;
    const k = seen.get(tc.act) ?? 0;
    seen.set(tc.act, k + 1);
    const slow = k < 2 ? def[2] : Math.max(def[2], 0.72);
    const pre = Math.max(def[0], tc.jump ? halfAirtime(tc.jump) + 0.12 : 0);
    for (let i = 0; i < n; i++) {
      const d = i * DT - tc.t;
      if (d < -pre - 0.35 || d > def[1] + 0.35) continue;
      const w = Math.min(smooth01((d + pre + 0.35) / 0.35), smooth01((def[1] + 0.35 - d) / 0.35));
      rate[i] = Math.min(rate[i], 1 + (slow - 1) * w);
    }
  }
  // Leerlauf (kein Ball unterwegs, niemand in Bewegung) zügiger
  const idle = new Array<boolean>(n).fill(false);
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    const busy =
      cs.touches.some((x) => t > x.t - TOUCH_WINDOW[x.act][0] - 0.2 && t < x.t + TOUCH_WINDOW[x.act][1]) ||
      cs.balls.some((b) => b.segs.some((s) => s.kind === 'fly' && t >= s.t0 && t <= s.t1)) ||
      cs.scene.poses.some((p) => t >= p.t - 0.2 && t <= p.t + p.d) ||
      cs.scene.cues.some((c) => t >= c.t && t <= c.t + c.d) ||
      [...cs.actors.values()].some((a) => a.moves.some((m) => t >= m.t0 && t <= m.t1));
    idle[i] = !busy;
  }
  for (let i = 0; i < n; i++) if (idle[i] && idle[Math.max(0, i - 4)] && idle[Math.min(n - 1, i + 4)]) rate[i] = 1.5;
  // weiche Übergänge
  return rate.map((_, i) => {
    let s = 0;
    let c = 0;
    for (let j = -2; j <= 2; j++) {
      s += rate[clamp(i + j, 0, n - 1)];
      c++;
    }
    return s / c;
  });
}
