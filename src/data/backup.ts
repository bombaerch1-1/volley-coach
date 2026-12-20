/**
 * Export/Import als JSON-Datei: komplette Sicherung, einzelne Trainings oder eigene Übungen.
 * Importierte Daten werden mit denselben Schemas geprüft wie die eingebauten Inhalte.
 */
import { z } from 'zod';
import { Exercise, TrainingPlan } from '../domain/schema';
import { checkExercise } from '../domain/checks';
import { repo, STORES, type StoreName } from './db';

export const BACKUP_FORMAT = 'volley-coach-backup';
export const SHARE_FORMAT = 'volley-coach-share';

export interface ShareFile {
  format: typeof SHARE_FORMAT;
  version: 1;
  exportedAt: string;
  plans: z.infer<typeof TrainingPlan>[];
  exercises: z.infer<typeof Exercise>[];
}

const ShareSchema = z.object({
  format: z.literal(SHARE_FORMAT),
  version: z.literal(1),
  exportedAt: z.string(),
  plans: z.array(TrainingPlan).default([]),
  exercises: z.array(Exercise).default([]),
});

const BackupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(1),
  exportedAt: z.string(),
  stores: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

export function makeShare(plans: z.infer<typeof TrainingPlan>[], exercises: z.infer<typeof Exercise>[]): ShareFile {
  return { format: SHARE_FORMAT, version: 1, exportedAt: new Date().toISOString(), plans, exercises };
}

export async function makeBackup() {
  const stores: Record<string, unknown[]> = {};
  for (const s of STORES) {
    if (s === 'tracks') continue; // Audiodateien bleiben auf dem Gerät (Größe)
    stores[s] = await repo(s).list(true);
  }
  return { format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), stores };
}

export function download(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export interface ImportResult {
  plans: number;
  exercises: number;
  records: number;
  warnings: string[];
}

export async function importJson(raw: unknown): Promise<ImportResult> {
  const result: ImportResult = { plans: 0, exercises: 0, records: 0, warnings: [] };
  const share = ShareSchema.safeParse(raw);
  if (share.success) {
    const now = Date.now();
    for (const ex of share.data.exercises) {
      const errs = checkExercise(ex).filter((i) => i.level === 'error');
      if (errs.length) {
        result.warnings.push(`Übung „${ex.title}“ übersprungen: ${errs[0].message}`);
        continue;
      }
      await repo('exercises').merge([{ id: ex.id, updatedAt: ex.updatedAt ?? now, exercise: { ...ex, source: 'custom' } }]);
      result.exercises++;
    }
    for (const p of share.data.plans) {
      await repo('plans').merge([{ id: p.id, updatedAt: p.updatedAt ?? now, plan: p }]);
      result.plans++;
    }
    return result;
  }
  const backup = BackupSchema.safeParse(raw);
  if (backup.success) {
    for (const [store, items] of Object.entries(backup.data.stores)) {
      if (!(STORES as string[]).includes(store) || store === 'tracks') continue;
      const valid = items.filter((x) => typeof x.id === 'string' && typeof x.updatedAt === 'number');
      result.records += await repo(store as StoreName).merge(valid as never[]);
    }
    return result;
  }
  throw new Error('Unbekanntes Dateiformat – erwartet wird eine Volley-Coach-Datei (.json).');
}

export async function readFileJson(file: File): Promise<unknown> {
  const text = await file.text();
  return JSON.parse(text);
}
