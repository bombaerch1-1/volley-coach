import { describe, expect, it } from 'vitest';
import type { Exercise, PlanItem } from '../../domain/schema';
import { itemTimer } from './itemTimer';

const ex = {
  interval: { work: 30, rest: 15, rounds: 9 },
  variants: [{ level: 'leicht', interval: { work: 20, rest: 15, rounds: 6 } }, { level: 'mittel' }],
} as unknown as Exercise;
const item = (durationMin: number, variant: string) => ({ durationMin, variant }) as unknown as PlanItem;

describe('Timer aus dem Planabschnitt', () => {
  it('nimmt das Intervall der Variante vor dem der Übung', () => {
    expect(itemTimer(item(8, 'leicht'), ex)).toMatchObject({ mode: 'interval', work: 20, rounds: 6 });
    expect(itemTimer(item(8, 'mittel'), ex)).toMatchObject({ mode: 'interval', work: 30, rounds: 9 });
  });
  it('kürzt die Runden, wenn der Abschnitt kürzer ist', () => {
    const c = itemTimer(item(3, 'mittel'), ex);
    expect(c).toMatchObject({ mode: 'interval', rounds: 4 });
    expect(c.rounds * c.work + (c.rounds - 1) * c.rest).toBeLessThanOrEqual(185);
  });
  it('fällt auf den Countdown zurück, wenn keine zwei Runden passen', () => {
    expect(itemTimer(item(1, 'mittel'), ex).mode).toBe('countdown');
    expect(itemTimer(item(5, 'x'), undefined)).toMatchObject({ mode: 'countdown', duration: 300 });
  });
});
