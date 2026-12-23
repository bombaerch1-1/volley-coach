import type { Gender, MoveStyle, TouchAct } from '../domain/schema';

export const COURT = { width: 9, length: 18, attackLine: 3, halfWidth: 4.5, halfLength: 9 } as const;
export const GRAVITY = 9.81;
export const BALL_RADIUS = 0.105;
export const DEFAULT_NET_HEIGHT = 2.35; // Mixedrunde Mittelfranken (Mixed-Ordnung 5.9)
export const NET_HEIGHTS = { mixed: 2.35, damen: 2.24, herren: 2.43 } as const;
/** typische Hallendecke im Amateurbereich – Bälle darüber erzeugen eine Warnung */
export const CEILING = 7;
/** Kasten (Trainer schlägt von erhöhter Position): Breite, Tiefe, Höhe */
export const BOX_HEIGHT = 0.8;
export const BOX_SIZE = [1, 0.6] as const;
/** Turnmatte und Langbank */
export const MAT_HEIGHT = 0.06;
/** Weichbodenmatte: Höhe unbelastet und Einsinktiefe unter einer stehenden Person */
export const SOFTMAT_HEIGHT = 0.3;
export const SOFTMAT_SINK = 0.06;
export const BENCH_HEIGHT = 0.3;
export const BENCH_SIZE = [3, 0.28] as const;

/** Laufgeschwindigkeiten in m/s je Stil */
export const MOVE_SPEED: Record<MoveStyle, number> = {
  walk: 1.4,
  jog: 2.6,
  run: 3.6,
  sprint: 5.5,
  shuffle: 2.3,
  back: 2.0,
  skip: 2.2,
  approach: 3.2,
  crossover: 3.3,
};

export const FEMALE_SCALE = 0.92;
export const NEUTRAL_SCALE = 0.96;

export function genderScale(g: Gender): number {
  return g === 'f' ? FEMALE_SCALE : g === 'x' ? NEUTRAL_SCALE : 1;
}

/** Zeitfenster der Körperbewegung um den Kontaktzeitpunkt [vorher, nachher] in s */
export const TOUCH_WINDOW: Record<TouchAct, [number, number]> = {
  serve: [1.45, 0.6],
  jumpserve: [1.75, 0.8],
  underserve: [0.9, 0.5],
  pass: [0.55, 0.45],
  overhead: [0.5, 0.45],
  set: [0.5, 0.45],
  jumpset: [0.65, 0.65],
  attack: [0.75, 0.75],
  standattack: [1.05, 0.5],
  tip: [0.75, 0.75],
  block: [0.7, 0.75],
  dig: [0.45, 0.5],
  toss: [0.5, 0.35],
  throw: [0.55, 0.4],
  hit: [1.05, 0.5],
  catch: [0.35, 0.35],
};

/** Aktionen mit Absprung (Sprunghöhe in m für Männer) */
export const JUMP_HEIGHT: Partial<Record<TouchAct, number>> = {
  jumpserve: 0.45,
  attack: 0.5,
  block: 0.4,
  jumpset: 0.3,
  tip: 0.45,
};
/** halbe Flugzeit eines Sprungs der Höhe h (freier Fall) */
export const halfAirtime = (h: number) => (h > 0 ? Math.sqrt((2 * h) / GRAVITY) : 0);

/** Standard-Flugdauer zum Landepunkt, wenn nicht angegeben */
export const DEFAULT_FLIGHT: Record<TouchAct, number> = {
  serve: 1.4,
  jumpserve: 0.95,
  underserve: 1.7,
  pass: 1.6,
  overhead: 1.4,
  set: 1.4,
  jumpset: 1.1,
  attack: 0.6,
  standattack: 0.9,
  tip: 1.0,
  block: 0.55,
  dig: 1.4,
  toss: 1.0,
  throw: 1.1,
  hit: 0.7,
  catch: 1.0,
};

/**
 * Selbst-Anwurf vor einem Schlag aus der Hand (Aufschlag, Trainerschlag …):
 * Dauer vom Loslassen bis zum Kontakt in s. Gilt, wenn der Ball vorher gehalten wird.
 */
export const SELF_TOSS: Partial<Record<TouchAct, number>> = { serve: 0.7, jumpserve: 1.25, underserve: 0.5, hit: 0.6, standattack: 0.6, attack: 0.9, tip: 0.9 };

/** Mindesthöhe des Balls (über Netzkante) bei Kontakten am Netz; fehlende Höhe wird über den Absprung ausgeglichen */
export const NET_CLEARANCE: Partial<Record<TouchAct, number>> = { attack: 0.2, tip: 0.2, block: 0.2 };
export const MAX_JUMP = 0.85;

export const FACE_TARGET_ACTS: ReadonlySet<TouchAct> = new Set<TouchAct>([
  'set',
  'jumpset',
  'attack',
  'standattack',
  'tip',
  'serve',
  'jumpserve',
  'underserve',
  'toss',
  'throw',
  'hit',
]);
