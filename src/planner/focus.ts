/** Schieberegler für Schwerpunkte: ein Wert ändert sich, die übrigen werden proportional angepasst (Summe = 100). */
export function setFocusShare(focus: Record<string, number>, key: string, value: number, keys: string[]): Record<string, number> {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const others = keys.filter((k) => k !== key);
  const rest = 100 - v;
  const otherSum = others.reduce((a, k) => a + (focus[k] ?? 0), 0);
  const out: Record<string, number> = { [key]: v };
  if (otherSum <= 0) {
    others.forEach((k, i) => (out[k] = Math.floor(rest / others.length) + (i < rest % others.length ? 1 : 0)));
    return out;
  }
  // proportional verteilen, Rundungsrest nach größtem Nachkommaanteil (Hare-Niemeyer)
  const raw = others.map((k) => ({ k, x: ((focus[k] ?? 0) / otherSum) * rest }));
  raw.forEach((r) => (out[r.k] = Math.floor(r.x)));
  let left = rest - raw.reduce((a, r) => a + Math.floor(r.x), 0);
  for (const r of [...raw].sort((a, b) => b.x - Math.floor(b.x) - (a.x - Math.floor(a.x)))) {
    if (left <= 0) break;
    out[r.k]++;
    left--;
  }
  return out;
}

/** Bringt beliebige Werte auf ganze Zahlen mit Summe 100 */
export function normalize100(focus: Record<string, number>, keys: string[]): Record<string, number> {
  const sum = keys.reduce((a, k) => a + (focus[k] ?? 0), 0);
  if (!sum) return Object.fromEntries(keys.map((k, i) => [k, i === 0 ? 100 : 0]));
  const first = keys[0];
  const scaled = Object.fromEntries(keys.map((k) => [k, ((focus[k] ?? 0) / sum) * 100]));
  return setFocusShare(scaled, first, Math.round(scaled[first]), keys);
}
