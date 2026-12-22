/**
 * Körpermaße der Figur und Skelettberechnung (ohne three.js).
 *
 * Oberkörper und Arme folgen Gelenkwinkeln (Vorwärtskinematik), die Beine werden vom Boden aus
 * gelöst (inverse Kinematik): Die Füße stehen auf der Standfläche, Hüfte und Knie passen sich an.
 * Reicht das Bein nicht, hebt sich zuerst die Ferse. Bei Bodenübungen gilt dasselbe für die Hände.
 *
 * Figur und Engine nutzen dieselbe Berechnung. Der Ball liegt beim Kontakt daher exakt an Hand
 * bzw. Unterarm.
 *
 * Figurkoordinaten wie in three.js: x rechts, y oben, −z vorn. Feld: [x, y (Feldlänge), z (Höhe)].
 */
import type { Gender, TouchAct } from '../domain/schema';
import { BALL_RADIUS, genderScale } from './constants';
import { add, clamp, cross, dot, len, lerp3, limbFrame, mid, mm, mtv, mul, mv, norm, RX, RY, RZ, sub, twoBone, type M3, type V3 } from './math3';
import type { Pose } from './poses';

export type { V3, M3 } from './math3';

export const BODY = {
  /** Hüfthöhe im Stand */
  pivot: 0.95,
  hipX: 0.1,
  thigh: 0.425,
  shin: 0.42,
  /** Knöchel über der Sohle */
  ankle: 0.085,
  /** Knöchel → Fußballen */
  ball: 0.125,
  /** Schulter relativ zum Becken (Rumpf) */
  shoulderX: 0.22,
  shoulderY: 0.52,
  /** Oberarm: Schulter → Ellbogen */
  upper: 0.3,
  /** Unterarm: Ellbogen → Handgelenk */
  fore: 0.28,
  /** Handgelenk → Handmitte */
  hand: 0.1,
  neckY: 0.63,
  /** Kopfmitte über dem Becken (Rumpf) */
  headY: 0.76,
} as const;

/**
 * Basis des Oberarms (Ruhelage hängt nach unten): Beugung nach vorn (theta) und seitlich (phi).
 */
export function limbBasis(theta: number, phi: number, side: number): M3 {
  const cp = Math.cos(phi);
  const d = norm([side * Math.sin(phi), -Math.cos(theta) * cp, -Math.sin(theta) * cp]);
  let x: V3 = sub([1, 0, 0], mul(d, d[0]));
  if (dot(x, x) < 1e-4) x = sub([0, 0, 1], mul(d, d[2]));
  x = norm(x);
  const y: V3 = mul(d, -1);
  return [x, y, cross(x, y)];
}

/** Fuß in Weltkoordinaten: Punkt unter dem Knöchel (Feld x, y), Sohlenhöhe, Richtung, Fersenhub */
export interface Foot {
  x: number;
  y: number;
  h: number;
  yaw: number;
  /** > 0 Ferse hoch (Drehung um den Ballen), < 0 Fußspitze hoch */
  pitch: number;
}

export interface Placement {
  x: number;
  y: number;
  /** Höhe über Hallenboden (Standfläche + Sprung) */
  z: number;
  heading: number;
  g: Gender;
}

/** Bein bzw. Arm: Gelenkpunkte und Ausrichtung der Segmente */
export interface LimbChain {
  a: V3;
  b: V3;
  c: V3;
  upper: M3;
  lower: M3;
  /** Hand bzw. Fuß */
  end: M3;
}
export interface Skeleton {
  scale: number;
  pelvis: { p: V3; r: M3 };
  waist: { p: V3; r: M3 };
  chest: { p: V3; r: M3 };
  head: { p: V3; r: M3 };
  armL: LimbChain;
  armR: LimbChain;
  legL: LimbChain & { ball: V3; toe: M3 };
  legR: LimbChain & { ball: V3; toe: M3 };
}

export interface Joints {
  shoulderL: V3;
  shoulderR: V3;
  elbowL: V3;
  elbowR: V3;
  handL: V3;
  handR: V3;
  head: V3;
  /** Einheitsvektoren in Weltkoordinaten (three.js-Achsen) */
  forward: V3;
  right: V3;
}

interface Core {
  s: number;
  root: V3;
  R0: M3;
  pelvis: V3;
  Rp: M3;
  Rw: M3;
  Rc: M3;
}

function core(pose: Pose, at: Placement): Core {
  const s = genderScale(at.g);
  const R0 = RY(-at.heading);
  const root: V3 = [at.x, at.z, at.y];
  const base = mm(mm(R0, RY(-pose.pyaw)), RX(pose.body));
  const pelvis = add(root, mv(R0, mul([pose.px, BODY.pivot - pose.crouch + pose.lift, pose.pz], s)));
  return {
    s,
    root,
    R0,
    pelvis,
    Rp: mm(mm(base, RX(-pose.lean * 0.45)), RZ(pose.side * 0.25)),
    Rw: mm(mm(mm(base, RX(-pose.lean * 0.8)), RZ(pose.side * 0.6)), RY(-pose.twist * 0.45)),
    Rc: mm(mm(mm(base, RX(-pose.lean)), RZ(pose.side)), RY(-pose.twist)),
  };
}

function arm(c: Core, pose: Pose, side: -1 | 1): LimbChain {
  const L = side < 0;
  const { s, Rc } = c;
  const local: V3 = [side * BODY.shoulderX, BODY.shoulderY, 0];
  // Schultergürtel hebt sich, wenn der Arm über Kopf geht
  const sh = L ? pose.shL : pose.shR;
  const ab = L ? pose.abL : pose.abR;
  const el = L ? pose.elL : pose.elR;
  const ro = (L ? pose.roL : pose.roR) * side;
  const wr = L ? pose.wrL : pose.wrR;
  const pr = (L ? pose.prL : pose.prR) * side;
  const a = add(c.pelvis, mv(Rc, mul(local, s)));
  let upper = mm(mm(Rc, limbBasis(sh, ab, side)), RY(ro));
  let b = add(a, mul(upper[1], -BODY.upper * s));
  let lower = mm(upper, RX(el));
  let w = add(b, mul(lower[1], -BODY.fore * s));
  // Hand: Unterarmdrehung (pr) und Handgelenk (wr, positiv = Handrücken zum Unterarm)
  let end = mm(mm(lower, RY(pr)), RX(-wr));
  if (pose.hik > 0.001) {
    // Hände auf dem Boden: Ziel relativ zur Wurzel, Ellbogen nach hinten-außen bzw. unten
    const t: V3 = L ? [pose.hLx, pose.hLy, pose.hLz] : [pose.hRx, pose.hRy, pose.hRz];
    const goal = add(c.root, mv(c.R0, mul(t, s)));
    const k = Math.min(1, pose.hik);
    const target = lerp3(w, goal, k);
    const poleIk = mv(c.R0, [side * pose.elOut, -1 + pose.elOut, 0.9 * pose.elOut]);
    const pole = lerp3(norm(sub(b, mid(a, w))), poleIk, k);
    const r = twoBone(a, target, BODY.upper * s, BODY.fore * s, pole);
    b = r.mid;
    w = r.end;
    const bend = norm(sub(b, mid(a, w)));
    const front = mul(bend, -1);
    upper = limbFrame(norm(sub(b, a)), front);
    lower = limbFrame(norm(sub(w, b)), front);
    if (k > 0.5) end = limbFrame(mv(c.R0, [-side * 0.15, -0.05, -1]), [0, -1, 0]);
    else end = lower;
  }
  return { a, b, c: w, upper, lower, end };
}

/** Handmitte aus einer Armkette */
const handOf = (l: LimbChain, s: number): V3 => add(l.c, mul(l.end[1], -BODY.hand * s));

/** Gelenkpositionen in three.js-Weltkoordinaten (x, Höhe, Feld-y). */
export function joints(pose: Pose, at: Placement): Joints {
  const c = core(pose, at);
  const L = arm(c, pose, -1);
  const R = arm(c, pose, 1);
  return {
    shoulderL: L.a,
    shoulderR: R.a,
    elbowL: L.b,
    elbowR: R.b,
    handL: handOf(L, c.s),
    handR: handOf(R, c.s),
    head: add(c.pelvis, mv(c.Rc, mul([0, BODY.headY, 0], c.s))),
    forward: [Math.sin(at.heading), 0, -Math.cos(at.heading)],
    right: [Math.cos(at.heading), 0, Math.sin(at.heading)],
  };
}

/** Fußziele einer Haltung in Weltkoordinaten (relativ zur Standposition der Figur) */
export function poseFeet(pose: Pose, at: Placement): [Foot, Foot] {
  const s = genderScale(at.g);
  const R0 = RY(-at.heading);
  const f = (x: number, y: number, z: number, p: number, w: number, side: number): Foot => {
    const v = mv(R0, mul([x, y, z], s));
    return { x: at.x + v[0], y: at.y + v[2], h: at.z + v[1], yaw: at.heading + side * w, pitch: p };
  };
  return [f(pose.fLx, pose.fLy, pose.fLz, pose.fLp, pose.fLw, -1), f(pose.fRx, pose.fRy, pose.fRz, pose.fRp, pose.fRw, 1)];
}

function leg(c: Core, foot: Foot, side: -1 | 1): Skeleton['legL'] {
  const { s, Rp } = c;
  const hip = add(c.pelvis, mv(Rp, mul([side * BODY.hipX, -0.03, 0], s)));
  const Ry = RY(-foot.yaw);
  const base: V3 = [foot.x, foot.h, foot.y];
  const reach = (BODY.thigh + BODY.shin) * s * 0.995;
  let pitch = foot.pitch;
  const ball = add(base, mv(Ry, mul([0, 0, -BODY.ball], s)));
  const ankleAt = (p: number): V3 =>
    p >= 0 ? add(ball, mv(Ry, mv(RX(-p), mul([0, BODY.ankle, BODY.ball], s)))) : add(base, mul([0, 1, 0], BODY.ankle * s));
  let ankle = ankleAt(pitch);
  // Bein zu kurz: Ferse abheben, bis das Bein passt
  if (pitch >= 0) {
    for (let i = 0; i < 14 && pitch < 1.35 && len(sub(ankle, hip)) > reach; i++) {
      pitch += 0.1;
      ankle = ankleAt(pitch);
    }
  }
  const footFwd = mv(Ry, [0, 0, -1]);
  const pole = add(add(mul(Rp[2], -1), mul(Rp[1], 0.35)), mul(footFwd, 0.55));
  const k = twoBone(hip, ankle, BODY.thigh * s, BODY.shin * s, pole);
  const front = pole;
  const upper = limbFrame(norm(sub(k.mid, hip)), front);
  const lower = limbFrame(norm(sub(k.end, k.mid)), add(front, mul(Rp[1], 0.4)));
  const end = mm(Ry, RX(-pitch));
  const ballPos = add(k.end, mv(end, mul([0, -BODY.ankle, -BODY.ball], s)));
  // Zehen bleiben beim Abrollen flach
  const toe = pitch > 0 ? mm(Ry, RX(-Math.max(0, pitch - 1.1))) : end;
  return { a: hip, b: k.mid, c: k.end, upper, lower, end, ball: ballPos, toe };
}

/**
 * Vollständiges Skelett für die Darstellung.
 * @param feet Füße in Weltkoordinaten; ohne Angabe die der Haltung
 * @param look Blickpunkt (Feldkoordinaten); der Kopf dreht sich dorthin
 */
export function skeleton(pose: Pose, at: Placement, feet?: [Foot, Foot], look?: [number, number, number]): Skeleton {
  const c = core(pose, at);
  const f = feet ?? poseFeet(pose, at);
  const neck = add(c.pelvis, mv(c.Rc, mul([0, BODY.neckY, 0], c.s)));
  let yaw = pose.heady;
  let pitch = pose.head;
  if (look && pose.look > 0) {
    const eye = add(neck, mul([0, 1, 0], 0.12 * c.s));
    const d = mtv(c.Rc, sub([look[0], look[2], look[1]], eye));
    const flat = Math.hypot(d[0], d[2]);
    // direkt über/hinter dem Kopf nicht umspringen
    const ly = d[2] < 0 ? clamp(Math.atan2(d[0], -d[2]), -1.15, 1.15) : clamp(d[0] * 2, -1.15, 1.15);
    const lp = clamp(Math.atan2(d[1], Math.max(0.15, flat)), -0.75, 0.75);
    yaw += (ly - yaw) * pose.look;
    pitch += (lp - pitch) * pose.look;
  }
  return {
    scale: c.s,
    pelvis: { p: c.pelvis, r: c.Rp },
    waist: { p: add(c.pelvis, mv(c.Rp, mul([0, 0.1, 0], c.s))), r: c.Rw },
    chest: { p: c.pelvis, r: c.Rc },
    head: { p: neck, r: mm(mm(c.Rc, RY(-yaw)), RX(pitch)) },
    armL: arm(c, pose, -1),
    armR: arm(c, pose, 1),
    legL: leg(c, f[0], -1),
    legR: leg(c, f[1], 1),
  };
}

/**
 * Armwinkel für eine gewünschte Handgelenkposition im Rumpfsystem (Schulterhöhe 0,52; −z vorn).
 * `pole` gibt an, wohin der Ellbogen zeigt. Damit lassen sich beidhändige Haltungen direkt angeben.
 */
export function armTo(side: -1 | 1, wrist: V3, pole: V3): { sh: number; ab: number; el: number; ro: number } {
  const S: V3 = [side * BODY.shoulderX, BODY.shoulderY, 0];
  const r = twoBone(S, wrist, BODY.upper, BODY.fore, pole);
  const d = norm(sub(r.mid, S));
  const ab = Math.asin(clamp(side * d[0], -1, 1));
  let sh = Math.atan2(-d[2], -d[1]);
  if (sh < -1.7) sh += Math.PI * 2;
  const B = limbBasis(sh, ab, side);
  const f = mtv(B, norm(sub(r.end, r.mid)));
  const el = Math.acos(clamp(-f[1], -1, 1));
  const ro = el < 0.02 ? 0 : Math.atan2(-f[0], -f[2]) * side;
  return { sh, ab, el, ro };
}

/** Wo der Ball relativ zum Körper liegt */
export type BallGrip = 'over' | 'block' | 'platform' | 'strike' | 'under' | 'left' | 'front';

export function gripFor(act: TouchAct): BallGrip {
  switch (act) {
    case 'set':
    case 'overhead':
    case 'jumpset':
      return 'over';
    case 'block':
      return 'block';
    case 'pass':
    case 'dig':
      return 'platform';
    case 'serve':
    case 'jumpserve':
    case 'attack':
    case 'standattack':
    case 'tip':
    case 'hit':
      return 'strike';
    case 'underserve':
      return 'under';
    case 'toss':
    case 'throw':
    case 'catch':
      return 'front';
  }
}

const UP: V3 = [0, 1, 0];
const toCourt = (v: V3): [number, number, number] => [v[0], v[2], v[1]];

/** Ballmittelpunkt für eine Haltung (Feldkoordinaten). */
export function ballPoint(pose: Pose, at: Placement, grip: BallGrip): [number, number, number] {
  const j = joints(pose, at);
  const r = BALL_RADIUS;
  let p: V3;
  switch (grip) {
    case 'over': {
      // Ball liegt in den Händen über der Stirn
      const hm = mid(j.handL, j.handR);
      p = add(hm, mul(norm(sub(hm, j.head)), r * 0.75));
      break;
    }
    case 'block': {
      const hm = mid(j.handL, j.handR);
      const sm = mid(j.shoulderL, j.shoulderR);
      p = add(add(hm, mul(norm(sub(hm, sm)), 0.04)), mul(j.forward, r + 0.02));
      break;
    }
    case 'platform': {
      // Treffpunkt auf den Unterarmen, kurz vor den Handgelenken
      const em = mid(j.elbowL, j.elbowR);
      const hm = mid(j.handL, j.handR);
      const f = norm(sub(hm, em));
      let n = norm(cross(j.right, f));
      if (n[1] < 0) n = mul(n, -1);
      p = add(lerp3(em, hm, 0.55), mul(n, r + 0.045));
      break;
    }
    case 'strike': {
      // Schlaghand (rechts), Ball vor der Handfläche
      const dir = norm(sub(j.handR, j.shoulderR));
      p = add(add(j.handR, mul(dir, 0.04)), mul(j.forward, r + 0.015));
      break;
    }
    case 'under':
      p = add(add(j.handR, mul(j.forward, r + 0.02)), mul(UP, 0.03));
      break;
    case 'left':
      // Ball liegt auf der linken Hand (Anwurf)
      p = add(add(j.handL, mul(UP, r + 0.015)), mul(j.forward, 0.02));
      break;
    case 'front':
      // zwischen beiden Händen
      p = add(mid(j.handL, j.handR), mul(j.forward, 0.02));
      break;
  }
  const c = toCourt(p);
  if (c[2] < r) c[2] = r;
  return c;
}
