import { describe, expect, it } from 'vitest';
import { alternatives, blankInput, fits, generatePlan, loadCurve, loadSummary, neglectedFoci, newPlan, stretchTo, totalMinutes } from './generator';
import { makeExercise, makeLibrary } from '../test/fixtures';

const lib = makeLibrary();
const byId = new Map(lib.map((e) => [e.id, e]));

describe('Trainingsgenerator', () => {
  it('füllt die Trainingsdauer exakt', () => {
    for (const d of [60, 90, 105, 120]) {
      const items = generatePlan({ ...blankInput(), durationMin: d }, lib, { seed: d });
      expect(totalMinutes(items)).toBeCloseTo(d, 5);
    }
  });

  it('hält die Reihenfolge Aufwärmen → Technik → Spielform → Abschluss → Cool-down ein', () => {
    const items = generatePlan(blankInput(), lib, { seed: 3 });
    const blocks = items.map((i) => i.block).filter((b) => b !== 'zwischen');
    expect(blocks[0]).toBe('aufwaermen');
    expect(blocks[blocks.length - 1]).toBe('cooldown');
    expect(blocks[blocks.length - 2]).toBe('abschluss');
    expect(blocks.indexOf('technik')).toBeLessThan(blocks.indexOf('spielform'));
  });

  it('unterstützt Play – Practice – Play', () => {
    const items = generatePlan({ ...blankInput(), playPracticePlay: true }, lib, { seed: 4 });
    const blocks = items.map((i) => i.block).filter((b) => b !== 'zwischen' && b !== 'aufwaermen');
    expect(blocks[0]).toBe('spielform');
    expect(blocks.lastIndexOf('technik')).toBeLessThan(blocks.lastIndexOf('spielform'));
  });

  it('fügt nach langen statischen Phasen eine begründete Zwischenübung ein', () => {
    const items = generatePlan({ ...blankInput(), durationMin: 120, focus: { annahme: 50, aufschlag: 50 } }, lib, { seed: 5 });
    const z = items.find((i) => i.block === 'zwischen');
    expect(z).toBeDefined();
    expect(z!.reason).toMatch(/Nach \d+ min geringer Intensität/);
  });

  it('bevorzugt die gewählten Schwerpunkte', () => {
    const items = generatePlan({ ...blankInput(), focus: { block: 100 } }, lib, { seed: 6 });
    const tech = items.filter((i) => i.block === 'technik').map((i) => byId.get(i.exerciseId)!);
    expect(tech.every((e) => e.focus.some((f) => f.focus === 'block'))).toBe(true);
  });

  it('beachtet Niveau, Material und Spielerzahl', () => {
    const ex = makeExercise('technik', 'block', { levels: ['ambitioniert'], material: ['kasten'] });
    expect(fits(ex, { ...blankInput('ambitioniert'), material: ['kasten'] })).toBe(true);
    expect(fits(ex, blankInput('freizeit'))).toBe(false);
    expect(fits(ex, { ...blankInput('ambitioniert'), material: [] })).toBe(false);
    expect(fits(makeExercise('technik', 'block', { players: { min: 8, max: 12 } }), { ...blankInput(), women: 2, men: 2 })).toBe(false);
  });

  it('schlägt Alternativen derselben Kategorie vor', () => {
    const items = generatePlan(blankInput(), lib, { seed: 7 });
    const tech = items.find((i) => i.block === 'technik')!;
    const alts = alternatives(tech, blankInput(), lib);
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.every((a) => a.category === byId.get(tech.exerciseId)!.category)).toBe(true);
  });

  it('berechnet Belastungskurve und Kennzahlen', () => {
    const items = generatePlan(blankInput(), lib, { seed: 8 });
    const pts = loadCurve(items, byId);
    expect(pts[pts.length - 1].t1).toBeCloseTo(90);
    const s = loadSummary(pts);
    expect(s.avg).toBeGreaterThan(1);
    expect(s.peak).toBeGreaterThanOrEqual(s.avg);
  });

  it('erkennt Schwerpunkte, die zuletzt zu kurz kamen', () => {
    const plans = [1, 2, 3].map((s) => newPlan(blankInput(), generatePlan({ ...blankInput(), focus: { annahme: 100 } }, lib, { seed: s })));
    const neg = neglectedFoci(plans, byId);
    expect(neg).not.toContain('annahme');
    expect(neg.length).toBeGreaterThan(0);
  });
});

describe('Zeiten anpassen', () => {
  it('trifft die Trainingsdauer auch mit Viertelminuten in Zwischenübungen genau', () => {
    const items = generatePlan({ ...blankInput(), durationMin: 90 }, lib, { seed: 4 }).map((i) => (i.block === 'zwischen' ? { ...i, durationMin: 0.75 } : i));
    const odd = [...items.slice(0, 1), { ...items[1], uid: 'z', block: 'zwischen' as const, durationMin: 0.75 }, ...items.slice(1)];
    expect(totalMinutes(stretchTo(odd, 90))).toBe(90);
  });
});
