/** Lädt alle Inhaltsdateien aus /content (Node-Seite, für Validator und Matrix). */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ExerciseFile, RuleFile, TacticFile, TemplateFile } from '../src/domain/schema';
import type { Exercise, RuleCard, TacticScenario, TrainingPlan } from '../src/domain/schema';
import type { z } from 'zod';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

export interface ParseProblem { file: string; message: string }

function readDir<T>(dir: string, schema: z.ZodType<T>, problems: ParseProblem[]): { file: string; data: T }[] {
  const path = join(ROOT, dir);
  if (!existsSync(path)) return [];
  const out: { file: string; data: T }[] = [];
  for (const f of readdirSync(path).filter((x) => x.endsWith('.json')).sort()) {
    const file = `${dir}/${f}`;
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(path, f), 'utf8'));
    } catch (e) {
      problems.push({ file, message: `JSON ungültig: ${(e as Error).message}` });
      continue;
    }
    const r = schema.safeParse(raw);
    if (!r.success) {
      for (const iss of r.error.issues.slice(0, 25)) problems.push({ file, message: `${iss.path.join('.')}: ${iss.message}` });
      continue;
    }
    out.push({ file, data: r.data });
  }
  return out;
}

export function loadAll() {
  const problems: ParseProblem[] = [];
  const exFiles = readDir('exercises', ExerciseFile, problems);
  const exercises: (Exercise & { _file: string })[] = exFiles.flatMap((f) => f.data.exercises.map((e) => ({ ...e, _file: f.file })));
  const tactics: TacticScenario[] = readDir('tactics', TacticFile, problems).flatMap((f) => f.data.scenarios);
  const rules: RuleCard[] = readDir('rules', RuleFile, problems).flatMap((f) => f.data.cards);
  const templates: TrainingPlan[] = readDir('templates', TemplateFile, problems).flatMap((f) => f.data.templates);
  return { exercises, tactics, rules, templates, problems };
}
