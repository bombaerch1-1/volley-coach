/**
 * Zeitlogik für Countdown, Intervalltimer und Stoppuhr (rein, testbar).
 * Die Anzeige ruft `snapshot(elapsed)` auf; Ansagen ergeben sich aus `events(prev, next)`.
 */
export type TimerMode = 'countdown' | 'interval' | 'stopwatch';

export interface TimerConfig {
  mode: TimerMode;
  /** Countdown-Dauer in s */
  duration: number;
  work: number;
  rest: number;
  rounds: number;
}

export interface TimerSnap {
  phase: 'work' | 'rest' | 'done' | 'running';
  round: number;
  /** verbleibende Sekunden in der aktuellen Phase (Stoppuhr: vergangene) */
  remaining: number;
  /** Fortschritt der aktuellen Phase 0..1 */
  progress: number;
  total: number;
}

export function snapshot(c: TimerConfig, elapsed: number): TimerSnap {
  if (c.mode === 'stopwatch') return { phase: 'running', round: 1, remaining: elapsed, progress: 0, total: elapsed };
  if (c.mode === 'countdown') {
    const rem = Math.max(0, c.duration - elapsed);
    return { phase: rem <= 0 ? 'done' : 'work', round: 1, remaining: rem, progress: Math.min(1, elapsed / c.duration), total: c.duration };
  }
  const cycle = c.work + c.rest;
  const total = c.rounds * c.work + (c.rounds - 1) * c.rest;
  if (elapsed >= total) return { phase: 'done', round: c.rounds, remaining: 0, progress: 1, total };
  const round = Math.floor(elapsed / cycle) + 1;
  const inCycle = elapsed - (round - 1) * cycle;
  if (inCycle < c.work) return { phase: 'work', round, remaining: c.work - inCycle, progress: inCycle / c.work, total };
  return { phase: 'rest', round, remaining: cycle - inCycle, progress: (inCycle - c.work) / Math.max(1, c.rest), total };
}

export type TimerEvent =
  | { kind: 'say'; text: string }
  | { kind: 'beep'; beep: 'tick' | 'go' | 'end' | 'switch' | 'warn' };

/** Ansagen beim Übergang zwischen zwei Zeitpunkten */
export function events(c: TimerConfig, prevElapsed: number, elapsed: number): TimerEvent[] {
  if (c.mode === 'stopwatch') return [];
  const a = snapshot(c, prevElapsed);
  const b = snapshot(c, elapsed);
  const out: TimerEvent[] = [];
  if (b.phase === 'done' && a.phase !== 'done') {
    out.push({ kind: 'beep', beep: 'end' }, { kind: 'say', text: c.mode === 'interval' ? 'Geschafft' : 'Zeit ist um' });
    return out;
  }
  if (a.phase !== b.phase || a.round !== b.round) {
    if (b.phase === 'rest') out.push({ kind: 'beep', beep: 'switch' }, { kind: 'say', text: 'Pause' });
    if (b.phase === 'work') out.push({ kind: 'beep', beep: 'go' }, { kind: 'say', text: c.mode === 'interval' ? `Runde ${b.round} – los` : 'Los' });
    return out;
  }
  const crossed = (s: number) => a.remaining > s && b.remaining <= s;
  const phaseLen = b.phase === 'rest' ? c.rest : c.mode === 'interval' ? c.work : c.duration;
  if (phaseLen >= 90 && crossed(60)) out.push({ kind: 'say', text: 'Noch eine Minute' });
  if (phaseLen >= 50 && crossed(30)) out.push({ kind: 'beep', beep: 'warn' }, { kind: 'say', text: 'Noch 30 Sekunden' });
  if (phaseLen >= 20 && crossed(10)) out.push({ kind: 'say', text: 'Noch 10 Sekunden' });
  for (const s of [3, 2, 1]) if (crossed(s)) out.push({ kind: 'beep', beep: 'tick' });
  return out;
}

export function fmt(sec: number): string {
  const s = Math.max(0, Math.ceil(sec - 1e-6));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtStopwatch(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')},${t}`;
}
