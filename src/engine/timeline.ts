/**
 * Animations-Engine: übersetzt die Szenenbeschreibung (Daten) in eine Zeitleiste und
 * berechnet für jeden Zeitpunkt den kompletten Zustand (deterministisch, ohne Rendering).
 *
 * Ballflug: Zwischen zwei Kontakten wird eine Wurfparabel mit g = 9,81 m/s² berechnet,
 * deren Anfangsgeschwindigkeit sich aus Start, Ziel und Flugzeit ergibt. Das Timing der
 * Kontakte bestimmt damit automatisch eine physikalisch plausible Bahn.
 *
 * Kontaktpunkte: Blickrichtung und Haltung im Kontaktmoment werden zuerst festgelegt, der
 * Kontaktpunkt ergibt sich dann aus der Gelenkkette der Figur (`body.ts`). Der Ball liegt
 * dadurch genau an Händen bzw. Unterarmen. Bei Angriff und Block wird die Sprunghöhe so
 * erhöht, dass der Ball über der Netzkante getroffen wird.
 */
import type { Gender, MoveStyle, PoseName, Scene, SceneAlt, SceneInput, TouchAct, Vec2 } from '../domain/schema';
import { Scene as SceneSchema } from '../domain/schema';
import {
  BALL_RADIUS,
  DEFAULT_FLIGHT,
  DEFAULT_NET_HEIGHT,
  FACE_TARGET_ACTS,
  GRAVITY,
  JUMP_AIRTIME,
  JUMP_HEIGHT,
  MAX_JUMP,
  MOVE_SPEED,
  NET_CLEARANCE,
  SELF_TOSS,
  BOX_HEIGHT,
  TOUCH_WINDOW,
  genderScale,
} from './constants';
import { ballPoint, gripFor, type BallGrip } from './body';
import { contactPhase, poseFor, touchPose } from './poses';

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
  /** Blickrichtung im Kontaktmoment */
  heading: number;
  /** Sprunghöhe im Kontaktmoment (inkl. Geschlechtsskalierung) */
  jump: number;
}

export interface HoldSeg {
  kind: 'hold';
  t0: number;
  t1: number;
  actor: string;
  heading: number;
  /** Aktion, auf die der Halter sich vorbereitet (z. B. Aufschlag); sonst hält er den gefangenen Ball */
  next?: TouchAct;
  prep: boolean;
}

export type BallSeg = { kind: 'fly'; t0: number; t1: number; p0: Vec3; v0: Vec3; bounce?: boolean } | HoldSeg;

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
  /** trägt einen Ball (Arme halten den Ball) */
  carry?: boolean;
}

export interface BallState {
  id: string;
  visible: boolean;
  pos: Vec3;
  /** Ball wird von diesem Akteur gehalten (Renderer setzt ihn an die Hände der Figur) */
  holder?: string;
  grip?: BallGrip;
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

function headingTo(from: Vec2, to: Vec2): number {
  // 0 = Richtung -y; positive Drehung Richtung +x
  return Math.atan2(to[0] - from[0], -(to[1] - from[1]));
}

/** Winkel a → b um den Anteil k (kürzester Weg) */
function mixAngle(a: number, b: number, k: number): number {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * k;
}

/** Griff, mit dem ein Ball vor der Aktion `act` gehalten wird */
function holdGrip(act: TouchAct): BallGrip {
  return SELF_TOSS[act] !== undefined ? 'left' : gripFor(act);
}

/** Sprunghöhe zum Zeitpunkt t für einen Kontakt (Parabel, Scheitel im Kontaktmoment) */
function jumpAt(tc: CompiledTouch, t: number): number {
  if (!tc.jump) return 0;
  const s = (t - (tc.t - JUMP_AIRTIME / 2)) / JUMP_AIRTIME;
  return s > 0 && s < 1 ? 4 * tc.jump * s * (1 - s) : 0;
}

export function compileScene(sceneIn: Scene, netHeightOverride?: number): CompiledScene {
  const scene = sceneIn;
  const netHeight = scene.netHeight ?? netHeightOverride ?? DEFAULT_NET_HEIGHT;
  const actors = buildActorTracks(scene);
  const posOf = (id: string, t: number) => actorPosAt(actors.get(id)!, t).pos;

  const touches: CompiledTouch[] = [];
  for (const tc of [...scene.touches].sort((p, q) => p.t - q.t)) {
    if (!actors.has(tc.a)) continue;
    touches.push({ t: tc.t, actor: tc.a, act: tc.act, ball: tc.b ?? DEFAULT_BALL, point: [0, 0, 0], to: tc.to, d: tc.d, heading: 0, jump: 0 });
  }
  const byBall = new Map<string, CompiledTouch[]>();
  for (const tc of touches) byBall.set(tc.ball, [...(byBall.get(tc.ball) ?? []), tc]);

  // 1. Blickrichtung, Sprung und Kontaktpunkt aus der Haltung im Kontaktmoment
  for (const list of byBall.values()) {
    list.forEach((tc, i) => {
      const tr = actors.get(tc.actor)!;
      const pos = posOf(tc.actor, tc.t);
      const fwd = netDir(tr.team, pos[1]);
      const toNet = headingTo([0, 0], fwd);
      const other = (o?: CompiledTouch): Vec2 | undefined => (o && o.actor !== tc.actor ? posOf(o.actor, o.t) : undefined);
      const prev = list[i - 1];
      const next = list[i + 1];
      const inP = other(prev);
      const outP = other(next) ?? tc.to ?? (next ? undefined : ([pos[0] + fwd[0] * 5, pos[1] + fwd[1] * 5] as Vec2));
      const hIn = inP && dist(pos, inP) > 0.05 ? headingTo(pos, inP) : undefined;
      const hOut = outP && dist(pos, outP) > 0.05 ? headingTo(pos, outP) : undefined;
      let h: number;
      if (tc.act === 'block') h = toNet;
      else if (FACE_TARGET_ACTS.has(tc.act)) h = hOut ?? hIn ?? toNet;
      else if ((tc.act === 'pass' || tc.act === 'dig') && hIn !== undefined && hOut !== undefined) {
        // Körper zum Ball, Plattform schon etwas Richtung Ziel
        h = mixAngle(hIn, hOut, tc.act === 'pass' ? 0.35 : 0.25);
      } else h = hIn ?? hOut ?? toNet;
      tc.heading = h;

      const pose = touchPose(tc.act, contactPhase(tc.act));
      const grip = gripFor(tc.act);
      let jump = (JUMP_HEIGHT[tc.act] ?? 0) * genderScale(tr.g);
      const place = (j: number) => ({ x: pos[0], y: pos[1], z: tr.elev + j, heading: h, g: tr.g });
      let pt = ballPoint(pose, place(jump), grip);
      const clr = NET_CLEARANCE[tc.act];
      if (clr !== undefined && jump > 0 && !scene.noNet && Math.abs(pos[1]) < 4.5) {
        const need = netHeight + clr - pt[2];
        if (need > 0) {
          jump = Math.min(MAX_JUMP, jump + need);
          pt = ballPoint(pose, place(jump), grip);
        }
      }
      tc.jump = jump;
      tc.point = pt;
    });
  }

  // 2. Netzüberquerung absichern: Sprung höher bzw. letzter Ball mit höherem Bogen
  if (!scene.noNet) {
    const minH = netHeight + BALL_RADIUS + 0.04;
    for (const list of byBall.values()) {
      list.forEach((cur, i) => {
        const next = list[i + 1];
        if (cur.act === 'catch' && next?.actor === cur.actor) return;
        const final = !next;
        const tr = actors.get(cur.actor)!;
        const target: Vec3 = next
          ? next.point
          : [...(cur.to ?? ([cur.point[0], cur.point[1] + netDir(tr.team, cur.point[1])[1] * 6] as Vec2)), BALL_RADIUS] as Vec3;
        let T = next ? next.t - cur.t : cur.d ?? DEFAULT_FLIGHT[cur.act];
        const p0 = cur.point;
        if (T <= 0 || !((p0[1] > 0 && target[1] < 0) || (p0[1] < 0 && target[1] > 0))) return;
        const u = p0[1] / (p0[1] - target[1]);
        const crossing = (z0: number, tt: number) => z0 * (1 - u) + target[2] * u + 0.5 * GRAVITY * tt * tt * u * (1 - u);
        let need = minH - crossing(p0[2], T);
        if (need <= 0) return;
        if (cur.jump > 0) {
          const add = Math.min(need / (1 - u), MAX_JUMP - cur.jump);
          if (add > 0) {
            cur.jump += add;
            cur.point = [p0[0], p0[1], p0[2] + add];
            need = minH - crossing(cur.point[2], T);
          }
        }
        if (need > 0 && final) {
          while (need > 0 && T < 2.6) {
            T += 0.05;
            need = minH - crossing(cur.point[2], T);
          }
          cur.d = T;
        }
      });
    }
  }

  // 3. Ballbahnen
  const partial: CompiledScene = { scene, duration: 0, netHeight, actors, touches, balls: [] };
  const balls: BallTrack[] = [];
  let lastEvent = 0;
  for (const [id, list] of byBall) {
    const segs: BallSeg[] = [];
    const first = list[0];
    const toss0 = SELF_TOSS[first.act] ?? 0;
    let visibleFrom = Math.max(0, first.t - toss0 - 1.2);
    if (first.t - toss0 < 1.6) visibleFrom = 0;
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      const prev = list[i - 1];
      // Halten vor dem Kontakt (erster Kontakt oder nach Fangen durch denselben Spieler)
      const afterCatch = !!prev && prev.act === 'catch' && prev.actor === cur.actor;
      if (i === 0 || afterCatch) {
        const holdStart = i === 0 ? visibleFrom : prev.t;
        const toss = SELF_TOSS[cur.act];
        const holdEnd = toss ? cur.t - toss : cur.t;
        const hold: HoldSeg = { kind: 'hold', t0: holdStart, t1: holdEnd, actor: cur.actor, heading: afterCatch ? prev.heading : cur.heading, next: cur.act, prep: !afterCatch };
        if (holdEnd > holdStart) segs.push(hold);
        if (toss) {
          const p0 = holdBall(partial, hold, holdEnd).pos;
          segs.push({ kind: 'fly', t0: holdEnd, t1: cur.t, p0, v0: projectile(p0, cur.point, toss) });
        }
      }
      const next = list[i + 1];
      if (next) {
        if (cur.act === 'catch' && next.actor === cur.actor) continue; // Halten wird beim nächsten Kontakt erzeugt
        const T = next.t - cur.t;
        if (T <= 0) continue;
        segs.push({ kind: 'fly', t0: cur.t, t1: next.t, p0: cur.point, v0: projectile(cur.point, next.point, T) });
      } else if (cur.act === 'catch') {
        segs.push({ kind: 'hold', t0: cur.t, t1: Number.POSITIVE_INFINITY, actor: cur.actor, heading: cur.heading, prep: false });
        lastEvent = Math.max(lastEvent, cur.t + 0.5);
      } else {
        const target: Vec2 = cur.to ?? [cur.point[0], cur.point[1] + netDir(actors.get(cur.actor)!.team, cur.point[1])[1] * 6];
        const T = cur.d ?? DEFAULT_FLIGHT[cur.act];
        const p1: Vec3 = [target[0], target[1], BALL_RADIUS];
        const v0 = projectile(cur.point, p1, T);
        segs.push({ kind: 'fly', t0: cur.t, t1: cur.t + T, p0: cur.point, v0 });
        // kleiner Aufsetzer nach der Landung
        const vz = Math.abs(v0[2] - GRAVITY * T) * 0.35;
        const bounceT = (2 * vz) / GRAVITY;
        segs.push({ kind: 'fly', t0: cur.t + T, t1: cur.t + T + bounceT, p0: p1, v0: [v0[0] * 0.4, v0[1] * 0.4, vz], bounce: true });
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

function segAt(track: BallTrack, t: number): BallSeg | undefined {
  if (t < track.visibleFrom || t > track.hiddenAt || track.segs.length === 0) return undefined;
  let seg = track.segs[0];
  for (const s of track.segs) {
    if (t >= s.t0) seg = s;
    if (t >= s.t0 && t <= s.t1) break;
  }
  return seg;
}

const CYCLIC_POSES: ReadonlySet<string> = new Set(['jumpjack', 'highknees', 'armcircle', 'squat', 'lunge', 'sidelunge', 'calfraise', 'pushup', 'jump']);
const FORWARD_STYLES: ReadonlySet<MoveStyle> = new Set<MoveStyle>(['walk', 'jog', 'run', 'sprint', 'approach', 'skip']);

/** Zustand eines Akteurs zum Zeitpunkt t; `ball` = Ball, dem er nachschaut; `hold` = Ball, den er hält */
function actorState(cs: CompiledScene, tr: ActorTrack, t: number, ball: Vec2 | undefined, hold: HoldSeg | undefined): ActorState {
  const { pos, seg, speed } = actorPosAt(tr, t);
  let motion: ActorState['motion'] = tr.team === 'C' ? 'stand' : ball ? 'ready' : 'stand';
  let phase = 0;
  let z = 0;
  let heading = tr.face !== undefined ? (tr.face * Math.PI) / 180 : tr.team === 'B' ? Math.PI : 0;
  if (tr.face === undefined && tr.team === 'C') heading = pos[1] > 0 ? 0 : Math.PI;
  let moveStyle: MoveStyle | undefined;
  let carry = false;

  if (hold) {
    heading = hold.heading;
    if (hold.prep && hold.next) motion = hold.next;
    else {
      motion = 'catch';
      phase = 1;
    }
  } else if (ball && tr.face === undefined && dist(pos, ball) > 0.05) heading = headingTo(pos, ball);

  if (seg) {
    motion = 'move';
    moveStyle = seg.style;
    carry = !!hold;
    if (FORWARD_STYLES.has(seg.style) && dist(seg.from, seg.to) > 0.05) heading = headingTo(seg.from, seg.to);
    else if (!ball && !hold) heading = tr.team === 'B' ? Math.PI : 0; // Blick bleibt Richtung Netz
  }

  // Ballkontakte (höchste Priorität vor Bewegung)
  for (const tc of cs.touches) {
    if (tc.actor !== tr.id) continue;
    const [pre, post] = TOUCH_WINDOW[tc.act];
    if (t >= tc.t - pre && t <= tc.t + post) {
      motion = tc.act;
      phase = (t - (tc.t - pre)) / (pre + post);
      z = jumpAt(tc, t);
      heading = tc.heading;
      carry = false;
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

  return { id: tr.id, team: tr.team, g: tr.g, label: tr.label, x: pos[0], y: pos[1], z: z + tr.elev, heading, motion, phase, speed, moveStyle, carry };
}

/** Griff für einen gehaltenen Ball je nach aktueller Bewegung des Halters */
function gripOfHolder(a: ActorState): BallGrip {
  const m = a.motion;
  if (m === 'move' || m === 'catch') return 'front';
  if ((TOUCH_WINDOW as Record<string, unknown>)[m]) return holdGrip(m as TouchAct);
  return 'front';
}

/** Position eines gehaltenen Balls: an den Händen der Figur in ihrer aktuellen Haltung */
function holdBall(cs: CompiledScene, seg: HoldSeg, t: number): { pos: Vec3; grip: BallGrip; state: ActorState } {
  const tr = cs.actors.get(seg.actor)!;
  const st = actorState(cs, tr, Math.min(t, seg.t1), undefined, seg);
  const grip = gripOfHolder(st);
  const pos = ballPoint(poseFor(st, 0), { x: st.x, y: st.y, z: st.z, heading: st.heading, g: st.g }, grip);
  return { pos, grip, state: st };
}

export function evaluate(cs: CompiledScene, tIn: number): FrameState {
  const t = Math.max(0, Math.min(tIn, cs.duration));
  const segs = cs.balls.map((b) => ({ b, seg: segAt(b, t) }));
  const holds = new Map<string, HoldSeg>();
  // Blickziel: erster fliegender Ball, sonst ein gehaltener Ball (Position des Halters)
  let flying: Vec2 | undefined;
  let held: Vec2 | undefined;
  for (const { seg } of segs) {
    if (!seg) continue;
    if (seg.kind === 'hold') {
      if (!holds.has(seg.actor)) holds.set(seg.actor, seg);
      held ??= actorPosAt(cs.actors.get(seg.actor)!, t).pos;
    } else if (!flying) {
      const p = flyAt(seg, Math.min(t, seg.t1));
      flying = [p[0], p[1]];
    }
  }
  const look = flying ?? held;

  const actors: ActorState[] = [];
  for (const tr of cs.actors.values()) actors.push(actorState(cs, tr, t, look, holds.get(tr.id)));

  const balls: BallState[] = segs.map(({ b, seg }) => {
    if (!seg) return { id: b.id, visible: false, pos: [0, 0, -1] };
    if (seg.kind === 'hold') {
      const h = holdBall(cs, seg, t);
      return { id: b.id, visible: true, pos: h.pos, holder: seg.actor, grip: h.grip };
    }
    const p = flyAt(seg, Math.min(t, seg.t1));
    if (p[2] < BALL_RADIUS) p[2] = BALL_RADIUS;
    return { id: b.id, visible: true, pos: p };
  });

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
