/**
 * Lädt die eingebauten Inhalte aus /content (JSON, beim Build gebündelt, offline im Cache).
 * Dateien werden erst bei Bedarf geladen, damit der App-Start schnell bleibt.
 */
import { ExerciseFile, RuleFile, TacticFile, TemplateFile } from '../domain/schema';
import type { Exercise, RuleCard, TacticScenario, TrainingPlan } from '../domain/schema';

type Loader = () => Promise<unknown>;

const exerciseFiles = import.meta.glob('/content/exercises/*.json', { import: 'default' }) as Record<string, Loader>;
const tacticFiles = import.meta.glob('/content/tactics/*.json', { import: 'default' }) as Record<string, Loader>;
const ruleFiles = import.meta.glob('/content/rules/*.json', { import: 'default' }) as Record<string, Loader>;
const templateFiles = import.meta.glob('/content/templates/*.json', { import: 'default' }) as Record<string, Loader>;

async function loadAll<T>(files: Record<string, Loader>, parse: (raw: unknown) => T[]): Promise<T[]> {
  const entries = Object.entries(files).sort(([a], [b]) => a.localeCompare(b));
  const parts = await Promise.all(
    entries.map(async ([path, load]) => {
      try {
        return parse(await load());
      } catch (e) {
        console.error(`Inhalt ${path} ungültig`, e);
        return [];
      }
    }),
  );
  return parts.flat();
}

export const loadBuiltinExercises = (): Promise<Exercise[]> => loadAll(exerciseFiles, (r) => ExerciseFile.parse(r).exercises);
export const loadTactics = (): Promise<TacticScenario[]> => loadAll(tacticFiles, (r) => TacticFile.parse(r).scenarios);
export const loadRules = (): Promise<RuleCard[]> => loadAll(ruleFiles, (r) => RuleFile.parse(r).cards);
export const loadTemplates = (): Promise<TrainingPlan[]> => loadAll(templateFiles, (r) => TemplateFile.parse(r).templates);
