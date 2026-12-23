import { describe, expect, it } from 'vitest';
import { loadBuiltinExercises } from '../content/load';
import { captionAt, captionTrack, readTime } from './captions';
import { compileScene } from './timeline';

const exercises = await loadBuiltinExercises();

describe('Hinweisleiste', () => {
  it('zeigt immer genau einen Text, auch zwischen den Hinweisen', () => {
    const { captions } = captionTrack([{ t: 1, text: 'eins' }, { t: 1.2, text: 'zwei' }, { t: 8, text: 'zwei' }], 12);
    expect(captions.map((c) => c.text)).toEqual(['eins', 'zwei']);
    expect(captionAt(captions, 0)?.text).toBe('eins');
    expect(captionAt(captions, 11.9)?.text).toBe('zwei');
    expect(captions[0].to).toBeGreaterThanOrEqual(readTime('eins'));
  });

  it('hat für jeden Coaching-Punkt eine Kurzform, die in eine Zeile passt', () => {
    for (const e of exercises)
      for (const v of e.variants) {
        expect(v.captions, `${e.id}/${v.level}`).toHaveLength(v.coachingPoints.length);
        for (const c of [...v.captions!, v.animation.wrong?.label ?? '', ...(v.animation.wrong?.cues ?? []).map((q) => q.text ?? '')]) expect(c.length, `${e.id}: ${c}`).toBeLessThanOrEqual(40);
      }
  });

  it('lässt jeden Hinweis in allen Szenen lesbar lange stehen', () => {
    for (const e of exercises)
      for (const v of e.variants)
        for (const cues of [v.animation.cues, v.animation.wrong?.cues ?? []]) {
          const d = compileScene(v.animation).duration;
          const { captions, tail } = captionTrack(cues.map((c) => ({ t: c.t, text: c.cp !== undefined ? v.captions![c.cp] : c.text ?? '' })), d);
          captions.forEach((c, i) => {
            const shown = c.to - c.from + (i === captions.length - 1 ? tail : 0);
            expect(shown, `${e.id}/${v.level}: ${c.text}`).toBeGreaterThanOrEqual(readTime(c.text) * 0.8);
          });
        }
  });
});
