/** Volltextsuche ohne Abhängigkeiten: Kleinschreibung, Umlaute vereinheitlicht, alle Wörter müssen vorkommen. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function matches(haystack: string, query: string): boolean {
  const q = normalize(query).split(/\s+/).filter(Boolean);
  if (!q.length) return true;
  const h = normalize(haystack);
  return q.every((w) => h.includes(w));
}
