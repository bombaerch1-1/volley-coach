/** Kollisionsfreie IDs (für spätere Synchronisation zwischen Geräten geeignet). */
export function uid(prefix = ''): string {
  const c = globalThis.crypto;
  const id = c && 'randomUUID' in c ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${id}` : id;
}
export const now = () => Date.now();
