/**
 * Punktezähler-Logik: Rallye-Zählweise, Bonuspunkte, Wash-Zählweise, Punkt nur nach Aktion,
 * Satzende mit 2 Punkten Vorsprung, Rückgängig.
 */
export type ScoreMode = 'rally' | 'bonus' | 'wash' | 'action' | 'time';

export interface ScoreConfig {
  mode: ScoreMode;
  /** Zielpunkte je Satz (z. B. Mixedrunde: [25, 25, 15]); leer = ohne Satzende */
  targets: number[];
  setsToWin: number;
  winBy: number;
  bonusValue: number;
  names: [string, string];
}

export interface ScoreState {
  points: [number, number];
  sets: [number, number];
  setLog: [number, number][];
  /** Wash: Team, das den ersten Ballwechsel eines Paares gewonnen hat */
  washPending: 0 | 1 | null;
  done: boolean;
  history: Omit<ScoreState, 'history'>[];
}

export const MIXED_CONFIG: Omit<ScoreConfig, 'names'> = { mode: 'rally', targets: [25, 25, 15], setsToWin: 2, winBy: 2, bonusValue: 1 };

export function initialScore(): ScoreState {
  return { points: [0, 0], sets: [0, 0], setLog: [], washPending: null, done: false, history: [] };
}

function push(s: ScoreState): ScoreState {
  const { history, ...rest } = s;
  return { ...s, history: [...history.slice(-99), structuredClone(rest)] };
}

function checkSet(s: ScoreState, c: ScoreConfig): ScoreState {
  const setIdx = s.sets[0] + s.sets[1];
  const target = c.targets.length ? c.targets[Math.min(setIdx, c.targets.length - 1)] : 0;
  if (!target) return s;
  const [a, b] = s.points;
  const winner = a >= target && a - b >= c.winBy ? 0 : b >= target && b - a >= c.winBy ? 1 : null;
  if (winner === null) return s;
  const sets: [number, number] = [...s.sets] as [number, number];
  sets[winner]++;
  return { ...s, sets, setLog: [...s.setLog, s.points], points: [0, 0], washPending: null, done: sets[winner] >= c.setsToWin };
}

export function addPoint(s: ScoreState, c: ScoreConfig, team: 0 | 1, amount = 1): ScoreState {
  if (s.done) return s;
  const n = push(s);
  const points: [number, number] = [...n.points] as [number, number];
  points[team] += amount;
  return checkSet({ ...n, points }, c);
}

export function addBonus(s: ScoreState, c: ScoreConfig, team: 0 | 1): ScoreState {
  return addPoint(s, c, team, c.bonusValue);
}

/** Wash: Ein Punkt zählt nur, wenn dasselbe Team beide Ballwechsel eines Paares gewinnt. */
export function washRally(s: ScoreState, c: ScoreConfig, team: 0 | 1): { state: ScoreState; result: 'first' | 'point' | 'wash' } {
  if (s.done) return { state: s, result: 'wash' };
  if (s.washPending === null) return { state: { ...push(s), washPending: team }, result: 'first' };
  if (s.washPending === team) {
    const n = addPoint({ ...s, washPending: null }, c, team);
    return { state: { ...n, history: [...s.history, stripHistory(s)] }, result: 'point' };
  }
  return { state: { ...push(s), washPending: null }, result: 'wash' };
}

function stripHistory(s: ScoreState): Omit<ScoreState, 'history'> {
  const { history: _h, ...rest } = s;
  void _h;
  return structuredClone(rest);
}

export function undo(s: ScoreState): ScoreState {
  const prev = s.history[s.history.length - 1];
  if (!prev) return s;
  return { ...prev, history: s.history.slice(0, -1) };
}

export function resetSet(s: ScoreState): ScoreState {
  return { ...push(s), points: [0, 0], washPending: null };
}
