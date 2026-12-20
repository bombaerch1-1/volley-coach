import type { Exercise } from '../../domain/schema';
import { uid } from '../../lib/id';

export function duplicateExercise(ex: Exercise): Exercise {
  const copy: Exercise = structuredClone(ex);
  copy.id = `eigen-${uid().slice(0, 8)}`;
  copy.title = `${ex.title} (Kopie)`.slice(0, 70);
  copy.source = 'custom';
  copy.updatedAt = Date.now();
  return copy;
}
