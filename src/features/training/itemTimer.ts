import type { Exercise, PlanItem } from '../../domain/schema';
import type { TimerConfig } from '../../lib/timer';

export function itemTimer(item: PlanItem | undefined, ex: Exercise | undefined): TimerConfig {
  const sec = Math.round((item?.durationMin ?? 5) * 60);
  const iv = ex?.variants.find((v) => v.level === item?.variant)?.interval ?? ex?.interval;
  if (iv) {
    const { work, rest } = iv;
    // kürzerer Abschnitt: weniger Runden statt gar kein Intervall (mindestens 2)
    const fit = Math.floor((sec + 5 + rest) / (work + rest));
    const rounds = fit >= 2 ? Math.min(iv.rounds, fit) : iv.rounds;
    const total = rounds * work + (rounds - 1) * rest;
    // Intervall nur übernehmen, wenn es in den Abschnitt passt
    if (total <= sec + 5) return { mode: 'interval', duration: 0, work, rest, rounds };
  }
  return { mode: 'countdown', duration: sec, work: 0, rest: 0, rounds: 1 };
}
