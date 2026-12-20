import { describe, expect, it } from 'vitest';
import { events, fmt, snapshot, type TimerConfig } from './timer';

const iv: TimerConfig = { mode: 'interval', duration: 0, work: 40, rest: 20, rounds: 3 };

describe('Timer', () => {
  it('berechnet Intervallphasen', () => {
    expect(snapshot(iv, 10)).toMatchObject({ phase: 'work', round: 1, remaining: 30 });
    expect(snapshot(iv, 45)).toMatchObject({ phase: 'rest', round: 1, remaining: 15 });
    expect(snapshot(iv, 61)).toMatchObject({ phase: 'work', round: 2 });
    expect(snapshot(iv, 160).phase).toBe('done');
  });
  it('sagt Wechsel, Restzeit und Ende an', () => {
    expect(events(iv, 39.9, 40.1).some((e) => e.kind === 'say' && e.text === 'Pause')).toBe(true);
    expect(events(iv, 59.9, 60.1).some((e) => e.kind === 'say' && e.text.startsWith('Runde 2'))).toBe(true);
    expect(events(iv, 159.9, 160.1).some((e) => e.kind === 'beep' && e.beep === 'end')).toBe(true);
    const cd: TimerConfig = { mode: 'countdown', duration: 300, work: 0, rest: 0, rounds: 1 };
    expect(events(cd, 269.9, 270.1)).toContainEqual({ kind: 'say', text: 'Noch 30 Sekunden' });
    expect(events(cd, 296.9, 297.1)).toContainEqual({ kind: 'beep', beep: 'tick' });
  });
  it('formatiert Zeiten', () => {
    expect(fmt(65)).toBe('1:05');
    expect(fmt(0.2)).toBe('0:01');
  });
});
