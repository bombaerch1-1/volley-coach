/**
 * Körperhaltungen und Bewegungsabläufe der Figuren.
 *
 * Eine Haltung besteht aus Rumpf- und Armwinkeln (Radiant) sowie Fußzielen in Metern relativ zur
 * Standposition. Bewegungen sind Schlüsselbilder auf einer Zeitachse relativ zum Ballkontakt
 * (Ausholen – Absprung – Treffen – Ausschwung – Landung) und werden geschwindigkeitsstetig
 * interpoliert, damit sie fließen statt von Bild zu Bild zu springen.
 */
import type { ActorState } from './timeline';
import { halfAirtime, JUMP_HEIGHT, SELF_TOSS, TOUCH_WINDOW } from './constants';
import { armTo } from './body';
import { clamp, smooth01 } from './math3';
import { TOUCH_ACTS, type TouchAct } from '../domain/schema';

export interface Pose {
  crouch: number; // Absenken der Hüfte in m
  px: number; // Hüfte seitlich (rechts +)
  pz: number; // Hüfte nach hinten (+) / vorn (−)
  pyaw: number; // Hüftdrehung nach rechts
  lean: number; // Rumpfvorlage
  side: number; // Rumpfseitneigung (links +)
  twist: number; // Schulterdrehung gegen die Hüfte (+ = rechte Schulter zurück)
  body: number; // Ganzkörperneigung: − Bauchlage, + Rückenlage
  lift: number; // Hüfte über Normalhöhe (Zehenstand)
  head: number; // Kopf hoch (+)
  heady: number; // Kopfdrehung nach rechts
  look: number; // Anteil, mit dem der Kopf dem Ball folgt
  shL: number; // Schulterbeugung (Arm nach vorn/oben)
  shR: number;
  abL: number; // Schulterabspreizung
  abR: number;
  roL: number; // Drehung des Oberarms (Unterarm nach innen +)
  roR: number;
  elL: number; // Ellbogenbeugung
  elR: number;
  wrL: number; // Handgelenk (+ = Handrücken Richtung Unterarm)
  wrR: number;
  prL: number; // Unterarmdrehung: 0 Handfläche zur Beugeseite, π/2 nach innen, π zur Streckseite
  prR: number;
  fLx: number; // Fußziele: rechts/oben/hinten in m, Fersenhub, Auswärtsdrehung
  fLy: number;
  fLz: number;
  fLp: number;
  fLw: number;
  fRx: number;
  fRy: number;
  fRz: number;
  fRp: number;
  fRw: number;
  hik: number; // 1 = Hände stützen auf dem Boden (Ziele hL/hR)
  elOut: number; // Stützarm: Ellbogen nach außen-hinten (1) oder unten (0)
  hLx: number;
  hLy: number;
  hLz: number;
  hRx: number;
  hRy: number;
  hRz: number;
}
const POSE_KEYS = [
  'crouch', 'px', 'pz', 'pyaw', 'lean', 'side', 'twist', 'body', 'lift', 'head', 'heady', 'look',
  'shL', 'shR', 'abL', 'abR', 'roL', 'roR', 'elL', 'elR', 'wrL', 'wrR', 'prL', 'prR',
  'fLx', 'fLy', 'fLz', 'fLp', 'fLw', 'fRx', 'fRy', 'fRz', 'fRp', 'fRw',
  'hik', 'elOut', 'hLx', 'hLy', 'hLz', 'hRx', 'hRy', 'hRz',
] as const satisfies readonly (keyof Pose)[];

const HALF = Math.PI / 2;

export const ZERO: Pose = {
  crouch: 0.008, px: 0, pz: 0, pyaw: 0, lean: 0.03, side: 0, twist: 0, body: 0, lift: 0, head: 0, heady: 0, look: 0.9,
  shL: 0.06, shR: 0.06, abL: 0.14, abR: 0.14, roL: 0, roR: 0, elL: 0.22, elR: 0.22, wrL: 0, wrR: 0, prL: HALF, prR: HALF,
  fLx: -0.13, fLy: 0, fLz: 0, fLp: 0, fLw: 0.14, fRx: 0.13, fRy: 0, fRz: 0, fRp: 0, fRw: 0.14,
  hik: 0, elOut: 1, hLx: -0.22, hLy: 0.05, hLz: -0.5, hRx: 0.22, hRy: 0.05, hRz: -0.5,
};

const P = (o: Partial<Pose>, base: Pose = ZERO): Pose => ({ ...base, ...o });

/** Beide Handgelenke symmetrisch im Rumpfsystem (x nach außen, y über Hüfte, z: − vorn) */
function hands(x: number, y: number, z: number, pole: [number, number, number], wr = 0, pr = HALF): Partial<Pose> {
  const r = armTo(1, [x, y, z], pole);
  return { shL: r.sh, shR: r.sh, abL: r.ab, abR: r.ab, elL: r.el, elR: r.el, roL: r.ro, roR: r.ro, wrL: wr, wrR: wr, prL: pr, prR: pr };
}
function handOne(side: 'L' | 'R', x: number, y: number, z: number, pole: [number, number, number], wr = 0, pr = HALF): Partial<Pose> {
  const r = armTo(1, [x, y, z], pole);
  return side === 'L'
    ? { shL: r.sh, abL: r.ab, elL: r.el, roL: r.ro, wrL: wr, prL: pr }
    : { shR: r.sh, abR: r.ab, elR: r.el, roR: r.ro, wrR: wr, prR: pr };
}
/** Fußstellung: halbe Breite, Versatz links/rechts nach vorn (−) bzw. hinten (+) */
const feet = (w: number, zl = 0, zr = 0, out = 0.2): Partial<Pose> => ({ fLx: -w, fRx: w, fLz: zl, fRz: zr, fLw: out, fRw: out });

export const READY = P({
  crouch: 0.17, pz: 0.12, lean: 0.52, head: 0.35, ...feet(0.29, -0.06, 0.06),
  ...hands(0.24, 0.2, -0.36, [0.8, -0.6, 0.3], 0, 0.9), fLp: 0.12, fRp: 0.12,
});

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const o = {} as Pose;
  for (const k of POSE_KEYS) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
}

export type Frame = [time: number, pose: Pose];

/** Schlüsselbilder stetig in Lage und Geschwindigkeit interpolieren (monoton, ohne Überschwingen) */
export function keys(frames: Frame[], t: number): Pose {
  const n = frames.length;
  if (t <= frames[0][0]) return frames[0][1];
  if (t >= frames[n - 1][0]) return frames[n - 1][1];
  let i = 1;
  while (t > frames[i][0]) i++;
  const [t0, a] = frames[i - 1];
  const [t1, b] = frames[i];
  const h = Math.max(1e-6, t1 - t0);
  const u = (t - t0) / h;
  const pre = i > 1 ? frames[i - 2] : undefined;
  const nxt = i < n - 1 ? frames[i + 1] : undefined;
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = 3 * u2 - 2 * u3;
  const h11 = u3 - u2;
  const o = {} as Pose;
  const slope = (d0: number, d1: number) => (d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1));
  for (const k of POSE_KEYS) {
    const d = (b[k] - a[k]) / h;
    if (d === 0 ) {
      o[k] = a[k];
      continue;
    }
    const m0 = pre ? slope((a[k] - pre[1][k]) / Math.max(1e-6, t0 - pre[0]), d) : 0;
    const m1 = nxt ? slope(d, (nxt[1][k] - b[k]) / Math.max(1e-6, nxt[0] - t1)) : 0;
    o[k] = h00 * a[k] + h10 * h * m0 + h01 * b[k] + h11 * h * m1;
  }
  return o;
}

export const contactPhase = (act: TouchAct) => {
  const [pre, post] = TOUCH_WINDOW[act];
  return pre / (pre + post);
};

// ------------------------------------------------------------------ Schlüsselhaltungen

const DOWN: [number, number, number] = [0.5, -1, 0.2];

// Bagger: Arme gestreckt, Schultern nach vorn, Kraft aus den Beinen
const PLATFORM = { shL: 0.82, shR: 0.82, abL: -0.31, abR: -0.31, elL: 0.02, elR: 0.02, roL: 0, roR: 0, wrL: 0.35, wrR: 0.35, prL: 0.25, prR: 0.25 };
const PASS_LOW = P({ crouch: 0.28, pz: 0.17, lean: 0.62, head: 0.3, ...feet(0.32, -0.12, 0.1), ...PLATFORM, shL: 1.3, shR: 1.3, fRp: 0.25 });
const PASS_HIT = P({ crouch: 0.17, pz: 0.08, lean: 0.46, head: 0.3, ...feet(0.32, -0.12, 0.1), ...PLATFORM, shL: 1.45, shR: 1.45, fRp: 0.35 });
const PASS_UP = P({ crouch: 0.06, pz: 0, lean: 0.22, head: 0.35, ...feet(0.32, -0.12, 0.1), ...PLATFORM, shL: 1.6, shR: 1.6, fRp: 0.55 });

// Abwehr: tief, breiter Schritt, Arme unter den Ball
const DIG_LOW = P({ crouch: 0.42, pz: 0.16, lean: 0.95, head: 0.55, ...feet(0.42, -0.3, 0.16, 0.35), ...PLATFORM, shL: 1.5, shR: 1.5, fRp: 0.6 });
const DIG_HIT = P({ ...DIG_LOW, crouch: 0.38, lean: 0.82, shL: 1.66, shR: 1.66 });
const DIG_UP = P({ ...DIG_LOW, crouch: 0.26, pz: 0.08, lean: 0.55, shL: 1.75, shR: 1.75 });

// Pritschen: unter den Ball, Hände über der Stirn, Ganzkörperstreckung
const ELB: [number, number, number] = [1, -0.35, -0.45];
const SET_READY = P({ crouch: 0.16, pz: 0.06, lean: 0.12, head: 0.5, ...feet(0.17, 0.05, -0.14, 0.12), ...hands(0.2, 0.72, -0.3, ELB, 0.5, 2.2), fLp: 0.2 });
const SET_TOUCH = P({ crouch: 0.11, pz: 0.03, lean: 0.04, head: 0.6, ...feet(0.17, 0.05, -0.14, 0.12), ...hands(0.155, 0.93, -0.2, ELB, 0.85, 2.3), fLp: 0.25 });
const SET_PUSH = P({ crouch: 0, lift: 0.05, pz: -0.03, lean: 0.02, head: 0.6, ...feet(0.17, 0.05, -0.14, 0.12), ...hands(0.17, 1.06, -0.24, ELB, 0.1, 2.6), fLp: 0.45, fRp: 0.2 });

// Angriff
const HANG = (l: [number, number, number, number], r: [number, number, number, number]): Partial<Pose> => ({
  fLx: l[0], fLy: l[1], fLz: l[2], fLp: l[3], fRx: r[0], fRy: r[1], fRz: r[2], fRp: r[3], fLw: 0.05, fRw: 0.05,
});
const SWING_BACK = P({ crouch: 0.3, pz: 0.16, lean: 0.72, head: 0.6, pyaw: 0.35, ...feet(0.2, -0.16, 0.12, 0.05), shL: -1.05, shR: -1.05, abL: 0.25, abR: 0.25, elL: 0.12, elR: 0.12, prL: HALF, prR: HALF });
const DRIVE = P({ crouch: 0.17, pz: 0.04, lean: 0.32, head: 0.5, pyaw: 0.3, ...feet(0.2, -0.16, 0.12, 0.05), shL: 0.9, shR: 0.7, abL: 0.2, abR: 0.2, elL: 0.35, elR: 0.4, fLp: 0.5, fRp: 0.6 });
const TAKEOFF = P({ crouch: -0.01, lean: -0.02, head: 0.5, pyaw: 0.25, ...feet(0.17, -0.12, 0.1, 0.05), shL: 2.5, shR: 2.1, abL: 0.15, abR: 0.35, elL: 0.25, elR: 0.9, lift: 0.08, fLp: 1.0, fRp: 1.05 });
/** Bogenspannung: Schlagschulter zurück, Ellbogen hoch, Gegenarm zeigt zum Ball, Unterschenkel hinten */
const COCK = P({
  crouch: 0, pz: -0.05, lean: -0.24, side: 0.1, twist: 0.75, pyaw: 0.25, head: 0.55,
  ...HANG([-0.12, 0.2, 0.3, 1.1], [0.14, 0.34, 0.42, 1.2]),
  shL: 2.55, abL: 0.05, elL: 0.12, ...handOne('R', 0.36, 0.86, 0.2, [0.9, 0.5, 0.5], 0.3, Math.PI),
});
/** Treffpunkt: Arm gestreckt vor der Schulter, Körper richtet sich auf */
const HIT = P({
  crouch: 0, lean: 0.14, side: 0.16, twist: -0.22, pyaw: 0, head: 0.35,
  ...HANG([-0.11, -0.1, 0.0, 0.8], [0.13, -0.06, 0.14, 0.95]),
  shL: 0.95, abL: 0.25, elL: 1.2, shR: 2.82, abR: 0.0, elR: 0.06, roR: 0, wrR: -0.1, prR: Math.PI,
});
const SNAP = P({
  crouch: 0, lean: 0.42, side: 0.08, twist: -0.55, pyaw: -0.15, head: 0.25,
  ...HANG([-0.12, -0.06, -0.14, 0.55], [0.13, -0.08, -0.06, 0.65]),
  shL: 0.2, abL: 0.35, elL: 1.35, shR: 1.35, abR: -0.12, elR: 0.25, roR: 0, wrR: -0.7, prR: Math.PI,
});
const TOUCHDOWN = P({ crouch: 0.07, lean: 0.3, head: 0.3, twist: -0.25, ...feet(0.2, -0.08, 0.04, 0.12), shL: 0.35, shR: 0.45, abL: 0.45, abR: 0.2, elL: 0.8, elR: 0.5, fLp: 0.55, fRp: 0.55 });
const ABSORB = P({ crouch: 0.3, pz: 0.15, lean: 0.55, head: 0.4, ...feet(0.22, -0.08, 0.04, 0.12), shL: 0.35, shR: 0.4, abL: 0.45, abR: 0.4, elL: 0.8, elR: 0.7 });
const TIP_HIT = P({ ...HIT, shR: 2.68, elR: 0.42, wrR: 0.25, twist: -0.1, lean: 0.08 });
const TIP_OUT = P({ ...HIT, shR: 2.45, elR: 0.12, wrR: -0.35, twist: -0.3, lean: 0.15 });

// Aufschlag / Schlag aus dem Stand: Schrittstellung, linker Fuß vorn
const SERVE_FEET = { fLx: -0.13, fLz: -0.24, fRx: 0.17, fRz: 0.18, fLw: 0.05, fRw: 0.55 };
const SERVE_HOLD = P({ crouch: 0.05, lean: 0.1, twist: 0.25, head: 0.1, look: 0.35, ...SERVE_FEET, ...handOne('L', 0.06, 0.38, -0.4, DOWN, 0.6, 0), ...handOne('R', 0.3, 0.5, -0.12, [0.9, -0.5, 0.6], 0, 2.2) });
const SERVE_DIP = P({ ...SERVE_HOLD, crouch: 0.13, lean: 0.2, pz: 0.04, ...handOne('L', 0.1, 0.2, -0.36, DOWN, 0.7, 0), ...handOne('R', 0.34, 0.45, 0.02, [0.9, -0.5, 0.6], 0, 2.2) });
/** Moment des Loslassens: linker Arm gestreckt nach oben */
const SERVE_RELEASE = P({ crouch: 0.03, pz: -0.02, lean: -0.03, twist: 0.45, head: 0.55, ...SERVE_FEET, shL: 2.15, abL: -0.02, elL: 0.06, wrL: 0.9, prL: 0, ...handOne('R', 0.38, 0.68, 0.12, [0.9, 0.1, 0.6], 0.1, 2.8) });
const SERVE_COCK = P({
  crouch: 0.09, pz: 0.1, lean: -0.2, side: 0.05, twist: 0.8, pyaw: 0.3, head: 0.7, ...SERVE_FEET, fLp: 0.15,
  shL: 2.45, abL: 0.08, elL: 0.12, ...handOne('R', 0.38, 0.8, 0.22, [0.9, 0.45, 0.5], 0.3, Math.PI),
});
/** Hüfte schiebt vor, Ellbogen führt */
const SERVE_LEAD = P({
  crouch: 0.04, pz: -0.09, lean: -0.1, side: 0.12, twist: 0.25, pyaw: 0.05, head: 0.6, ...SERVE_FEET, fRp: 0.6,
  shL: 1.6, abL: 0.2, elL: 0.8, ...handOne('R', 0.36, 0.98, 0.1, [0.6, 0.6, -0.7], 0.3, Math.PI),
});
const SERVE_HIT = P({
  crouch: 0.01, pz: -0.14, lean: 0.12, side: 0.14, twist: -0.22, pyaw: -0.05, head: 0.4, ...SERVE_FEET, fRp: 0.9,
  shL: 0.7, abL: 0.3, elL: 1.4, shR: 2.82, abR: 0.0, elR: 0.06, wrR: 0, prR: Math.PI,
});
/** Ausschwung mit Schritt des rechten Fußes ins Feld */
const SERVE_THROUGH = P({
  crouch: 0.1, pz: -0.18, lean: 0.38, side: 0.05, twist: -0.45, pyaw: -0.1, head: 0.3, fLx: -0.13, fLz: -0.24, fRx: 0.15, fRz: -0.5, fLw: 0.05, fRw: 0.1, fLp: 0.35,
  shL: 0.1, abL: 0.35, elL: 1.1, shR: 1.35, abR: -0.1, elR: 0.25, wrR: -0.5, prR: Math.PI,
});
const SERVE_END = P({ ...READY, pz: -0.18, fLx: -0.2, fLz: -0.24, fRx: 0.2, fRz: -0.5 });
/** Trainerschlag: gleiche Technik, bleibt stehen */
const COACH_THROUGH = P({ ...SERVE_THROUGH, pz: -0.08, crouch: 0.06, lean: 0.3, ...SERVE_FEET, fRp: 0.8 });
const COACH_END = P({ crouch: 0.04, ...SERVE_FEET });

// Block
const BLOCK_WAIT = P({ crouch: 0.12, pz: 0.05, lean: 0.12, head: 0.45, ...feet(0.2, 0, 0, 0.1), ...hands(0.27, 0.72, -0.26, [0.6, -1, 0], 0.15, Math.PI) });
const BLOCK_LOAD = P({ crouch: 0.32, pz: 0.16, lean: 0.4, head: 0.6, ...feet(0.2, 0, 0, 0.1), ...hands(0.3, 0.6, -0.24, [0.7, -1, 0.2], 0.15, Math.PI) });
const BLOCK_OFF = P({ crouch: -0.01, lift: 0.08, lean: 0.03, head: 0.45, ...feet(0.18, 0, 0, 0.05), ...hands(0.24, 0.94, -0.2, [0.7, -0.6, -0.4], 0.1, Math.PI), fLp: 1.05, fRp: 1.05 });
/** über die Netzkante greifen: Arme gestreckt, Hüfte leicht gebeugt, Beine vorn */
const BLOCK_UP = P({ crouch: 0, pz: 0.05, lean: 0.12, head: 0.3, ...HANG([-0.13, -0.09, -0.05, 0.65], [0.13, -0.09, -0.05, 0.65]), shL: 2.78, shR: 2.78, abL: -0.07, abR: -0.07, elL: 0.03, elR: 0.03, wrL: -0.25, wrR: -0.25, prL: Math.PI, prR: Math.PI });
const BLOCK_PRESS = P({ ...BLOCK_UP, lean: 0.2, shL: 2.62, shR: 2.62, wrL: -0.4, wrR: -0.4 });
const BLOCK_LAND = P({ crouch: 0.08, lean: 0.12, head: 0.3, ...feet(0.2, 0, 0, 0.12), ...hands(0.26, 0.92, -0.24, [0.7, -0.6, -0.3], 0.1, Math.PI), fLp: 0.55, fRp: 0.55 });
const BLOCK_ABSORB = P({ crouch: 0.3, pz: 0.15, lean: 0.38, head: 0.4, ...feet(0.22, 0, 0, 0.12), ...hands(0.28, 0.6, -0.26, [0.7, -1, 0.1], 0.1, Math.PI) });

// Aufschlag von unten
const UNDER_FEET = { fLx: -0.13, fLz: -0.3, fRx: 0.15, fRz: 0.2, fLw: 0.05, fRw: 0.35 };
const UNDER_HOLD = P({ crouch: 0.12, lean: 0.42, head: 0.2, look: 0.4, ...UNDER_FEET, ...handOne('L', -0.04, 0.16, -0.44, DOWN, 0.6, 0), shR: 0, abR: 0.12, elR: 0.05 });
const UNDER_BACK = P({ crouch: 0.17, pz: 0.08, lean: 0.48, twist: 0.35, head: 0.3, ...UNDER_FEET, ...handOne('L', 0, 0.22, -0.42, DOWN, 0.5, 0), shR: -1.15, abR: 0.15, elR: 0.05, prR: 0.3 });
const UNDER_HIT = P({ crouch: 0.1, pz: -0.08, lean: 0.36, twist: -0.1, head: 0.35, ...UNDER_FEET, fRp: 0.6, shL: 0.35, abL: 0.35, elL: 0.6, shR: 0.75, abR: -0.12, elR: 0.05, wrR: 0.3, prR: 0.1 });
const UNDER_THROUGH = P({ crouch: 0.04, pz: -0.16, lean: 0.12, twist: -0.3, head: 0.4, fLx: -0.13, fLz: -0.3, fRx: 0.15, fRz: -0.45, fLp: 0.3, shL: 0.15, abL: 0.3, elL: 0.5, shR: 2.0, abR: -0.1, elR: 0.15, prR: 0.1 });

// Werfen und Fangen
const GRAB: [number, number, number] = [0.9, -0.8, 0.2];
export const CATCH = P({ crouch: 0.07, lean: 0.14, head: 0.1, look: 0.7, ...feet(0.19, -0.06, 0.06), ...hands(0.135, 0.36, -0.34, GRAB, 0.1, HALF) });
const CATCH_REACH = P({ crouch: 0.1, lean: 0.18, head: 0.3, ...feet(0.19, -0.06, 0.06), ...hands(0.14, 0.5, -0.46, GRAB, 0.25, HALF) });
const CATCH_SOFT = P({ crouch: 0.13, lean: 0.2, head: 0.1, look: 0.7, ...feet(0.19, -0.06, 0.06), ...hands(0.135, 0.32, -0.28, GRAB, 0.1, HALF) });
const TOSS_LOW = P({ crouch: 0.2, pz: 0.1, lean: 0.46, head: 0.4, ...feet(0.18, -0.16, 0.12), ...hands(0.135, 0.06, -0.34, GRAB, 0.1, 0.9) });
const TOSS_OUT = P({ crouch: 0.03, pz: -0.05, lean: 0.06, head: 0.35, ...feet(0.18, -0.16, 0.12), ...hands(0.14, 0.62, -0.48, GRAB, 0.2, 0.9), fRp: 0.6 });
const TOSS_UP = P({ crouch: 0, pz: -0.07, lean: 0, head: 0.4, ...feet(0.18, -0.16, 0.12), ...hands(0.18, 0.86, -0.4, GRAB, 0.2, 0.9), fRp: 0.8 });
const THROW_BACK = P({ crouch: 0.08, pz: 0.06, lean: -0.22, head: 0.5, ...feet(0.16, -0.26, 0.2), ...hands(0.14, 0.92, 0.12, [0.7, 0.4, -0.9], 0.3, HALF) });
const THROW_OUT = P({ crouch: 0.04, pz: -0.08, lean: 0.12, head: 0.35, ...feet(0.16, -0.26, 0.2), ...hands(0.14, 0.98, -0.3, [0.8, -0.2, -0.4], 0.05, HALF), fRp: 0.7 });
const THROW_END = P({ crouch: 0.07, pz: -0.12, lean: 0.36, head: 0.4, ...feet(0.16, -0.26, 0.2), ...hands(0.2, 0.62, -0.46, [0.8, -0.4, 0], -0.4, 2), fRp: 0.9 });

// ------------------------------------------------------------------ Abläufe

const frameCache = new Map<string, Frame[]>();

/** Schlüsselbilder einer Ballaktion (Zeit in s relativ zum Kontakt); a = halbe Flugzeit des Sprungs */
function framesOf(act: TouchAct, a: number): Frame[] {
  const key = `${act}:${a.toFixed(2)}`;
  let f = frameCache.get(key);
  if (!f) {
    f = buildFrames(act, a);
    frameCache.set(key, f);
  }
  return f;
}

function buildFrames(act: TouchAct, a: number): Frame[] {
  const [pre, post] = TOUCH_WINDOW[act];
  const toss = SELF_TOSS[act] ?? 0;
  const land: Frame[] = [[a, TOUCHDOWN], [a + 0.12, ABSORB], [Math.max(a + 0.3, post), READY]];
  switch (act) {
    case 'pass':
      return [[-pre, READY], [-0.16, PASS_LOW], [0, PASS_HIT], [0.18, PASS_UP], [post, READY]];
    case 'dig':
      return [[-pre, READY], [-0.12, DIG_LOW], [0, DIG_HIT], [0.18, DIG_UP], [post, READY]];
    case 'set':
    case 'overhead':
      return [[-pre, READY], [-0.2, SET_READY], [0, SET_TOUCH], [0.14, SET_PUSH], [0.26, SET_PUSH], [post, P({ ...ZERO, crouch: 0.06, ...feet(0.18, 0.02, -0.08) })]];
    case 'jumpset':
      return [
        [-a - 0.3, READY], [-a - 0.12, P({ ...BLOCK_LOAD })], [-a, P({ ...SET_READY, crouch: -0.01, lift: 0.08, fLz: 0, fRz: 0, fLp: 1.05, fRp: 1.05 })],
        [0, P({ ...SET_TOUCH, crouch: 0, ...HANG([-0.12, -0.08, 0.05, 0.85], [0.12, -0.08, 0.03, 0.85]) })],
        [0.12, P({ ...SET_PUSH, lift: 0, ...HANG([-0.12, -0.08, 0.02, 0.8], [0.12, -0.08, 0, 0.8]) })],
        [a, BLOCK_LAND], [a + 0.12, BLOCK_ABSORB], [Math.max(a + 0.3, post), READY],
      ];
    case 'attack':
      return [[-a - 0.42, READY], [-a - 0.2, SWING_BACK], [-a - 0.07, DRIVE], [-a, TAKEOFF], [-Math.min(0.13, a * 0.42), COCK], [0, HIT], [0.12, SNAP], ...land];
    case 'tip':
      return [[-a - 0.42, READY], [-a - 0.2, SWING_BACK], [-a - 0.07, DRIVE], [-a, TAKEOFF], [-Math.min(0.13, a * 0.42), COCK], [0, TIP_HIT], [0.12, TIP_OUT], ...land];
    case 'jumpserve':
      return [
        [-pre, SERVE_HOLD], [-toss - 0.2, SERVE_DIP], [-toss, SERVE_RELEASE], [-a - 0.42, P({ ...READY, look: 0.9 })],
        [-a - 0.2, SWING_BACK], [-a - 0.07, DRIVE], [-a, TAKEOFF], [-Math.min(0.13, a * 0.42), COCK], [0, HIT], [0.12, SNAP], ...land,
      ];
    case 'serve':
      return [[-pre, SERVE_HOLD], [-toss - 0.2, SERVE_DIP], [-toss, SERVE_RELEASE], [-0.32, SERVE_COCK], [-0.09, SERVE_LEAD], [0, SERVE_HIT], [0.15, SERVE_THROUGH], [post, SERVE_END]];
    case 'standattack':
    case 'hit':
      return [[-pre, SERVE_HOLD], [-toss - 0.15, SERVE_DIP], [-toss, SERVE_RELEASE], [-0.26, SERVE_COCK], [-0.08, SERVE_LEAD], [0, SERVE_HIT], [0.15, COACH_THROUGH], [post, COACH_END]];
    case 'block':
      return [
        [-a - 0.36, BLOCK_WAIT], [-a - 0.14, BLOCK_LOAD], [-a, BLOCK_OFF], [-0.08, BLOCK_UP], [0, BLOCK_UP], [0.1, BLOCK_PRESS],
        [a, BLOCK_LAND], [a + 0.12, BLOCK_ABSORB], [Math.max(a + 0.3, post), READY],
      ];
    case 'underserve':
      return [[-pre, UNDER_HOLD], [-toss, UNDER_HOLD], [-0.24, UNDER_BACK], [0, UNDER_HIT], [0.18, UNDER_THROUGH], [post, SERVE_END]];
    case 'toss':
      return [[-pre, CATCH], [-0.22, TOSS_LOW], [0, TOSS_OUT], [0.12, TOSS_UP], [post, ZERO]];
    case 'throw':
      return [[-pre, CATCH], [-0.2, THROW_BACK], [0, THROW_OUT], [0.14, THROW_END], [post, ZERO]];
    case 'catch':
      return [[-pre, READY], [-0.08, CATCH_REACH], [0, CATCH_REACH], [0.14, CATCH_SOFT], [post, CATCH]];
  }
}

/** Haltung `tau` Sekunden vor (−) bzw. nach (+) dem Kontakt */
export function touchPoseAt(act: TouchAct, tau: number, air = halfAirtime(JUMP_HEIGHT[act] ?? 0)): Pose {
  return keys(framesOf(act, air), tau);
}
export function touchPose(act: TouchAct, phase: number, air?: number): Pose {
  const [pre, post] = TOUCH_WINDOW[act];
  return touchPoseAt(act, phase * (pre + post) - pre, air);
}

const TAU = Math.PI * 2;
const bump = (p: number) => 0.5 - 0.5 * Math.cos(clamp(p, 0, 1) * TAU); // 0 → 1 → 0, weich

/** Schritt zur Seite/nach vorn und zurück: [Weganteil, Fußhöhe, Belastung] */
function stepOut(p: number): [number, number, number] {
  const out = smooth01(p / 0.24);
  const back = smooth01((p - 0.76) / 0.24);
  const lift = 0.14 * (Math.sin(Math.PI * clamp(p / 0.24, 0, 1)) + Math.sin(Math.PI * clamp((p - 0.76) / 0.24, 0, 1)));
  return [out - back, lift, smooth01((p - 0.14) / 0.34) - smooth01((p - 0.52) / 0.34)];
}

/** Sprungphasen einer Wiederholung: Ausholen, Flug, Landung */
export const JUMP_PHASES = { off: 0.34, land: 0.76 } as const;

const KNEEL = P({
  crouch: 0.43, lean: 0.06, fLx: -0.14, fLz: -0.4, fRx: 0.12, fRz: 0.36, fRp: 1.25, fRw: 0, fLw: 0,
  ...hands(0.2, 0.06, -0.24, [0.9, -0.4, 0.5], 0, 0.6), 
});
const SIT = P({
  crouch: 0.83, lean: -0.12, body: 0.1, look: 0.5, head: 0.1, fLx: -0.14, fRx: 0.14, fLz: -0.84, fRz: -0.84, fLp: -1.15, fRp: -1.15, fLw: 0.12, fRw: 0.12,
  hik: 1, elOut: 1, hLx: -0.34, hLy: 0.05, hLz: 0.26, hRx: 0.34, hRy: 0.05, hRz: 0.26,
});
const LIE = P({
  crouch: 0.83, body: 1.54, lean: 0, look: 0, head: 0.12, fLx: -0.14, fRx: 0.14, fLz: -0.83, fRz: -0.83, fLp: -1.25, fRp: -1.25, fLw: 0.25, fRw: 0.25,
  shL: 0.02, shR: 0.02, abL: 0.42, abR: 0.42, elL: 0.12, elR: 0.12, prL: 0.6, prR: 0.6,
});
const PLANK = P({
  crouch: 0.665, body: -1.42, lean: 0, look: 0, head: 0.2, ...feet(0.1, 1.02, 1.02, 0), fLp: 1.15, fRp: 1.15,
  hik: 1, elOut: 0, hLx: -0.17, hLy: 0.05, hLz: -0.78, hRx: 0.17, hRy: 0.05, hRz: -0.78,
});
const PUSH_UP = P({
  crouch: 0.515, body: -1.23, lean: 0, look: 0, head: 0.25, ...feet(0.1, 0.99, 0.99, 0), fLp: 1.0, fRp: 1.0,
  hik: 1, elOut: 0.8, hLx: -0.29, hLy: 0.05, hLz: -0.46, hRx: 0.29, hRy: 0.05, hRz: -0.46,
});
const PUSH_DOWN = P({ ...PUSH_UP, crouch: 0.745, pz: -0.03, body: -1.5, fLp: 1.25, fRp: 1.25 });

/** wiederholte Hüpfer: Anzahl je Wiederholung, Fluganteil [Beginn, Ende] und größte Höhe */
const HOPS: Record<string, { n: number; from: number; to: number; max: number }> = {
  bounce: { n: 1, from: 0.2, to: 0.8, max: 0.2 },
  scissor: { n: 2, from: 0.22, to: 0.78, max: 0.16 },
  tuckjump: { n: 1, from: 0.24, to: 0.8, max: 0.42 },
  burpee: { n: 1, from: 0.76, to: 0.93, max: 0.3 },
};
/** Lage im Hüpfer: `k` = wievielter der Wiederholung, `s` = Flugfortschritt (0…1), `air` = Fluganteil der Wiederholung */
export function hopAt(name: string, phase: number): { k: number; s: number; air: number; max: number } | undefined {
  const h = HOPS[name];
  if (!h) return undefined;
  const k = Math.min(h.n - 1, Math.floor(phase * h.n));
  return { k, s: (phase * h.n - k - h.from) / (h.to - h.from), air: (h.to - h.from) / h.n, max: h.max };
}

/** Bergsteiger: linkes/rechtes Knie unter die Brust */
const climb = (l: number, r: number): Partial<Pose> => ({
  fLz: 0.99 - 0.62 * l, fRz: 0.99 - 0.62 * r, fLy: 0.05 * Math.sin(Math.PI * l), fRy: 0.05 * Math.sin(Math.PI * r), crouch: 0.49, fLp: 1.0, fRp: 1.0,
});

/** ausgewählte Übungshaltungen; `phase` 0…1 je Wiederholung */
export function exercisePose(name: string, phase: number): Pose {
  const b = bump(phase);
  switch (name) {
    case 'stand':
      return ZERO;
    case 'ready':
      return READY;
    case 'squat': {
      const o = { ...feet(0.23, 0, 0, 0.35) };
      return lerpPose(P({ ...o }), P({ ...o, crouch: 0.47, pz: 0.24, lean: 0.8, head: 0.55, look: 0.3, shL: 1.75, shR: 1.75, abL: 0, abR: 0, elL: 0.08, elR: 0.08 }), b);
    }
    case 'lunge': {
      const [x, h, w] = stepOut(phase);
      return P({
        crouch: 0.02 + 0.4 * w, pz: -0.36 * x, lean: 0.06 + 0.06 * w, look: 0.3, fLx: -0.12, fLz: -0.78 * x, fLy: h, fRx: 0.12, fRp: 0.95 * x, fRw: 0.05, fLw: 0,
        ...hands(0.25, 0.08, -0.05, [0.9, 0, 0.6], 0, 0.5),
      });
    }
    case 'sidelunge': {
      const [x, h, w] = stepOut(phase);
      return P({
        crouch: 0.02 + 0.36 * w, px: -0.5 * x, pz: 0.14 * w, lean: 0.05 + 0.6 * w, head: 0.4 * w, look: 0.3, fLx: -0.13 - 0.72 * x, fLy: h, fLw: 0.3, fRw: 0.15,
        ...hands(0.12, 0.4 - 0.05 * w, -0.3 - 0.1 * w, GRAB),
      });
    }
    case 'jumpjack': {
      const c = Math.abs(Math.cos(phase * TAU)); // 1 am Boden, 0 in der Luft
      return P({
        crouch: 0.01 + 0.045 * c * c, abL: 0.2 + 2.65 * b, abR: 0.2 + 2.65 * b, shL: 0.05, shR: 0.05, elL: 0.12, elR: 0.12, look: 0.2,
        fLx: -0.09 - 0.3 * b, fRx: 0.09 + 0.3 * b, fLp: 0.35 + 0.4 * (1 - c), fRp: 0.35 + 0.4 * (1 - c),
      });
    }
    case 'highknees': {
      const w = Math.sin(phase * TAU);
      const l = Math.max(0, w);
      const r = Math.max(0, -w);
      return P({
        crouch: 0, lift: 0.05 * Math.abs(w), lean: 0.05, twist: -0.18 * w, look: 0.2, fLy: 0.5 * l, fLz: -0.24 * l, fRy: 0.5 * r, fRz: -0.24 * r, fLp: 0.45, fRp: 0.45,
        shL: 0.25 - 0.95 * w, shR: 0.25 + 0.95 * w, elL: 1.6, elR: 1.6, abL: 0.1, abR: 0.1,
      });
    }
    case 'armcircle': {
      const a = phase * TAU;
      return P({ shL: 0.06 + a, shR: 0.06 + a, abL: 0.28, abR: 0.28, elL: 0.05, elR: 0.05, look: 0.2 });
    }
    case 'stretchup':
      return lerpPose(ZERO, P({ crouch: 0, lift: 0.07, ...hands(0.12, 1.09, -0.02, [1, 0, -0.4], 0.1, HALF), head: 0.35, look: 0.2, fLp: 0.4, fRp: 0.4 }), smooth01(Math.min(phase, 1 - phase) / 0.2));
    case 'sidestretch': {
      const u = smooth01(Math.min(phase, 1 - phase) / 0.2);
      return lerpPose(P({ ...feet(0.22) }), P({ ...feet(0.22), px: 0.08, side: -0.5, twist: 0, look: 0, heady: 0, shL: 3.0, abL: 0.0, elL: 0.35, roL: HALF, ...handOne('R', 0.26, 0.04, -0.02, [1, 0.2, 0.3], 0, 0.6) }), u);
    }
    case 'quadstretch': {
      const u = smooth01(Math.min(phase, 1 - phase) / 0.2);
      return lerpPose(ZERO, P({ crouch: 0.01, px: -0.09, lean: 0.1, look: 0.2, fLx: -0.06, fRx: 0.12, fRy: 0.52, fRz: 0.4, fRp: 1.55, fRw: 0, ...handOne('R', 0.2, -0.02, 0.27, [0.6, 0.2, 1], 0, 0.6), shL: 0.5, abL: 1.0, elL: 0.3 }), u);
    }
    case 'hamstring': {
      const u = smooth01(Math.min(phase, 1 - phase) / 0.2);
      return lerpPose(ZERO, P({ crouch: 0.15, pz: 0.22, lean: 1.05 + 0.1 * b, head: 0.3, look: 0, fLx: -0.12, fLz: -0.42, fLp: -0.5, fRz: 0.08, ...handOne('L', 0.12, 0.03, -0.42, [0.8, -0.2, 0.6], 0, 0.8), ...handOne('R', 0.2, 0.0, -0.22, [0.9, 0.1, 0.6], 0, 0.6) }), u);
    }
    case 'calfraise':
      return P({ crouch: 0, lift: 0.095 * b, look: 0.2, shL: 0.12, shR: 0.12, fLp: 0.75 * b, fRp: 0.75 * b });
    case 'plank':
      return P({ ...PLANK, crouch: PLANK.crouch + 0.008 * Math.sin(phase * TAU * 6) });
    case 'pushup':
      return lerpPose(PUSH_UP, PUSH_DOWN, b);
    case 'sit':
      return SIT;
    case 'lie':
      return LIE;
    case 'jump': {
      const { off, land } = JUMP_PHASES;
      return keys(
        [
          [0, P({ crouch: 0.03, ...feet(0.18) })],
          [off * 0.62, P({ crouch: 0.32, pz: 0.17, lean: 0.62, head: 0.4, ...feet(0.18), shL: -0.9, shR: -0.9, elL: 0.15, elR: 0.15, look: 0.2 })],
          [off, P({ crouch: -0.01, lift: 0.08, lean: 0, ...feet(0.16), shL: 2.5, shR: 2.5, abL: 0.2, abR: 0.2, elL: 0.3, elR: 0.3, fLp: 1.05, fRp: 1.05, look: 0.2 })],
          [(off + land) / 2, P({ crouch: 0, lean: 0.03, ...HANG([-0.12, -0.09, 0.03, 0.85], [0.12, -0.09, 0.03, 0.85]), shL: 2.75, shR: 2.75, abL: 0.2, abR: 0.2, elL: 0.2, elR: 0.2, look: 0.2 })],
          [land, P({ crouch: 0.06, lean: 0.2, ...feet(0.18), fLp: 0.55, fRp: 0.55, shL: 1.1, shR: 1.1, abL: 0.3, abR: 0.3, elL: 0.5, elR: 0.5, look: 0.2 })],
          [land + 0.12, P({ crouch: 0.3, pz: 0.15, lean: 0.55, head: 0.4, ...feet(0.18), shL: 0.4, shR: 0.4, abL: 0.35, abR: 0.35, elL: 0.8, elR: 0.8, look: 0.2 })],
          [1, P({ crouch: 0.03, ...feet(0.18) })],
        ],
        phase,
      );
    }
    case 'bounce': {
      // locker auf den Fußballen, Arme federn mit
      const { s } = hopAt(name, phase)!;
      const up = s > 0 && s < 1 ? Math.sin(Math.PI * s) : 0;
      const c = up ? 0 : 0.5 + 0.5 * Math.cos(phase * TAU);
      return P({
        crouch: 0.05 + 0.08 * c - 0.05 * up, pz: 0.03 * c, lean: 0.12 + 0.08 * c, head: 0.1, look: 0.2, ...feet(0.13), fLy: -0.05 * up, fRy: -0.05 * up, fLp: 0.3 + 0.45 * up, fRp: 0.3 + 0.45 * up,
        shL: 0.25 + 0.3 * up, shR: 0.25 + 0.3 * up, elL: 1.45, elR: 1.45, abL: 0.22, abR: 0.22,
      });
    }
    case 'scissor': {
      const { s } = hopAt(name, phase)!;
      const w = Math.cos(phase * TAU + 0.35); // 1: linker Fuß vorn
      const f = Math.sign(w) * Math.min(1, Math.abs(w) * 1.6);
      const up = s > 0 && s < 1 ? Math.sin(Math.PI * s) : 0;
      return P({
        crouch: 0.1 - 0.05 * up, lean: 0.12, head: 0.1, look: 0.2, ...feet(0.11, -0.24 * f, 0.24 * f), fLp: 0.35 + 0.3 * up, fRp: 0.35 + 0.3 * up,
        shL: 0.2 - 0.85 * f, shR: 0.2 + 0.85 * f, elL: 1.4, elR: 1.4, abL: 0.14, abR: 0.14, twist: -0.12 * f,
      });
    }
    case 'tuckjump': {
      const { s } = hopAt(name, phase)!;
      const up = s > 0 && s < 1 ? Math.sin(Math.PI * s) ** 0.8 : 0;
      const c = up ? 0 : 0.5 + 0.5 * Math.cos(phase * TAU);
      return P({
        crouch: 0.03 + 0.24 * c, pz: 0.12 * c, lean: 0.12 + 0.36 * c + 0.12 * up, head: 0.25, look: 0.2, ...feet(0.16), fLy: 0.38 * up, fRy: 0.38 * up, fLz: -0.2 * up, fRz: -0.2 * up, fLp: 0.3 + 0.3 * up, fRp: 0.3 + 0.3 * up,
        shL: 0.1 + 1.2 * up - 0.5 * c, shR: 0.1 + 1.2 * up - 0.5 * c, elL: 0.9, elR: 0.9, abL: 0.25, abR: 0.25,
      });
    }
    case 'burpee': {
      const stand = P({ crouch: 0.03, ...feet(0.18), look: 0.2 });
      const down = P({ crouch: 0.52, pz: 0.12, lean: 1.15, head: 0.4, look: 0, ...feet(0.2, 0.12, 0.12), fLp: 0.6, fRp: 0.6, hik: 1, elOut: 0.5, hLx: -0.26, hLy: 0.05, hLz: -0.46, hRx: 0.26, hRy: 0.05, hRz: -0.46 });
      const hop = (o: Partial<Pose>) => P({ ...down, crouch: 0.42, lean: 0.9, body: -0.45, fLz: 0.5, fRz: 0.5, fLy: 0.12, fRy: 0.12, fLp: 0.8, fRp: 0.8, ...o });
      return keys(
        [
          [0, stand],
          [0.16, down],
          [0.23, hop({})],
          [0.31, PUSH_UP],
          [0.42, PUSH_UP],
          [0.49, hop({})],
          [0.57, down],
          [0.69, P({ crouch: 0.3, pz: 0.15, lean: 0.6, head: 0.4, look: 0.2, ...feet(0.18), shL: -0.6, shR: -0.6, elL: 0.2, elR: 0.2 })],
          [0.76, P({ crouch: -0.01, lift: 0.08, ...feet(0.16), shL: 2.5, shR: 2.5, abL: 0.2, abR: 0.2, fLp: 1.05, fRp: 1.05, look: 0.2 })],
          [0.845, P({ crouch: 0, ...HANG([-0.12, -0.09, 0.03, 0.85], [0.12, -0.09, 0.03, 0.85]), shL: 2.8, shR: 2.8, abL: 0.2, abR: 0.2, look: 0.2 })],
          [0.93, P({ crouch: 0.06, lean: 0.15, ...feet(0.18), fLp: 0.5, fRp: 0.5, shL: 1, shR: 1, elL: 0.5, elR: 0.5, look: 0.2 })],
          [1, stand],
        ],
        phase,
      );
    }
    case 'climber': {
      const w = Math.sin(phase * TAU);
      return P({ ...PUSH_UP, ...climb(smooth01(Math.max(0, w)), smooth01(Math.max(0, -w))) });
    }
    case 'kneel':
      return KNEEL;
    case 'celebrate': {
      const h = Math.abs(Math.sin(phase * Math.PI * 4));
      return P({ crouch: 0.04 * (1 - h), lift: 0.05 * h, ...feet(0.2), shL: 2.75, shR: 2.75, abL: 0.42, abR: 0.42, elL: 0.35 - 0.2 * h, elR: 0.35 - 0.2 * h, head: 0.3, look: 0.1, fLp: 0.5 * h, fRp: 0.5 * h });
    }
    case 'point':
      return P({ ...feet(0.17, -0.05, 0.05), twist: -0.15, shR: 1.5, elR: 0.05, abR: 0.05, prR: HALF, ...handOne('L', 0.27, 0.05, -0.02, [1, 0.2, 0.4], 0, 0.6), look: 0.3 });
    default:
      return ZERO;
  }
}

/** Oberkörper und Hüfte beim Laufen; `w` = 1, wenn der linke Fuß vorn aufsetzt, −1 beim rechten */
export function locomotionPose(style: string | undefined, speed: number, step: number, w: number): Pose {
  const s = clamp(speed / 5, 0, 1);
  const inFlight = 0.5 + 0.5 * Math.cos(step * TAU); // 1 beim Aufsetzen, 0 in der Stützphase
  switch (style) {
    case 'shuffle':
      return P({ ...READY, crouch: 0.2 - 0.035 * (0.5 - 0.5 * Math.cos(step * TAU)), pz: 0.1, lean: 0.45 });
    case 'back':
      return P({ ...READY, crouch: 0.12, pz: 0.02, lean: 0.24, pyaw: -0.08 * w, shL: 0.55 - 0.3 * w, shR: 0.55 + 0.3 * w, abL: 0.25, abR: 0.25, elL: 1.2, elR: 1.2, roL: 0, roR: 0 });
    case 'walk':
      return P({ crouch: 0.03 - 0.02 * (1 - inFlight), lean: 0.05, pyaw: 0.1 * w, twist: -0.2 * w, shL: 0.05 - 0.42 * w, shR: 0.05 + 0.42 * w, elL: 0.35 - 0.12 * w, elR: 0.35 + 0.12 * w, abL: 0.12, abR: 0.12, look: 0.7 });
    case 'skip':
      return P({ crouch: 0.05, lift: 0.1 * inFlight, lean: 0.06, pyaw: 0.12 * w, twist: -0.3 * w, shL: 0.35 - 1.15 * w, shR: 0.35 + 1.15 * w, elL: 1.5, elR: 1.5, abL: 0.12, abR: 0.12, look: 0.6 });
    default: {
      const amp = 0.55 + 0.55 * s;
      return P({
        crouch: 0.1 + 0.02 * s, lift: 0.07 * inFlight, pz: 0, lean: 0.14 + 0.24 * s, head: 0.15, pyaw: 0.16 * w, twist: -0.34 * w,
        shL: 0.2 - amp * w, shR: 0.2 + amp * w, elL: 1.55 - 0.2 * w, elR: 1.55 + 0.2 * w, abL: 0.14, abR: 0.14, roL: 0.35, roR: 0.35, look: 0.8,
      });
    }
  }
}

const ARM_KEYS = ['shL', 'shR', 'abL', 'abR', 'roL', 'roR', 'elL', 'elR', 'wrL', 'wrR', 'prL', 'prR'] as const;

/** Haltung zu einem Akteurszustand (vollständig aus der Zeit bestimmt, ohne Vorgeschichte) */
export function poseFor(a: ActorState): Pose {
  const m = a.motion;
  let pose: Pose;
  if (m === 'move') {
    const g = a.gait;
    const rest = a.moveStyle === 'shuffle' || a.moveStyle === 'back' || a.moveStyle === 'crossover' || a.moveStyle === 'approach' ? READY : ZERO;
    const run = locomotionPose(a.moveStyle, a.speed, g?.step ?? 0, g?.w ?? 0);
    const k = smooth01(a.speed / 1.1);
    pose = k >= 1 ? run : lerpPose(rest, run, k);
  } else if (m === 'ready' || m === 'stand') {
    pose = { ...(m === 'ready' ? READY : ZERO) };
    // kleine Eigenbewegung: Atmen bzw. Federn in der Bereitschaft
    const o = (a.t ?? 0) * (m === 'ready' ? 7.5 : 2) + (a.x + a.y) * 3;
    pose.crouch += (m === 'ready' ? 0.014 : 0.004) * Math.sin(o);
    pose.px += (m === 'ready' ? 0.02 : 0.008) * Math.sin(o * 0.37);
  } else if ((TOUCH_ACTS as readonly string[]).includes(m)) pose = touchPoseAt(m as TouchAct, a.tau ?? 0, a.air);
  else pose = exercisePose(m, a.phase);
  // Ball wird getragen: Arme halten den Ball vor dem Körper
  if (a.carry && m === 'move') {
    pose = { ...pose, twist: pose.twist * 0.3 };
    for (const k of ARM_KEYS) pose[k] = CATCH[k];
  }
  return pose;
}
