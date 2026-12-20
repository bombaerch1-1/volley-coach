import { normalize100, setFocusShare } from './focus';

const KEYS = ['a', 'b', 'c', 'd'];
const sum = (o: Record<string, number>) => Object.values(o).reduce((x, y) => x + y, 0);

describe('Schwerpunkt-Regler', () => {
  it('hält die Summe bei 100 und skaliert proportional', () => {
    const r = setFocusShare({ a: 25, b: 25, c: 50, d: 0 }, 'a', 50, KEYS);
    expect(sum(r)).toBe(100);
    expect(r.a).toBe(50);
    expect(r.c).toBeGreaterThan(r.b);
    expect(r.d).toBe(0);
  });
  it('verteilt gleichmäßig, wenn alle anderen 0 sind', () => {
    const r = setFocusShare({ a: 100, b: 0, c: 0, d: 0 }, 'a', 40, KEYS);
    expect(sum(r)).toBe(100);
    expect(r.b).toBe(20);
  });
  it('normalisiert beliebige Werte', () => {
    const r = normalize100({ a: 1, b: 1, c: 1, d: 0 }, KEYS);
    expect(sum(r)).toBe(100);
    expect(Math.max(r.a, r.b, r.c) - Math.min(r.a, r.b, r.c)).toBeLessThanOrEqual(1);
  });
});
