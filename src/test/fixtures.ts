import type { Exercise, ExerciseInput, Category, Focus } from '../domain/schema';
import { Exercise as ExerciseSchema } from '../domain/schema';

let n = 0;
const scene = (k: number) => ({
  actors: [
    { id: 'A', team: 'A' as const, pos: [0, 3 + k] as [number, number] },
    { id: 'B', team: 'A' as const, pos: [1, 5] as [number, number] },
  ],
  touches: [
    { t: 0.5, a: 'A', act: 'toss' as const },
    { t: 1.6 + k * 0.1, a: 'B', act: 'catch' as const },
  ],
});

export function makeExercise(category: Category, focus: Focus, over: Partial<ExerciseInput> = {}): Exercise {
  n++;
  const base: ExerciseInput = {
    id: `test-${category}-${focus}-${n}`,
    title: `Testübung ${category} ${focus} ${n}`,
    summary: 'Kurzbeschreibung der Testübung.',
    goal: 'Lernziel der Testübung.',
    rationale: 'Begründung, warum die Übung so aufgebaut ist.',
    category,
    focus: [{ focus, weight: 3 }],
    levels: ['einsteiger', 'freizeit', 'mixedliga', 'ambitioniert'],
    durationMin: category === 'zwischenuebung' ? 1 : 12,
    players: { min: 2, max: 16 },
    courts: category === 'zwischenuebung' || category === 'cooldown' ? 0 : 1,
    material: ['baelle'],
    intensity: category === 'technik' ? 4 : category === 'spielform' ? 7 : 5,
    character: category === 'technik' ? 'statisch' : 'dynamisch',
    contactsPerMin: 3,
    waitPct: category === 'technik' ? 45 : 15,
    errors: [{ error: 'Fehlerbeschreibung', correction: 'Korrekturhinweis' }],
    questions: ['Leitfrage an das Team?'],
    mixedHints: ['Hinweis für gemischte Gruppen.'],
    safety: ['Sicherheitshinweis zur Übung.'],
    interval: category === 'zwischenuebung' || category === 'athletik' ? { work: 40, rest: 20, rounds: 1 } : undefined,
    scoring: category === 'spielform' ? { mode: 'rally', target: 15 } : undefined,
    variants: (['leicht', 'mittel', 'schwer'] as const).map((level, k) => ({
      level,
      name: `Variante ${level}`,
      description: 'Ablauf der Variante mit ausreichender Beschreibung.',
      progression: 'So wird gesteigert.',
      regression: 'So wird vereinfacht.',
      coachingPoints: ['Coaching-Punkt eins'],
      animation: scene(k),
    })),
    ...over,
  };
  return ExerciseSchema.parse(base);
}

export function makeLibrary(): Exercise[] {
  const list: Exercise[] = [];
  const core: Focus[] = ['aufschlag', 'annahme', 'zuspiel', 'angriff', 'block', 'feldabwehr', 'stellungsspiel'];
  for (const f of core) {
    list.push(makeExercise('technik', f));
    list.push(makeExercise('technik', f));
    list.push(makeExercise('komplex', f, { intensity: 6, character: 'dynamisch', waitPct: 20 }));
    list.push(makeExercise('spielform', f, { players: { min: 4, max: 12 } }));
  }
  for (let i = 0; i < 4; i++) list.push(makeExercise('aufwaermen', 'athletik', { tags: [i % 2 ? 'RAMP-Activate' : 'RAMP-Raise'] }));
  for (let i = 0; i < 3; i++) list.push(makeExercise('zwischenuebung', 'athletik'));
  for (let i = 0; i < 2; i++) list.push(makeExercise('athletik', 'athletik'));
  for (let i = 0; i < 2; i++) list.push(makeExercise('cooldown', 'mobilitaet', { intensity: 2 }));
  return list;
}
