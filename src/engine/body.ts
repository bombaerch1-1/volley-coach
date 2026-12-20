/**
 * Körpermaße der stilisierten Figur und Vorwärtskinematik (ohne three.js).
 *
 * Die 3D-Figur (`Figure.tsx`) und die Engine nutzen dieselben Maße und dieselbe Gelenkkette.
 * Damit liegt der Ball beim Kontakt exakt an Hand bzw. Unterarm – Ballbahn und Körperhaltung
 * passen zusammen, statt über feste Kontakthöhen nur ungefähr übereinzustimmen.
 *
 * Koordinaten der Figur wie in three.js: x rechts, y oben, z nach hinten (Blickrichtung −z).
 * Ergebnis in Feldkoordinaten: [x, y (Feldlänge), z (Höhe)].
 */
import type { Gender, TouchAct } from '../domain/schema';
import { BALL_RADIUS, genderScale } from './constants';
import type { Pose } from './poses';

export const BODY = {
  /** Hüfthöhe (Becken-Drehpunkt) im Stand */
  pivot: 0.95,
  /** Schulter relativ zum Becken (Rumpf) */
  shoulderX: 0.22,
  shoulderY: 0.52,
  /** Oberarm: Schulter → Ellbogen */
  upper: 0.3,
  /** Unterarm: Ellbogen → Handmitte */
  fore: 0.38,
  /** Kopfmitte über dem Becken (Rumpf) */
  headY: 0.76,
  /** Höhe des Beckens bei Liegen/Liegestütz */
  pivotLow: 0.3,
} as const;

export type V3 = [number, number, number];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (a: V3, b: V3): V3 => mul(add(a, b), 0.5);
const lerp3 = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t));
function norm(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-9 ? [0, 0, 0] : mul(a, 1 / l);
}
function rotX(v: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}
function rotY(v: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rotZ(v: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

/**
 * Basis eines Glieds (Ruhelage hängt nach unten): Beugung nach vorn (theta) und seitlich (phi).
 * Identisch zur Ausrichtung in `Figure.tsx`.
 */
export function limbBasis(theta: number, phi: number, side: number): [V3, V3, V3] {
  const cp = Math.cos(phi);
  const d = norm([side * Math.sin(phi), -Math.cos(theta) * cp, -Math.sin(theta) * cp]);
  let x: V3 = sub([1, 0, 0], mul(d, d[0]));
  if (dot(x, x) < 1e-4) x = sub([0, 0, 1], mul(d, d[2]));
  x = norm(x);
  const y: V3 = mul(d, -1);
  const z = cross(x, y);
  return [x, y, z];
}
const applyBasis = (b: [V3, V3, V3], v: V3): V3 => add(add(mul(b[0], v[0]), mul(b[1], v[1])), mul(b[2], v[2]));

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

export interface Placement {
  x: number;
  y: number;
  /** Höhe über Boden (Sprung, Kasten) */
  z: number;
  heading: number;
  g: Gender;
}

/** Gelenkpositionen in three.js-Weltkoordinaten (x, Höhe, Feld-y). */
export function joints(pose: Pose, at: Placement): Joints {
  const s = genderScale(at.g);
  const bodyAmt = Math.min(1, Math.abs(pose.body) / 1.5);
  const pivotY = (BODY.pivot * s - pose.crouch * s) * (1 - bodyAmt) + BODY.pivotLow * bodyAmt;
  const torso = (v: V3): V3 => rotX(rotZ(v, pose.side), -pose.lean);
  const toWorld = (local: V3): V3 => {
    // Rumpf (skaliert) → Becken → Wurzel
    const p = add([0, pivotY, 0], rotX(mul(torso(local), s), pose.body));
    const r = rotY(p, -at.heading);
    return [r[0] + at.x, r[1] + at.z + pose.lift * s, r[2] + at.y];
  };
  const arm = (side: -1 | 1, sh: number, ab: number, el: number) => {
    const b = limbBasis(sh, ab, side);
    const shoulder: V3 = [side * BODY.shoulderX, BODY.shoulderY, 0];
    const elbow = add(shoulder, applyBasis(b, [0, -BODY.upper, 0]));
    const hand = add(elbow, applyBasis(b, rotX([0, -BODY.fore, 0], el)));
    return { shoulder: toWorld(shoulder), elbow: toWorld(elbow), hand: toWorld(hand) };
  };
  const L = arm(-1, pose.shL, pose.abL, pose.elL);
  const R = arm(1, pose.shR, pose.abR, pose.elR);
  return {
    shoulderL: L.shoulder,
    shoulderR: R.shoulder,
    elbowL: L.elbow,
    elbowR: R.elbow,
    handL: L.hand,
    handR: R.hand,
    head: toWorld([0, BODY.headY, 0]),
    forward: [Math.sin(at.heading), 0, -Math.cos(at.heading)],
    right: [Math.cos(at.heading), 0, Math.sin(at.heading)],
  };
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
      p = add(hm, mul(norm(sub(hm, j.head)), r + 0.02));
      break;
    }
    case 'block': {
      const hm = mid(j.handL, j.handR);
      const sm = mid(j.shoulderL, j.shoulderR);
      p = add(add(hm, mul(norm(sub(hm, sm)), r + 0.03)), mul(j.forward, 0.05));
      break;
    }
    case 'platform': {
      // Treffpunkt auf den Unterarmen, kurz vor den Handgelenken
      const em = mid(j.elbowL, j.elbowR);
      const hm = mid(j.handL, j.handR);
      const f = norm(sub(hm, em));
      let n = norm(cross(j.right, f));
      if (n[1] < 0) n = mul(n, -1);
      p = add(lerp3(em, hm, 0.6), mul(n, r + 0.05));
      break;
    }
    case 'strike': {
      // Schlaghand (rechts), Ball vor der Handfläche
      const dir = norm(sub(j.handR, j.shoulderR));
      p = add(add(j.handR, mul(dir, 0.07)), mul(j.forward, r));
      break;
    }
    case 'under':
      p = add(add(j.handR, mul(j.forward, r + 0.02)), mul(UP, 0.02));
      break;
    case 'left':
      // Ball liegt auf der linken Hand (Anwurf)
      p = add(add(j.handL, mul(UP, r)), mul(j.forward, 0.02));
      break;
    case 'front': {
      const hm = mid(j.handL, j.handR);
      p = add(hm, mul(j.forward, r));
      break;
    }
  }
  const c = toCourt(p);
  if (c[2] < r) c[2] = r;
  return c;
}
