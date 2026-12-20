/**
 * Körperhaltungen der stilisierten Figuren als Gelenkwinkel (anatomisch: Beugung positiv, Radiant).
 * Die Figur-Komponente übersetzt diese Werte in Rotationen der Körperteile.
 */
import type { ActorState } from './timeline';
import { SELF_TOSS, TOUCH_WINDOW } from './constants';
import { TOUCH_ACTS, type TouchAct } from '../domain/schema';

export interface Pose {
  crouch: number; // Absenken der Hüfte in m
  lean: number; // Rumpfvorlage
  side: number; // Rumpfseitneigung
  body: number; // Ganzkörperneigung (Liegestütz/Liegen), -: Bauchlage, +: Rückenlage
  lift: number; // zusätzliche Höhe (Zehenstand) in m
  head: number;
  shL: number; // Schulterbeugung (Arm nach vorn/oben)
  shR: number;
  abL: number; // Schulterabspreizung
  abR: number;
  elL: number; // Ellbogenbeugung
  elR: number;
  hipL: number; // Hüftbeugung
  hipR: number;
  hipAbL: number; // Hüftabspreizung
  hipAbR: number;
  knL: number; // Kniebeugung
  knR: number;
}

export const ZERO: Pose = {
  crouch: 0,
  lean: 0,
  side: 0,
  body: 0,
  lift: 0,
  head: 0,
  shL: 0.05,
  shR: 0.05,
  abL: 0.12,
  abR: 0.12,
  elL: 0.15,
  elR: 0.15,
  hipL: 0,
  hipR: 0,
  hipAbL: 0.04,
  hipAbR: 0.04,
  knL: 0.05,
  knR: 0.05,
};

const P = (o: Partial<Pose>): Pose => ({ ...ZERO, ...o });

export const READY = P({ crouch: 0.2, lean: 0.4, shL: 0.55, shR: 0.55, abL: 0.25, abR: 0.25, elL: 0.9, elR: 0.9, hipL: 0.75, hipR: 0.75, knL: 1.05, knR: 1.05, hipAbL: 0.14, hipAbR: 0.14, head: -0.25 });

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const o = {} as Pose;
  for (const k of Object.keys(a) as (keyof Pose)[]) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
}

/** Keyframes [Phase, Pose] linear interpoliert (mit weicher Kurve) */
function keys(frames: [number, Pose][], phase: number): Pose {
  if (phase <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [p1, pose1] = frames[i];
    const [p0, pose0] = frames[i - 1];
    if (phase <= p1) {
      const u = (phase - p0) / Math.max(1e-6, p1 - p0);
      return lerpPose(pose0, pose1, u * u * (3 - 2 * u));
    }
  }
  return frames[frames.length - 1][1];
}

export const contactPhase = (act: TouchAct) => {
  const [pre, post] = TOUCH_WINDOW[act];
  return pre / (pre + post);
};

/** Phase, in der beim Selbst-Anwurf der Ball die Hand verlässt (0, wenn vor dem Zeitfenster) */
export const releasePhase = (act: TouchAct) => {
  const [pre, post] = TOUCH_WINDOW[act];
  const toss = SELF_TOSS[act] ?? 0;
  return Math.max(0, (pre - toss) / (pre + post));
};

const PASS = P({ crouch: 0.24, lean: 0.45, shL: 0.75, shR: 0.75, abL: -0.22, abR: -0.22, elL: 0, elR: 0, hipL: 0.85, hipR: 0.85, knL: 1.2, knR: 1.2, hipAbL: 0.16, hipAbR: 0.16 });
const PASS_UP = P({ ...PASS, crouch: 0.12, lean: 0.25, shL: 0.95, shR: 0.95, knL: 0.6, knR: 0.6, hipL: 0.45, hipR: 0.45 });
const SET_PRE = P({ crouch: 0.12, lean: 0.05, shL: 2.55, shR: 2.55, abL: 0.45, abR: 0.45, elL: 1.6, elR: 1.6, hipL: 0.35, hipR: 0.35, knL: 0.55, knR: 0.55, head: 0.3 });
const SET_OUT = P({ crouch: 0, lean: -0.05, shL: 2.85, shR: 2.85, abL: 0.25, abR: 0.25, elL: 0.35, elR: 0.35, head: 0.35 });
const ARMS_BACK = P({ crouch: 0.28, lean: 0.55, shL: -0.9, shR: -0.9, abL: 0.2, abR: 0.2, elL: 0.2, elR: 0.2, hipL: 0.9, hipR: 0.9, knL: 1.3, knR: 1.3 });
const COCK = P({ lean: -0.15, shL: 2.4, shR: 2.6, abL: 0.2, abR: 0.6, elL: 0.3, elR: 1.9, hipL: 0.2, hipR: 0.3, knL: 0.5, knR: 0.6, head: 0.35 });
const HIT = P({ lean: 0.15, shL: 1.2, shR: 3.0, abL: 0.2, abR: 0.15, elL: 0.6, elR: 0.05, hipL: 0.4, hipR: 0.3, knL: 0.6, knR: 0.5, head: 0.2 });
const TIP = P({ lean: 0.1, shL: 1.2, shR: 2.85, abL: 0.2, abR: 0.15, elL: 0.6, elR: 0.45, hipL: 0.4, hipR: 0.3, knL: 0.6, knR: 0.5, head: 0.25 });
const FOLLOW = P({ crouch: 0.15, lean: 0.4, shL: 0.6, shR: 0.7, abL: 0.2, abR: -0.1, elL: 0.6, elR: 0.3, hipL: 0.6, hipR: 0.6, knL: 0.9, knR: 0.9 });
const BLOCK_PRE = P({ crouch: 0.22, lean: 0.1, shL: 2.3, shR: 2.3, abL: 0.15, abR: 0.15, elL: 0.8, elR: 0.8, hipL: 0.7, hipR: 0.7, knL: 1.2, knR: 1.2 });
const BLOCK_UP = P({ lean: 0.05, shL: 2.8, shR: 2.8, abL: 0.12, abR: 0.12, elL: 0.05, elR: 0.05, head: 0.15, hipL: 0.1, hipR: 0.1, knL: 0.2, knR: 0.2 });
const DIG = P({ crouch: 0.42, lean: 0.7, shL: 0.6, shR: 0.6, abL: -0.22, abR: -0.22, elL: 0, elR: 0, hipL: 1.25, hipR: 1.0, knL: 1.6, knR: 1.4, hipAbL: 0.35, hipAbR: 0.35, head: -0.3 });
const TOSS_LOW = P({ crouch: 0.1, lean: 0.3, shL: -0.2, shR: -0.2, elL: 0.2, elR: 0.2, hipL: 0.35, hipR: 0.35, knL: 0.5, knR: 0.5 });
const TOSS_HIGH = P({ lean: 0.1, shL: 1.7, shR: 1.7, elL: 0.1, elR: 0.1 });
/** Ball vor der Brust in der linken Hand, rechte Hand locker */
const SERVE_HOLD = P({ lean: 0.08, shL: 1.15, shR: 0.45, abL: -0.25, abR: 0.2, elL: 0.75, elR: 0.6, hipL: 0.15, hipR: -0.1, knL: 0.2, knR: 0.15, head: -0.05 });
/** Linker Arm hebt den Ball gestreckt an (Moment des Loslassens) */
const SERVE_RELEASE = P({ lean: -0.02, shL: 2.2, shR: 0.8, abL: 0.0, abR: 0.45, elL: 0.12, elR: 0.9, hipL: 0.15, hipR: -0.15, knL: 0.25, knR: 0.2, head: 0.35 });
const UNDER_HOLD = P({ crouch: 0.08, lean: 0.4, shL: 0.95, shR: 0.1, abL: -0.1, elL: 0.35, elR: 0.1, hipL: 0.45, hipR: 0.1, knL: 0.5, knR: 0.35, head: -0.2 });
export const CATCH = P({ crouch: 0.08, lean: 0.15, shL: 1.35, shR: 1.35, abL: -0.1, abR: -0.1, elL: 0.7, elR: 0.7, hipL: 0.3, hipR: 0.3, knL: 0.4, knR: 0.4 });
const SERVE_COCK = P({ lean: -0.2, shL: 1.8, shR: 2.6, abL: 0.2, abR: 0.6, elL: 0.3, elR: 1.9, hipL: 0.3, hipR: -0.2, knL: 0.3, knR: 0.3, head: 0.4 });
const UNDER_BACK = P({ crouch: 0.1, lean: 0.45, shL: 0.7, shR: -0.9, elL: 0.3, elR: 0, hipL: 0.5, hipR: 0.1, knL: 0.6, knR: 0.4 });
const UNDER_HIT = P({ crouch: 0.06, lean: 0.35, shL: 0.6, shR: 0.9, elL: 0.3, elR: 0, hipL: 0.45, hipR: 0.2, knL: 0.5, knR: 0.3 });
const THROW_BACK = P({ lean: -0.2, shL: 2.8, shR: 2.8, elL: 1.4, elR: 1.4, head: 0.3 });
const THROW_OUT = P({ lean: 0.1, shL: 2.45, shR: 2.45, elL: 0.15, elR: 0.15, head: 0.2 });

export function touchPose(act: TouchAct, phase: number): Pose {
  const c = contactPhase(act);
  const r = releasePhase(act);
  // Phasen zwischen Loslassen (r) und Kontakt (c)
  const rc = (u: number) => r + (c - r) * u;
  switch (act) {
    case 'pass':
      return keys([[0, READY], [c * 0.6, PASS], [c, PASS], [Math.min(1, c + 0.25), PASS_UP], [1, READY]], phase);
    case 'dig':
      return keys([[0, READY], [c * 0.55, DIG], [c, DIG], [1, READY]], phase);
    case 'set':
    case 'overhead':
      return keys([[0, READY], [c * 0.55, SET_PRE], [c, SET_PRE], [Math.min(1, c + 0.2), SET_OUT], [1, ZERO]], phase);
    case 'jumpset':
      return keys([[0, BLOCK_PRE], [c * 0.55, SET_PRE], [c, SET_PRE], [Math.min(1, c + 0.2), SET_OUT], [1, ZERO]], phase);
    case 'attack':
    case 'tip':
      return keys([[0, ARMS_BACK], [c * 0.35, ARMS_BACK], [c * 0.75, COCK], [c, act === 'tip' ? TIP : HIT], [Math.min(1, c + 0.3), FOLLOW], [1, READY]], phase);
    case 'jumpserve':
    case 'serve':
    case 'standattack':
    case 'hit':
      return keys(
        [
          [0, SERVE_HOLD],
          [Math.max(0.001, r * 0.55), SERVE_HOLD],
          [Math.max(0.002, r), SERVE_RELEASE],
          [rc(0.75), SERVE_COCK],
          [c, HIT],
          [Math.min(1, c + 0.3), FOLLOW],
          [1, ZERO],
        ],
        phase,
      );
    case 'block':
      return keys([[0, BLOCK_PRE], [c * 0.4, BLOCK_PRE], [c, BLOCK_UP], [Math.min(1, c + 0.25), BLOCK_UP], [1, BLOCK_PRE]], phase);
    case 'underserve':
      return keys([[0, UNDER_HOLD], [Math.max(0.001, r), UNDER_HOLD], [rc(0.55), UNDER_BACK], [c, UNDER_HIT], [1, P({ ...UNDER_HIT, shR: 1.6 })]], phase);
    case 'toss':
      return keys([[0, TOSS_LOW], [c, TOSS_HIGH], [1, ZERO]], phase);
    case 'throw':
      return keys([[0, CATCH], [c * 0.6, THROW_BACK], [c, THROW_OUT], [1, ZERO]], phase);
    case 'catch':
      return keys([[0, READY], [c, CATCH], [1, CATCH]], phase);
  }
}

const wave = (p: number) => Math.sin(p * Math.PI * 2);
const bump = (p: number) => Math.sin(p * Math.PI); // 0 → 1 → 0

function exercisePose(name: string, phase: number): Pose {
  const b = bump(phase);
  switch (name) {
    case 'stand':
      return ZERO;
    case 'ready':
      return READY;
    case 'squat':
      return P({ crouch: 0.42 * b, lean: 0.5 * b, hipL: 1.5 * b, hipR: 1.5 * b, knL: 2.0 * b, knR: 2.0 * b, shL: 1.5 * b, shR: 1.5 * b, elL: 0.1, elR: 0.1, hipAbL: 0.18, hipAbR: 0.18 });
    case 'lunge':
      return P({ crouch: 0.38 * b, lean: 0.05, hipL: 1.4 * b, knL: 1.6 * b, hipR: -0.35 * b, knR: 1.6 * b, shL: 0.2, shR: 0.2 });
    case 'sidelunge':
      return P({ crouch: 0.3 * b, lean: 0.35 * b, hipAbL: 0.15 + 0.45 * b, hipAbR: 0.15 + 0.3 * b, hipL: 0.9 * b, knL: 1.5 * b, shL: 1.2 * b, shR: 1.2 * b });
    case 'jumpjack':
      return P({ abL: 0.15 + 2.6 * b, abR: 0.15 + 2.6 * b, elL: 0.1, elR: 0.1, hipAbL: 0.05 + 0.3 * b, hipAbR: 0.05 + 0.3 * b, knL: 0.3 * (1 - b), knR: 0.3 * (1 - b) });
    case 'highknees': {
      const l = Math.max(0, wave(phase));
      const r = Math.max(0, -wave(phase));
      return P({ hipL: 1.6 * l, knL: 1.7 * l, hipR: 1.6 * r, knR: 1.7 * r, shL: 0.9 * r - 0.3 * l, shR: 0.9 * l - 0.3 * r, elL: 1.4, elR: 1.4, lift: 0.04 });
    }
    case 'armcircle': {
      const a = phase * Math.PI * 2;
      return P({ shL: 1.5 + 1.5 * Math.sin(a), shR: 1.5 + 1.5 * Math.sin(a), abL: 0.9 + 0.6 * Math.cos(a), abR: 0.9 + 0.6 * Math.cos(a), elL: 0.05, elR: 0.05 });
    }
    case 'stretchup':
      return P({ shL: 3.05, shR: 3.05, abL: 0.1, abR: 0.1, elL: 0, elR: 0, lift: 0.06 * b, head: 0.2 });
    case 'sidestretch':
      return P({ shL: 3.0, shR: 0.1, abL: 0.3, abR: 0.2, elL: 0.1, side: 0.4 * b, hipAbL: 0.12, hipAbR: 0.12 });
    case 'quadstretch':
      return P({ hipR: -0.25, knR: 2.5, shR: -0.6, elR: 0.4, shL: 0.3, abL: 0.5, lean: 0.05 });
    case 'hamstring':
      return P({ lean: 0.85 + 0.25 * b, hipL: 0.15, knL: 0, knR: 0.5, hipR: -0.15, shL: 1.25, shR: 1.25, elL: 0.05, elR: 0.05, head: -0.2 });
    case 'calfraise':
      return P({ lift: 0.08 * b, shL: 0.1, shR: 0.1 });
    case 'plank':
      return P({ body: -1.42, shL: 1.55, shR: 1.55, elL: 1.6, elR: 1.6, knL: 0, knR: 0, head: 0.15 });
    case 'pushup':
      return P({ body: -1.32 + 0.12 * b, shL: 1.45 - 0.1 * b, shR: 1.45 - 0.1 * b, elL: 0.2 + 1.2 * b, elR: 0.2 + 1.2 * b, abL: 0.35, abR: 0.35, head: 0.15 });
    case 'sit':
      return P({ crouch: 0.78, lean: -0.15, hipL: 1.55, hipR: 1.55, knL: 0.25, knR: 0.25, shL: 0.4, shR: 0.4, elL: 0.2, elR: 0.2 });
    case 'lie':
      return P({ body: 1.55, shL: 0.1, shR: 0.1, abL: 0.4, abR: 0.4 });
    case 'jump':
      return P({ crouch: 0.15 * (1 - b), shL: 0.4 + 2.4 * b, shR: 0.4 + 2.4 * b, elL: 0.1, elR: 0.1, hipL: 0.5 * (1 - b), hipR: 0.5 * (1 - b), knL: 0.9 * (1 - b), knR: 0.9 * (1 - b) });
    case 'kneel':
      return P({ crouch: 0.45, hipL: 0.05, hipR: 1.4, knL: 1.6, knR: 1.5, lean: 0.05 });
    case 'celebrate':
      return P({ shL: 2.9, shR: 2.9, abL: 0.5, abR: 0.5, elL: 0.2, elR: 0.2, lift: 0.08 * b, head: 0.3 });
    case 'point':
      return P({ shR: 1.55, elR: 0, abR: 0.1 });
    default:
      return ZERO;
  }
}

/** Laufzyklus; `cycle` = zurückgelegte Schritt-Phase in Radiant */
export function locomotionPose(style: string | undefined, speed: number, cycle: number): Pose {
  const s = Math.min(1, speed / 4);
  const sw = Math.sin(cycle);
  if (style === 'shuffle' || style === 'crossover') {
    const a = Math.abs(sw);
    return P({ ...READY, hipAbL: 0.15 + 0.35 * a, hipAbR: 0.15 + 0.35 * (1 - a), knL: 1.0 + 0.2 * a, knR: 1.0 + 0.2 * (1 - a), lift: 0.04 * a });
  }
  if (style === 'back') {
    return P({ crouch: 0.1, lean: 0.25, hipL: 0.5 + 0.45 * sw * s, hipR: 0.5 - 0.45 * sw * s, knL: 0.9 + 0.4 * Math.max(0, sw), knR: 0.9 + 0.4 * Math.max(0, -sw), shL: 0.5, shR: 0.5, elL: 1.0, elR: 1.0 });
  }
  if (style === 'skip') {
    return P({ hipL: 1.3 * Math.max(0, sw), knL: 1.5 * Math.max(0, sw), hipR: 1.3 * Math.max(0, -sw), knR: 1.5 * Math.max(0, -sw), shL: -0.8 * sw, shR: 0.8 * sw, elL: 1.4, elR: 1.4, lift: 0.1 * Math.abs(sw) });
  }
  const amp = 0.35 + 0.55 * s;
  return P({
    lean: 0.12 + 0.2 * s,
    hipL: amp * sw + 0.15,
    hipR: -amp * sw + 0.15,
    knL: 0.25 + (0.3 + 0.9 * s) * Math.max(0, -sw),
    knR: 0.25 + (0.3 + 0.9 * s) * Math.max(0, sw),
    shL: -amp * 0.9 * sw,
    shR: amp * 0.9 * sw,
    elL: 1.2,
    elR: 1.2,
    lift: 0.03 * s * Math.abs(sw),
  });
}

const ARM_KEYS = ['shL', 'shR', 'abL', 'abR', 'elL', 'elR'] as const;

export function poseFor(a: ActorState, cycle: number): Pose {
  const m = a.motion;
  let pose: Pose;
  if (m === 'move') pose = locomotionPose(a.moveStyle, a.speed, cycle);
  else if (m === 'ready' || m === 'stand' || m === 'run') pose = m === 'ready' ? READY : ZERO;
  else if ((TOUCH_ACTS as readonly string[]).includes(m)) pose = touchPose(m as TouchAct, a.phase);
  else pose = exercisePose(m, a.phase);
  // Ball wird getragen: Arme halten den Ball vor dem Körper
  if (a.carry && m === 'move') {
    pose = { ...pose };
    for (const k of ARM_KEYS) pose[k] = CATCH[k];
  }
  return pose;
}
