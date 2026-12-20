import { describe, expect, it } from 'vitest';
import { addBonus, addPoint, initialScore, MIXED_CONFIG, undo, washRally, type ScoreConfig } from './score';

const c: ScoreConfig = { ...MIXED_CONFIG, names: ['A', 'B'] };

describe('Punktezähler', () => {
  it('beendet Sätze mit 2 Punkten Vorsprung (Mixed: 25/25/15)', () => {
    let s = initialScore();
    for (let i = 0; i < 24; i++) s = addPoint(addPoint(s, c, 0), c, 1);
    s = addPoint(s, c, 0);
    expect(s.sets).toEqual([0, 0]);
    s = addPoint(s, c, 0);
    expect(s.sets).toEqual([1, 0]);
    for (let i = 0; i < 25; i++) s = addPoint(s, c, 1);
    expect(s.sets).toEqual([1, 1]);
    for (let i = 0; i < 15; i++) s = addPoint(s, c, 0);
    expect(s.sets).toEqual([2, 1]);
    expect(s.done).toBe(true);
  });
  it('zählt Bonuspunkte und macht rückgängig', () => {
    const b = { ...c, bonusValue: 2 };
    let s = addBonus(initialScore(), b, 1);
    expect(s.points).toEqual([0, 2]);
    s = undo(s);
    expect(s.points).toEqual([0, 0]);
  });
  it('wertet Wash nur bei zwei gewonnenen Ballwechseln', () => {
    let r = washRally(initialScore(), c, 0);
    expect(r.result).toBe('first');
    r = washRally(r.state, c, 1);
    expect(r.result).toBe('wash');
    expect(r.state.points).toEqual([0, 0]);
    r = washRally(r.state, c, 1);
    r = washRally(r.state, c, 1);
    expect(r.result).toBe('point');
    expect(r.state.points).toEqual([0, 1]);
    expect(undo(r.state).washPending).toBe(1);
  });
});
