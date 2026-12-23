/**
 * Inhaltliche Prüfregeln über das Schema hinaus (Vollständigkeit, Konsistenz, Abdeckung).
 * Genutzt vom Build-Validator (scripts/validate-content.ts), von Tests und beim Datei-Import.
 */
import type { Exercise, RuleCard, TacticScenario, TrainingPlan, Focus, Level, Category } from './schema';
import { DIFFICULTIES, FOCI, LEVELS, CATEGORIES } from './schema';
import { validateScene } from '../engine/validate';

export interface ContentIssue {
  level: 'error' | 'warning';
  where: string;
  message: string;
}

const FORBIDDEN = /\b(todo|tbd|platzhalter|lorem|analog zu|weitere übungen|xxx)\b/i;

function scanText(obj: unknown, where: string, out: ContentIssue[]) {
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'string') {
      if (FORBIDDEN.test(v)) out.push({ level: 'error', where: `${where}${path}`, message: `Platzhaltertext gefunden: "${v.slice(0, 60)}"` });
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(obj, '');
}

export function checkExercise(ex: Exercise): ContentIssue[] {
  const out: ContentIssue[] = [];
  const w = ex.id;
  ex.variants.forEach((v, i) => {
    if (v.level !== DIFFICULTIES[i]) out.push({ level: 'error', where: w, message: `Variante ${i + 1} muss "${DIFFICULTIES[i]}" sein, ist "${v.level}"` });
    if (v.captions && v.captions.length !== v.coachingPoints.length) out.push({ level: 'error', where: `${w}/${v.level}`, message: `captions: ${v.captions.length} Kurzformen für ${v.coachingPoints.length} Coaching-Punkte` });
    for (const c of v.animation.cues) {
      if (c.cp !== undefined && c.cp >= v.coachingPoints.length) {
        out.push({ level: 'error', where: `${w}/${v.level}`, message: `Cue verweist auf Coaching-Punkt ${c.cp}, vorhanden: ${v.coachingPoints.length}` });
      }
    }
    for (const issue of validateScene(v.animation)) {
      out.push({ level: issue.level, where: `${w}/${v.level}`, message: issue.message });
    }
    const actorCount = v.animation.actors.filter((a) => a.team !== 'C').length;
    if (actorCount > ex.players.max + 1) {
      out.push({ level: 'warning', where: `${w}/${v.level}`, message: `Animation zeigt ${actorCount} Spieler, max. Spielerzahl ist ${ex.players.max}` });
    }
  });
  const anim = ex.variants.map((v) => JSON.stringify(v.animation));
  if (anim[0] === anim[1] || anim[1] === anim[2] || anim[0] === anim[2]) {
    out.push({ level: 'error', where: w, message: 'Mindestens zwei Varianten haben identische Animationen' });
  }
  if (ex.players.min > ex.players.max) out.push({ level: 'error', where: w, message: 'players.min > players.max' });
  if (ex.category === 'zwischenuebung' && (ex.durationMin < 0.5 || ex.durationMin > 1.5)) {
    out.push({ level: 'error', where: w, message: 'Kreislauf-Zwischenübungen dauern 30–90 s (0,5–1,5 min)' });
  }
  if ((ex.category === 'athletik' || ex.category === 'hit' || ex.category === 'zwischenuebung') && !ex.interval) {
    out.push({ level: 'warning', where: w, message: 'Athletik/Zwischenübung ohne Intervall-Vorgabe für den Timer' });
  }
  for (const v of ex.variants) {
    if (v.animation.objects.some((o) => o.kind === 'softmat') && !ex.material.includes('weichboden')) out.push({ level: 'error', where: `${w}/${v.level}`, message: 'Weichboden in der Animation, aber nicht im Material' });
  }
  if (ex.category === 'spielform' && !ex.scoring) {
    out.push({ level: 'warning', where: w, message: 'Spielform ohne Zählweise (scoring)' });
  }
  const focusSet = new Set(ex.focus.map((f) => f.focus));
  if (focusSet.size !== ex.focus.length) out.push({ level: 'error', where: w, message: 'Schwerpunkt doppelt angegeben' });
  if (!ex.focus.some((f) => f.weight === 3)) out.push({ level: 'error', where: w, message: 'Kein Hauptschwerpunkt (Gewicht 3)' });
  scanText(ex, w, out);
  return out;
}

export function checkExercises(list: Exercise[]): ContentIssue[] {
  const out: ContentIssue[] = [];
  const ids = new Map<string, number>();
  const titles = new Map<string, string>();
  for (const ex of list) {
    ids.set(ex.id, (ids.get(ex.id) ?? 0) + 1);
    const key = ex.title.toLowerCase().replace(/[^a-zäöüß0-9]/g, '');
    if (titles.has(key)) out.push({ level: 'error', where: ex.id, message: `Titel doppelt (auch ${titles.get(key)})` });
    titles.set(key, ex.id);
    out.push(...checkExercise(ex));
  }
  for (const [id, n] of ids) if (n > 1) out.push({ level: 'error', where: id, message: `ID ${n}× vergeben` });
  return out;
}

export function checkTactics(list: TacticScenario[]): ContentIssue[] {
  const out: ContentIssue[] = [];
  const ids = new Set<string>();
  for (const s of list) {
    if (ids.has(s.id)) out.push({ level: 'error', where: s.id, message: 'ID doppelt' });
    ids.add(s.id);
    s.quiz.forEach((q, i) => {
      if (q.correct >= q.options.length) out.push({ level: 'error', where: `${s.id}/quiz${i}`, message: 'correct außerhalb der Optionen' });
    });
    s.steps.forEach((st, i) => {
      const pids = new Set<string>();
      for (const p of st.frame.players) {
        if (pids.has(p.id)) out.push({ level: 'error', where: `${s.id}/step${i}`, message: `Spieler-ID doppelt: ${p.id}` });
        pids.add(p.id);
      }
    });
    scanText(s, s.id, out);
  }
  return out;
}

export function checkRules(list: RuleCard[]): ContentIssue[] {
  const out: ContentIssue[] = [];
  const ids = new Set<string>();
  for (const c of list) {
    if (ids.has(c.id)) out.push({ level: 'error', where: c.id, message: 'ID doppelt' });
    ids.add(c.id);
    if (c.correct >= c.options.length) out.push({ level: 'error', where: c.id, message: 'correct außerhalb der Optionen' });
    scanText(c, c.id, out);
  }
  return out;
}

export function checkTemplates(list: TrainingPlan[], exerciseIds: Set<string>): ContentIssue[] {
  const out: ContentIssue[] = [];
  for (const t of list) {
    for (const it of t.items) {
      if (!exerciseIds.has(it.exerciseId)) out.push({ level: 'error', where: t.id, message: `Unbekannte Übung ${it.exerciseId}` });
    }
    const sum = t.items.reduce((a, b) => a + b.durationMin, 0);
    if (Math.abs(sum - t.input.durationMin) > 5) {
      out.push({ level: 'warning', where: t.id, message: `Summe der Übungszeiten ${sum} min weicht von ${t.input.durationMin} min ab` });
    }
    scanText(t, t.id, out);
  }
  return out;
}

// ---------------------------------------------------------------- Abdeckungsmatrix

export const CORE_FOCI: Focus[] = ['aufschlag', 'annahme', 'zuspiel', 'angriff', 'block', 'feldabwehr', 'stellungsspiel'];

export const REQUIREMENTS = {
  total: 130,
  perCoreFocusTechnik: 8,
  spielform: 20,
  aufwaermen: 12,
  athletik: 10,
  hit: 8,
  zwischenuebung: 12,
  cooldown: 6,
  perCoreFocusLevel: 2,
};

/** Hauptschwerpunkt (Gewicht 3); Kommunikation wird mit Stellungsspiel zusammengefasst */
export function mainFoci(ex: Exercise): Focus[] {
  return ex.focus.filter((f) => f.weight === 3).map((f) => (f.focus === 'kommunikation' ? 'stellungsspiel' : f.focus));
}

export interface Coverage {
  byCategory: Record<Category, number>;
  technikByFocus: Record<Focus, number>;
  focusLevel: Record<Focus, Record<Level, number>>;
  focusCategory: Record<Focus, Record<Category, number>>;
  total: number;
  gaps: string[];
}

export function coverage(list: Exercise[]): Coverage {
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  const technikByFocus = Object.fromEntries(FOCI.map((f) => [f, 0])) as Record<Focus, number>;
  const focusLevel = Object.fromEntries(FOCI.map((f) => [f, Object.fromEntries(LEVELS.map((l) => [l, 0]))])) as Record<Focus, Record<Level, number>>;
  const focusCategory = Object.fromEntries(FOCI.map((f) => [f, Object.fromEntries(CATEGORIES.map((c) => [c, 0]))])) as Record<Focus, Record<Category, number>>;
  for (const ex of list) {
    byCategory[ex.category]++;
    const mf = new Set(mainFoci(ex));
    for (const f of mf) {
      if (ex.category === 'technik' || ex.category === 'komplex') technikByFocus[f]++;
      for (const l of ex.levels) focusLevel[f][l]++;
      focusCategory[f][ex.category]++;
    }
  }
  const gaps: string[] = [];
  const R = REQUIREMENTS;
  if (list.length < R.total) gaps.push(`Gesamt ${list.length} < ${R.total}`);
  for (const f of CORE_FOCI) {
    if (technikByFocus[f] < R.perCoreFocusTechnik) gaps.push(`${f}: ${technikByFocus[f]} Technik/Komplex < ${R.perCoreFocusTechnik}`);
    for (const l of LEVELS) if (focusLevel[f][l] < R.perCoreFocusLevel) gaps.push(`${f} × ${l}: ${focusLevel[f][l]} < ${R.perCoreFocusLevel}`);
  }
  for (const c of ['spielform', 'aufwaermen', 'athletik', 'hit', 'zwischenuebung', 'cooldown'] as const) {
    if (byCategory[c] < R[c]) gaps.push(`${c}: ${byCategory[c]} < ${R[c]}`);
  }
  return { byCategory, technikByFocus, focusLevel, focusCategory, total: list.length, gaps };
}
