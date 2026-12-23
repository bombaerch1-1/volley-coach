/**
 * Hinweisleiste unter der Animation: macht aus den Hinweisen einer Szene eine lückenlose Folge,
 * in der jeder Text lange genug zum Lesen steht und nie zwei gleichzeitig erscheinen.
 */
export interface Caption {
  from: number;
  to: number;
  text: string;
}

/** Lesezeit in s: Blick von der Animation zur Leiste plus etwa 18 Zeichen pro Sekunde */
export const readTime = (text: string) => 1.1 + text.length / 18;
/** Hinweise erscheinen etwas vor der Aktion, damit man weiß, worauf man achten soll */
const LEAD = 0.6;
/** … und höchstens so viel früher, wenn die Zeit am Ende sonst nicht reicht */
const PULL = 1;
/** längste Standzeit am Szenenende */
const MAX_TAIL = 3;

export function captionTrack(items: { t: number; text: string }[], duration: number): { captions: Caption[]; tail: number } {
  const list: { t: number; text: string }[] = [];
  for (const i of [...items].sort((a, b) => a.t - b.t)) if (i.text && list.at(-1)?.text !== i.text) list.push(i);
  if (!list.length) return { captions: [], tail: 0 };
  const need = list.map((i) => readTime(i.text));
  const start = list.map((i) => Math.max(0, i.t - LEAD));
  start[0] = 0;
  // Ende: reicht die Zeit nicht, etwas früher einblenden
  let next = duration;
  for (let i = list.length - 1; i > 0; i--) {
    start[i] = Math.min(start[i], Math.max(start[i] - PULL, next - need[i]));
    next = start[i];
  }
  // Vorgänger bekommt immer seine Lesezeit
  for (let i = 1; i < list.length; i++) start[i] = Math.max(start[i], start[i - 1] + need[i - 1]);
  // zu kurze Szene: Anfänge gleichmäßig stauchen, der letzte Text beginnt noch in der Szene
  const last = start[list.length - 1];
  const limit = Math.max(0, duration - 0.1);
  if (last > limit) for (let i = 0; i < start.length; i++) start[i] *= limit / last;
  const end = start[list.length - 1] + need[list.length - 1];
  return {
    captions: list.map((i, k) => ({ from: start[k], to: start[k + 1] ?? duration, text: i.text })),
    tail: Math.min(MAX_TAIL, Math.max(0, end - duration)),
  };
}

export const captionAt = (c: Caption[], t: number) => c.find((x) => t < x.to) ?? c.at(-1);
