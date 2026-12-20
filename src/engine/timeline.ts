/**
 * Animations-Engine: übersetzt die Szenenbeschreibung (Daten) in eine Zeitleiste und
 * berechnet für jeden Zeitpunkt den kompletten Zustand (deterministisch, ohne Rendering).
 *
 * Ballflug: Zwischen zwei Kontakten wird eine Wurfparabel mit g = 9,81 m/s² berechnet,
 * deren Anfangsgeschwindigkeit sich aus Start, Ziel und Flugzeit ergibt. Das Timing der
 * Kontakte bestimmt damit automatisch eine physikalisch plausible Bahn.
 */
import type { Gender, MoveStyle, PoseName, Scene, SceneAlt, SceneInput, TouchAct, Vec2 } from '../domain/schema';
import { Scene as SceneSchema } from '../domain/schema';
import {
  BALL_RADIUS,
  CONTACT_HEIGHT,
  DEFAULT_FLIGHT,
  DEFAULT_NET_HEIGHT,
  FACE_TARGET_ACTS,
  GRAVITY,
  JUMP_AIRTIME,
  JUMP_HEIGHT,
  MOVE_SPEED,
  SERVE_TOSS,
  BOX_HEIGHT,
  TOUCH_WINDOW,
  genderScale,
} from './constants';

export type Vec3 = [number, number, number]; // x, y (Feldlänge), z (Höhe)

export interface MoveSeg {
  t0: number;
  t1: number;
  from: Vec2;
  to: Vec2;
  style: MoveStyle;
}

export interface ActorTrack {
  id: string;
  team: 'A' | 'B' | 'C';
  g: Gender;
  label?: string;
  start: Vec2;
  /** Standhöhe (z. B. Trainer auf dem Kasten) */
  elev: number;
  face?: number;
  moves: MoveSeg[];
}

export interface CompiledTouch {
  t: number;
  actor: string;
  act: TouchAct;
  ball: string;
  point: Vec3;
  to?: Vec2;
  d?: number;
}

export type BallSeg =
  | { kind: 'fly'; t0: number; t1: number; p0: Vec3; v0: Vec3 }
  | { kind: 'hold'; t0: number; t1: number; actor: string; height: number };

export interface BallTrack {
  id: string;
  visibleFrom: number;
  hiddenAt: number;
  segs: BallSeg[];
}

export interface CompiledScene {
  scene: Scene;
  duration: number;
  netHeight: number;
  actors: Map<string, ActorTrack>;
  touches: CompiledTouch[];
  balls: BallTrack[];
}

export interface ActorState {
  id: string;
  team: 'A' | 'B' | 'C';
  g: Gender;
  label?: string;
  x: number;
  y: number;
  /** Höhe über Boden (Sprung) */
  z: number;
  /** Blickrichtung in Radiant; 0 = Richtung -y */
  heading: number;
  /** aktive Bewegung/Haltung */
  motion: TouchAct | PoseName | 'run' | 'move';
  /** Fortschritt 0..1 in der Bewegung (bei Wiederholungen zyklisch) */
  phase: number;
  /** Laufgeschwindigkeit m/s (für Schrittzyklus) */
  speed: number;
  moveStyle?: MoveStyle;
}

export interface BallState {
  id: string;
  visible: boolean;
  pos: Vec3;
}

export interface CueState {
  text?: string;
  cp?: number;
  actor?: string;
  pos?: Vec2;
}

export interface FrameState {
  t: number;
  actors: ActorState[];
  balls: BallState[];
  cues: CueState[];
}

const DEFAULT_BALL = 'b1';

export function parseScene(input: SceneInput | Scene): Scene {
  return SceneSchema.parse(input);
}

/** Wendet die "falsch"-Variante an (Vergleich richtig/falsch). */
export function applyAlt(scene: Scene, alt: SceneAlt | undefined): Scene {
  if (!alt) return scene;
  return {
    ...scene,
    moves: alt.moves ?? scene.moves,
    touches: alt.touches ?? scene.touches,
    poses: alt.poses ?? scene.poses,
    cues: alt.cues ?? scene.cues,
  };
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function buildActorTracks(scene: Scene): Map<string, ActorTrack> {
  const map = new Map<string, ActorTrack>();
  for (const a of scene.actors) {
    // Steht der Akteur auf einem Kasten, wird er um dessen Höhe angehoben
    const onBox = scene.objects.some((o) => o.kind === 'box' && o.pos && Math.abs(o.pos[0] - a.pos[0]) <= 0.55 && Math.abs(o.pos[1] - a.pos[1]) <= 0.45);
    const elev = onBox && !scene.moves.some((m) => m.a === a.id) ? BOX_HEIGHT : 0;
    map.set(a.id, { id: a.id, team: a.team, g: a.g, label: a.label, start: a.pos, elev, face: a.face, moves: [] });
  }
  const sorted = [...scene.moves].sort((p, q) => p.t - q.t);
  for (const m of sorted) {
    const track = map.get(m.a);
    if (!track) continue;
    const last = track.moves[track.moves.length - 1];
    const from = last ? last.to : track.start;
    const t0 = last ? Math.max(m.t, last.t1) : m.t;
    const style = m.style ?? 'run';
    const d = m.d ?? Math.max(0.25, dist(from, m.to) / MOVE_SPEED[style] + 0.15);
    track.moves.push({ t0, t1: t0 + d, from, to: m.to, style });
  }
  return map;
}

export function actorPosAt(track: ActorTrack, t: number): { pos: Vec2; seg?: MoveSeg; speed: number } {
  let pos: Vec2 = track.start;
  for (const s of track.moves) {
    if (t < s.t0) break;
    if (t <= s.t1) {
      const u = (t - s.t0) / (s.t1 - s.t0);
      const e = easeInOut(u);
      const d = dist(s.from, s.to);
      // Geschwindigkeit der Ease-Kurve (Ableitung) für den Schrittzyklus
      const de = u < 0.5 ? 4 * u : 4 * (1 - u);
      const speed = (d / (s.t1 - s.t0)) * de;
      return { pos: [lerp(s.from[0], s.to[0], e), lerp(s.from[1], s.to[1], e)], seg: s, speed };
    }
    pos = s.to;
  }
  return { pos, speed: 0 };
}

function contactHeight(act: TouchAct, g: Gender, netHeight: number): number {
  const base = CONTACT_HEIGHT[act] * genderScale(g);
  if (act === 'block') return Math.max(base, netHeight + 0.3);
  if (act === 'attack' || act === 'tip' || act === 'jumpserve') return Math.max(base, netHeight + 0.35);
  return base;
}

/** Richtung "zum Netz" für ein Team als Einheitsvektor */
function netDir(team: 'A' | 'B' | 'C', y: number): Vec2 {
  if (team === 'A') return [0, -1];
  if (team === 'B') return [0, 1];
  return [0, y > 0 ? -1 : 1];
}

function projectile(p0: Vec3, p1: Vec3, T: number): Vec3 {
  return [(p1[0] - p0[0]) / T, (p1[1] - p0[1]) / T, (p1[2] - p0[2] + 0.5 * GRAVITY * T * T) / T];
}

function flyAt(seg: { t0: number; p0: Vec3; v0: Vec3 }, t: number): Vec3 {
  const s = t - seg.t0;
  return [seg.p0[0] + seg.v0[0] * s, seg.p0[1] + seg.v0[1] * s, seg.p0[2] + seg.v0[2] * s - 0.5 * GRAVITY * s * s];
}

export function compileScene(sceneIn: Scene, netHeightOverride?: number): CompiledScene {
  const scene = sceneIn;
  const netHeight = scene.netHeight ?? netHeightOverride ?? DEFAULT_NET_HEIGHT;
  const actors = buildActorTracks(scene);

  // Kontakte vorberechnen
  const byBall = new Map<string, CompiledTouch[]>();
  const sortedTouches = [...scene.touches].sort((p, q) => p.t - q.t);
  const touches: CompiledTouch[] = [];
  for (const tc of sortedTouches) {
    const track = actors.get(tc.a);
    if (!track) continue;
    const { pos } = actorPosAt(track, tc.t);
    const ball = tc.b ?? DEFAULT_BALL;
    touches.push({ t: tc.t, actor: tc.a, act: tc.act, ball, point: [pos[0], pos[1], 0], to: tc.to, d: tc.d });
  }
  // Kontaktpunkt: leicht vor dem Körper in Richtung Ziel bzw. Netz
  for (let i = 0; i < touches.length; i++) {
    const tc = touches[i];
    const track = actors.get(tc.actor)!;
    const list = byBall.get(tc.ball) ?? [];
    list.push(tc);
    byBall.set(tc.ball, list);
    const h = contactHeight(tc.act, track.g, netHeight) + track.elev;
    const fwd = netDir(track.team, tc.point[1]);
    const off = tc.act === 'block' ? 0.35 : tc.act === 'pass' || tc.act === 'dig' ? 0.35 : 0.2;
    const px = tc.point[0] + fwd[0] * off;
    let py = tc.point[1] + fwd[1] * off;
    if (tc.act === 'block') {
      // Blockhände über/an der Netzkante (leicht übergreifend erlaubt)
      py = track.team === 'A' ? Math.max(py, -0.15) : Math.min(py, 0.15);
      if (Math.abs(tc.point[1]) > 1.2) py = tc.point[1] + fwd[1] * off;
    }
    tc.point = [px, py, h];
  }

  // Ballbahnen
  const balls: BallTrack[] = [];
  let lastEvent = 0;
  for (const [id, list] of byBall) {
    const segs: BallSeg[] = [];
    const first = list[0];
    const toss = SERVE_TOSS[first.act];
    const holdH = (id: string) => 1.15 * genderScale(actors.get(id)!.g) + actors.get(id)!.elev;
    let visibleFrom = Math.max(0, first.t - (toss ?? 0) - 1.2);
    if (first.t - (toss ?? 0) < 1.6) visibleFrom = 0;
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      const prev = list[i - 1];
      const toss_i = SERVE_TOSS[cur.act];
      // Halten vor dem Kontakt (erster Kontakt oder nach Fangen durch denselben Spieler)
      const holdStart = i === 0 ? visibleFrom : prev && prev.act === 'catch' && prev.actor === cur.actor ? prev.t : undefined;
      if (holdStart !== undefined) {
        const holdEnd = toss_i ? cur.t - toss_i : cur.t;
        if (holdEnd > holdStart) segs.push({ kind: 'hold', t0: holdStart, t1: holdEnd, actor: cur.actor, height: holdH(cur.actor) });
        if (toss_i) {
          const tr = actors.get(cur.actor)!;
          const p0Pos = actorPosAt(tr, holdEnd).pos;
          const p0: Vec3 = [p0Pos[0], p0Pos[1], holdH(cur.actor) + 0.2];
          segs.push({ kind: 'fly', t0: holdEnd, t1: cur.t, p0, v0: projectile(p0, cur.point, toss_i) });
        }
      }
      const next = list[i + 1];
      if (next) {
        if (cur.act === 'catch' && next.actor === cur.actor) continue; // Halten wird beim nächsten Kontakt erzeugt
        const T = next.t - cur.t;
        if (T <= 0) continue;
        segs.push({ kind: 'fly', t0: cur.t, t1: next.t, p0: cur.point, v0: projectile(cur.point, next.point, T) });
      } else if (cur.act === 'catch') {
        segs.push({ kind: 'hold', t0: cur.t, t1: Number.POSITIVE_INFINITY, actor: cur.actor, height: holdH(cur.actor) });
        lastEvent = Math.max(lastEvent, cur.t + 0.5);
      } else {
        const target: Vec2 = cur.to ?? [cur.point[0], cur.point[1] + (netDir(actors.get(cur.actor)!.team, cur.point[1])[1] * 6)];
        const T = cur.d ?? DEFAULT_FLIGHT[cur.act];
        const p1: Vec3 = [target[0], target[1], BALL_RADIUS];
        const v0 = projectile(cur.point, p1, T);
        segs.push({ kind: 'fly', t0: cur.t, t1: cur.t + T, p0: cur.point, v0 });
        // kleiner Aufsetzer nach der Landung
        const vz = Math.abs(v0[2] - GRAVITY * T) * 0.35;
        const bounceT = (2 * vz) / GRAVITY;
        segs.push({ kind: 'fly', t0: cur.t + T, t1: cur.t + T + bounceT, p0: p1, v0: [v0[0] * 0.4, v0[1] * 0.4, vz] });
        lastEvent = Math.max(lastEvent, cur.t + T);
      }
    }
    const lastSeg = segs[segs.length - 1];
    const hiddenAt = lastSeg ? lastSeg.t1 + 0.6 : visibleFrom;
    balls.push({ id, visibleFrom, hiddenAt, segs });
    if (lastSeg && Number.isFinite(lastSeg.t1)) lastEvent = Math.max(lastEvent, lastSeg.t1);
  }

  for (const tr of actors.values()) for (const m of tr.moves) lastEvent = Math.max(lastEvent, m.t1);
  for (const p of scene.poses) lastEvent = Math.max(lastEvent, p.t + p.d);
  for (const c of scene.cues) lastEvent = Math.max(lastEvent, c.t + c.d);
  for (const tc of touches) lastEvent = Math.max(lastEvent, tc.t + TOUCH_WINDOW[tc.act][1]);

  const duration = scene.duration ?? Math.ceil((lastEvent + 1.5) * 10) / 10;
  return { scene, duration, netHeight, actors, touches, balls };
}

export function ballAt(track: BallTrack, t: number, actors: Map<string, ActorTrack>): BallState {
  if (t < track.visibleFrom || t > track.hiddenAt || track.segs.length === 0) {
    return { id: track.id, visible: false, pos: [0, 0, -1] };
  }
  let seg = track.segs[0];
  for (const s of track.segs) {
    if (t >= s.t0) seg = s;
    if (t >= s.t0 && t <= s.t1) break;
  }
  if (seg.kind === 'hold') {
    const tr = actors.get(seg.actor)!;
    const { pos } = actorPosAt(tr, Math.min(t, seg.t1));
    const fwd = netDir(tr.team, pos[1]);
    return { id: track.id, visible: true, pos: [pos[0] + fwd[0] * 0.3, pos[1] + fwd[1] * 0.3, seg.height] };
  }
  const tt = Math.min(t, seg.t1);
  const p = flyAt(seg, tt);
  if (p[2] < BALL_RADIUS) p[2] = BALL_RADIUS;
  return { id: track.id, visible: true, pos: p };
}

function headingTo(from: Vec2, to: Vec2): number {
  // 0 = Richtung -y; positive Drehung Richtung +x
  return Math.atan2(to[0] - from[0], -(to[1] - from[1]));
}

const CYCLIC_POSES: ReadonlySet<string> = new Set(['jumpjack', 'highknees', 'armcircle', 'squat', 'lunge', 'sidelunge', 'calfraise', 'pushup', 'jump']);

export function evaluate(cs: CompiledScene, tIn: number): FrameState {
  const t = Math.max(0, Math.min(tIn, cs.duration));
  const balls = cs.balls.map((b) => ballAt(b, t, cs.actors));
  const anyBall = balls.find((b) => b.visible);
  const actors: ActorState[] = [];

  for (const tr of cs.actors.values()) {
    const { pos, seg, speed } = actorPosAt(tr, t);
    let motion: ActorState['motion'] = tr.team === 'C' ? 'stand' : anyBall ? 'ready' : 'stand';
    let phase = 0;
    let z = 0;
    let heading = tr.face !== undefined ? (tr.face * Math.PI) / 180 : tr.team === 'B' ? Math.PI : 0;
    if (tr.face === undefined && tr.team === 'C') heading = pos[1] > 0 ? 0 : Math.PI;
    let moveStyle: MoveStyle | undefined;

    if (anyBall && tr.face === undefined) heading = headingTo(pos, [anyBall.pos[0], anyBall.pos[1]]);

    if (seg) {
      motion = 'move';
      moveStyle = seg.style;
      if (seg.style === 'shuffle' || seg.style === 'back' || seg.style === 'crossover') {
        // Blick bleibt beim Ball bzw. Netz
        if (!anyBall) heading = tr.team === 'B' ? Math.PI : 0;
      } else if (dist(seg.from, seg.to) > 0.05) {
        heading = headingTo(seg.from, seg.to);
      }
    }

    // Ballkontakte (höchste Priorität vor Bewegung)
    for (const tc of cs.touches) {
      if (tc.actor !== tr.id) continue;
      const [pre, post] = TOUCH_WINDOW[tc.act];
      if (t >= tc.t - pre && t <= tc.t + post) {
        motion = tc.act;
        phase = (t - (tc.t - pre)) / (pre + post);
        const jh = JUMP_HEIGHT[tc.act];
        if (jh) {
          const s = (t - (tc.t - JUMP_AIRTIME / 2)) / JUMP_AIRTIME;
          if (s > 0 && s < 1) z = 4 * jh * genderScale(tr.g) * s * (1 - s);
        }
        if (tc.act === 'block') heading = tr.team === 'B' ? Math.PI : 0;
        else if (FACE_TARGET_ACTS.has(tc.act)) {
          const nxt = cs.touches.find((o) => o.ball === tc.ball && o.t > tc.t);
          const target: Vec2 = nxt ? [nxt.point[0], nxt.point[1]] : tc.to ?? [pos[0], pos[1] + netDir(tr.team, pos[1])[1] * 5];
          heading = headingTo(pos, target);
        } else {
          const prv = [...cs.touches].reverse().find((o) => o.ball === tc.ball && o.t < tc.t);
          if (prv) heading = headingTo(pos, [prv.point[0], prv.point[1]]);
        }
        break;
      }
    }

    // Explizite Haltungen (Athletik, Mobilität …) überschreiben alles
    for (const p of cs.scene.poses) {
      if (p.a !== tr.id) continue;
      if (t >= p.t && t <= p.t + p.d) {
        motion = p.pose;
        const reps = p.reps ?? 1;
        const u = (t - p.t) / p.d;
        phase = CYCLIC_POSES.has(p.pose) ? (u * reps) % 1 : clamp01(u);
        if (p.pose === 'jump' || p.pose === 'jumpjack') {
          const s = phase;
          z = (p.pose === 'jump' ? 0.35 : 0.12) * 4 * s * (1 - s);
        }
        if (tr.face !== undefined) heading = (tr.face * Math.PI) / 180;
        break;
      }
    }

    actors.push({ id: tr.id, team: tr.team, g: tr.g, label: tr.label, x: pos[0], y: pos[1], z: z + tr.elev, heading, motion, phase, speed, moveStyle });
  }

  const cues: CueState[] = [];
  for (const c of cs.scene.cues) {
    if (t >= c.t && t <= c.t + c.d) {
      let p: Vec2 | undefined;
      if (c.a) {
        const tr = cs.actors.get(c.a);
        if (tr) p = actorPosAt(tr, t).pos;
      }
      cues.push({ text: c.text, cp: c.cp, actor: c.a, pos: p });
    }
  }
  return { t, actors, balls, cues };
}

/** Laufwege je Spieler (für die didaktische Ebene "Laufwege") */
export function actorPaths(cs: CompiledScene): { id: string; team: 'A' | 'B' | 'C'; points: Vec2[] }[] {
  const out: { id: string; team: 'A' | 'B' | 'C'; points: Vec2[] }[] = [];
  for (const tr of cs.actors.values()) {
    if (!tr.moves.length) continue;
    const pts: Vec2[] = [tr.start];
    for (const m of tr.moves) pts.push(m.to);
    out.push({ id: tr.id, team: tr.team, points: pts });
  }
  return out;
}

/** Abgetastete Ballbahn (für die Ebene "Ballwege" und die 2D-Vorschau) */
export function ballPath(cs: CompiledScene, ballId?: string, step = 0.05): Vec3[] {
  const out: Vec3[] = [];
  for (const b of cs.balls) {
    if (ballId && b.id !== ballId) continue;
    for (const s of b.segs) {
      if (s.kind !== 'fly') continue;
      for (let t = s.t0; t <= s.t1 + 1e-6; t += step) out.push(flyAt(s, Math.min(t, s.t1)));
    }
  }
  return out;
}

export { flyAt };
