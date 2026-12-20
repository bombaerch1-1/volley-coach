/**
 * Plausibilitätsprüfung von Szenen: Referenzen, Netzüberquerung, Geschwindigkeiten, Hallendecke.
 * Wird von Tests, dem Inhalts-Validator und dem Animations-Editor genutzt.
 */
import type { Scene } from '../domain/schema';
import { BALL_RADIUS, CEILING, COURT } from './constants';
import { compileScene, flyAt } from './timeline';

export interface SceneIssue {
  level: 'error' | 'warning';
  message: string;
}

const MAX_RUN_SPEED = 7.5;
const MAX_BALL_SPEED = 32;

export function validateScene(scene: Scene, netHeight?: number): SceneIssue[] {
  const issues: SceneIssue[] = [];
  const ids = new Set<string>();
  for (const a of scene.actors) {
    if (ids.has(a.id)) issues.push({ level: 'error', message: `Akteur-ID doppelt: ${a.id}` });
    ids.add(a.id);
  }
  const ref = (id: string, where: string) => {
    if (!ids.has(id)) issues.push({ level: 'error', message: `${where}: unbekannter Akteur "${id}"` });
  };
  scene.moves.forEach((m, i) => ref(m.a, `moves[${i}]`));
  scene.touches.forEach((t, i) => ref(t.a, `touches[${i}]`));
  scene.poses.forEach((p, i) => ref(p.a, `poses[${i}]`));
  scene.cues.forEach((c, i) => c.a && ref(c.a, `cues[${i}]`));
  scene.cues.forEach((c, i) => {
    if (c.cp === undefined && !c.text) issues.push({ level: 'error', message: `cues[${i}]: weder cp noch text` });
  });
  if (issues.some((i) => i.level === 'error')) return issues;

  if (scene.touches.length === 0 && scene.moves.length === 0 && scene.poses.length === 0) {
    issues.push({ level: 'error', message: 'Szene ohne Ereignisse (keine moves, touches oder poses)' });
  }

  const cs = compileScene(scene, netHeight);
  const net = cs.netHeight;

  for (const tr of cs.actors.values()) {
    for (const m of tr.moves) {
      const d = Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]);
      const v = d / (m.t1 - m.t0);
      if (v > MAX_RUN_SPEED) issues.push({ level: 'error', message: `${tr.id}: Laufweg zu schnell (${v.toFixed(1)} m/s)` });
    }
  }

  // Spieler muss zum Kontakt angekommen sein (Anlauf darf bis zum Absprung reichen)
  for (const tc of cs.touches) {
    const tr = cs.actors.get(tc.actor)!;
    const seg = tr.moves.find((m) => tc.t > m.t0 + 0.05 && tc.t < m.t1 - 0.12);
    if (seg) {
      issues.push({
        level: 'warning',
        message: `${tc.actor}: bei Kontakt t=${tc.t} noch in Bewegung (Laufweg endet t=${seg.t1.toFixed(2)}) – Laufweg früher starten oder "d" verkürzen`,
      });
    }
  }

  // Letzte Ballkontakte ohne Ziel
  const byBall = new Map<string, typeof cs.touches>();
  for (const t of cs.touches) byBall.set(t.ball, [...(byBall.get(t.ball) ?? []), t]);
  for (const [b, list] of byBall) {
    const last = list[list.length - 1];
    if (last.act !== 'catch' && !last.to) {
      issues.push({ level: 'warning', message: `Ball ${b}: letzter Kontakt (${last.act} von ${last.actor}) ohne Landepunkt "to"` });
    }
    for (let i = 1; i < list.length; i++) {
      if (list[i].t - list[i - 1].t < 0.25) {
        issues.push({ level: 'error', message: `Ball ${b}: Kontakte bei t=${list[i - 1].t} und t=${list[i].t} zu dicht (< 0,25 s)` });
      }
    }
  }

  for (const ball of cs.balls) {
    for (const s of ball.segs) {
      if (s.kind !== 'fly') continue;
      const speed = Math.hypot(...s.v0);
      if (speed > MAX_BALL_SPEED) {
        issues.push({ level: 'error', message: `Ball ${ball.id}: unrealistische Geschwindigkeit ${speed.toFixed(0)} m/s bei t=${s.t0.toFixed(2)}` });
      }
      const tApex = s.v0[2] / 9.81;
      if (tApex > 0 && tApex < s.t1 - s.t0) {
        const apex = flyAt(s, s.t0 + tApex)[2];
        if (apex > CEILING) issues.push({ level: 'warning', message: `Ball ${ball.id}: Scheitelpunkt ${apex.toFixed(1)} m über typischer Hallendecke (t=${s.t0.toFixed(2)})` });
      }
      // Netzüberquerung
      if (scene.noNet || s.bounce) continue;
      const p0 = s.p0;
      const p1 = flyAt(s, s.t1);
      if ((p0[1] > 0 && p1[1] < 0) || (p0[1] < 0 && p1[1] > 0)) {
        const u = p0[1] / (p0[1] - p1[1]);
        const tc = s.t0 + u * (s.t1 - s.t0);
        const pc = flyAt(s, tc);
        const inside = Math.abs(pc[0]) <= COURT.halfWidth;
        if (!inside) {
          issues.push({ level: 'warning', message: `Ball ${ball.id}: überquert die Netzebene außerhalb der Antennen (x=${pc[0].toFixed(2)}, t=${tc.toFixed(2)})` });
        } else if (pc[2] < net + BALL_RADIUS) {
          issues.push({ level: 'error', message: `Ball ${ball.id}: geht bei t=${tc.toFixed(2)} durchs Netz (Höhe ${pc[2].toFixed(2)} m < ${(net + BALL_RADIUS).toFixed(2)} m)` });
        }
      }
    }
  }
  return issues;
}
