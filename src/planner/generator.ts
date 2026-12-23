/**
 * Trainingsgenerator.
 * Ablauf: Aufwärmen (RAMP) → Technik/Komplex → Spielformen mit steigender Komplexität → Abschlussspiel → Cool-down.
 * Optional „Play – Practice – Play“: Spielform vor und nach dem Technikteil.
 * Nach statischen oder wartezeitintensiven Abschnitten werden Kreislauf-Zwischenübungen mit Begründung eingefügt.
 */
import type { Category, Difficulty, Exercise, Focus, Level, Material, PlanInput, PlanItem, TrainingPlan } from '../domain/schema';
import { mainFoci } from '../domain/checks';
import { uid } from '../lib/id';

export const BASIC_MATERIAL: Material[] = ['baelle', 'netz', 'huetchen', 'leibchen', 'stoppuhr'];
/** Material, das sich ersetzen lässt: Zielfelder mit Hütchen markieren, Bälle ohne Ballwagen in einer Kiste */
export const SUBSTITUTES: Partial<Record<Material, Material[]>> = { zielfeld: ['huetchen'], ballwagen: ['baelle'] };
/** In Turnhallen üblich – im Planer vorausgewählt */
export const GYM_MATERIAL: Material[] = ['matten', 'bank', 'kasten', 'reifen'];
/** Spieler, die über die Maximalzahl hinaus noch sinnvoll rotieren können (Anteil) */
export const PLAYER_OVERFLOW = 0.25;

/** Schwerpunkte, die über Schieberegler gewichtet werden */
export const PLAN_FOCI: Focus[] = ['aufschlag', 'annahme', 'zuspiel', 'angriff', 'block', 'feldabwehr', 'stellungsspiel', 'spielverstaendnis', 'athletik'];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function variantForLevel(ex: Exercise, level: Level): Difficulty {
  switch (level) {
    case 'einsteiger':
      return 'leicht';
    case 'freizeit':
      return ex.levels.includes('einsteiger') ? 'mittel' : 'leicht';
    case 'mixedliga':
      return ex.levels.includes('ambitioniert') && !ex.levels.includes('einsteiger') ? 'leicht' : 'mittel';
    case 'ambitioniert':
      return ex.levels.includes('einsteiger') ? 'schwer' : 'mittel';
  }
}

export function itemIntensity(ex: Exercise, variant: Difficulty): number {
  return ex.variants.find((v) => v.level === variant)?.intensity ?? ex.intensity;
}

/** Normiert Schieberegler auf Summe 100 */
export function normalizeFocus(f: Record<string, number>): Record<string, number> {
  const entries = Object.entries(f).filter(([, v]) => v > 0);
  const sum = entries.reduce((a, [, v]) => a + v, 0);
  if (!sum) return Object.fromEntries(PLAN_FOCI.map((k) => [k, Math.round(100 / PLAN_FOCI.length)]));
  return Object.fromEntries(entries.map(([k, v]) => [k, (v / sum) * 100]));
}

export function fits(ex: Exercise, input: Pick<PlanInput, 'level' | 'courts' | 'material' | 'women' | 'men'>): boolean {
  if (ex.deleted) return false;
  if (!ex.levels.includes(input.level)) return false;
  if (ex.courts > input.courts) return false;
  const players = input.women + input.men;
  const maxPlayers = Math.ceil(ex.players.max * Math.max(1, ex.courts === 0 ? 2 : input.courts) * (1 + PLAYER_OVERFLOW));
  if (players < ex.players.min || players > maxPlayers) return false;
  const available = new Set<Material>([...BASIC_MATERIAL, ...input.material]);
  return ex.material.every((m) => available.has(m) || (SUBSTITUTES[m] ?? []).some((s) => available.has(s)));
}

function focusScore(ex: Exercise, focus: Record<string, number>): number {
  let s = 0;
  for (const f of ex.focus) {
    const key = f.focus === 'kommunikation' ? 'stellungsspiel' : f.focus === 'mobilitaet' ? 'athletik' : f.focus;
    s += (focus[key] ?? 0) * f.weight;
  }
  return s;
}

export interface GenerateOptions {
  seed?: number;
  /** Schwerpunkte, die zuletzt zu kurz kamen (Bonus bei der Auswahl) */
  neglected?: Focus[];
}

interface Slot {
  block: NonNullable<PlanItem['block']>;
  category: Category[];
  minutes: number;
  focus?: Focus;
}

/** Zeitbudget je Block in Minuten */
export function budget(input: PlanInput): Slot[] {
  const D = input.durationMin;
  const warm = Math.round(Math.min(18, Math.max(10, D * 0.13)));
  const cool = D >= 75 ? 6 : 4;
  const rest = D - warm - cool;
  const slots: Slot[] = [{ block: 'aufwaermen', category: ['aufwaermen'], minutes: warm }];
  const focus = normalizeFocus(input.focus);
  const athletikShare = (focus.athletik ?? 0) / 100;
  const athletik = athletikShare >= 0.15 ? Math.round(rest * Math.min(0.25, athletikShare)) : 0;
  const main = rest - athletik;
  const abschluss = Math.round(main * 0.2);
  const spiel = Math.round(main * 0.3);
  const technik = main - abschluss - spiel;
  if (input.playPracticePlay) {
    const play1 = Math.round(spiel * 0.5);
    slots.push({ block: 'spielform', category: ['spielform'], minutes: play1 });
    slots.push({ block: 'technik', category: ['technik', 'komplex'], minutes: technik });
    slots.push({ block: 'spielform', category: ['spielform'], minutes: spiel - play1 });
  } else {
    slots.push({ block: 'technik', category: ['technik', 'komplex'], minutes: technik });
    slots.push({ block: 'spielform', category: ['spielform'], minutes: spiel });
  }
  if (athletik) slots.push({ block: 'athletik', category: ['athletik', 'hit'], minutes: athletik });
  slots.push({ block: 'abschluss', category: ['spielform'], minutes: abschluss });
  slots.push({ block: 'cooldown', category: ['cooldown'], minutes: cool });
  return slots;
}

/** Komplexität einer Spielform (für die steigende Reihenfolge) */
export function complexity(ex: Exercise): number {
  return ex.players.min + ex.players.max / 2 + ex.intensity / 2;
}

/** Ruhige Phase am Stück, ab der eine Zwischenübung eingefügt wird (min) */
export const CIRC_LOW_MIN = 15;
/** Mindestabstand zwischen zwei Zwischenübungen (min) */
export const CIRC_GAP_MIN = 20;

const isLowActivity = (ex: Exercise) => ex.character === 'statisch' || ex.waitPct >= 40 || ex.intensity <= 4;

export function generatePlan(input: PlanInput, exercises: Exercise[], opts: GenerateOptions = {}): PlanItem[] {
  const rnd = mulberry32(opts.seed ?? 1);
  const focus = normalizeFocus(input.focus);
  const pool = exercises.filter((e) => fits(e, input));
  const used = new Set<string>();
  const neglected = new Set(opts.neglected ?? []);

  const pick = (cats: Category[], wantFocus?: Focus, extra?: (e: Exercise) => number): Exercise | undefined => {
    let best: Exercise | undefined;
    let bestScore = -Infinity;
    for (const e of pool) {
      if (used.has(e.id) || !cats.includes(e.category)) continue;
      // Aufwärmen/Cool-down: Schwerpunkt zählt weniger, Abwechslung mehr
      const varied = cats.includes('aufwaermen') || cats.includes('cooldown');
      let s = focusScore(e, focus) / (varied ? 300 : 100) + rnd() * (varied ? 4 : 1.5);
      if (wantFocus) s += mainFoci(e).includes(wantFocus) ? 6 : e.focus.some((f) => f.focus === wantFocus) ? 2 : -4;
      for (const f of mainFoci(e)) if (neglected.has(f)) s += 1.5;
      if (extra) s += extra(e);
      if (s > bestScore) {
        bestScore = s;
        best = e;
      }
    }
    if (best) used.add(best.id);
    return best;
  };

  const item = (ex: Exercise, block: Slot['block'], minutes: number, reason?: string): PlanItem => ({
    uid: uid('i'),
    exerciseId: ex.id,
    variant: variantForLevel(ex, input.level),
    durationMin: minutes,
    block,
    reason,
  });

  const items: PlanItem[] = [];
  for (const slot of budget(input)) {
    if (slot.minutes <= 0) continue;
    if (slot.block === 'aufwaermen') {
      // RAMP: eine ballorientierte Raise-Form und eine Activate/Prävention-Form
      const n = slot.minutes >= 12 ? 2 : 1;
      const first = pick(['aufwaermen'], undefined, (e) => (e.tags.some((t) => /raise/i.test(t)) ? 2 : 0) + (e.contactsPerMin > 0 ? 1 : 0));
      const second = n === 2 ? pick(['aufwaermen'], undefined, (e) => (e.tags.some((t) => /activate|potentiate|prävention/i.test(t)) ? 2.5 : 0)) : undefined;
      const chosen = [first, second].filter(Boolean) as Exercise[];
      chosen.forEach((ex, i) => items.push(item(ex, 'aufwaermen', i === 0 ? Math.ceil(slot.minutes / chosen.length) : Math.floor(slot.minutes / chosen.length))));
      continue;
    }
    if (slot.block === 'technik') {
      const n = Math.max(1, Math.min(4, Math.round(slot.minutes / 14)));
      const ranked = PLAN_FOCI.filter((f) => f !== 'athletik' && f !== 'spielverstaendnis').sort((a, b) => (focus[b] ?? 0) - (focus[a] ?? 0));
      const alloc = new Map<Focus, number>();
      const chosen: Exercise[] = [];
      for (let i = 0; i < n; i++) {
        // Schwerpunkt mit dem größten verbleibenden Anteil
        let f = ranked[0];
        let bestRem = -Infinity;
        for (const k of ranked) {
          const rem = (focus[k] ?? 0) - (alloc.get(k) ?? 0) * (100 / n);
          if (rem > bestRem) {
            bestRem = rem;
            f = k;
          }
        }
        alloc.set(f, (alloc.get(f) ?? 0) + 1);
        const ex = pick(['technik', 'komplex'], f, (e) => (i === n - 1 && e.category === 'komplex' ? 1 : 0));
        if (ex) chosen.push(ex);
      }
      // Technik vor Komplex
      chosen.sort((a, b) => (a.category === b.category ? 0 : a.category === 'technik' ? -1 : 1));
      const per = slot.minutes / Math.max(1, chosen.length);
      chosen.forEach((ex) => items.push(item(ex, 'technik', per)));
      continue;
    }
    if (slot.block === 'spielform') {
      const n = slot.minutes >= 22 ? 2 : 1;
      const chosen: Exercise[] = [];
      for (let i = 0; i < n; i++) {
        const ex = pick(['spielform'], undefined, (e) => -complexity(e) * 0.05);
        if (ex) chosen.push(ex);
      }
      chosen.sort((a, b) => complexity(a) - complexity(b));
      const per = slot.minutes / Math.max(1, chosen.length);
      chosen.forEach((ex) => items.push(item(ex, 'spielform', per)));
      continue;
    }
    if (slot.block === 'abschluss') {
      const players = input.women + input.men;
      const ex = pick(['spielform'], undefined, (e) => complexity(e) * 0.15 + (e.players.max >= Math.min(12, players) ? 3 : 0) + (e.tags.some((t) => /abschluss|6:6/i.test(t)) ? 2 : 0));
      if (ex) items.push(item(ex, 'abschluss', slot.minutes));
      continue;
    }
    // HIT ermüdet stark: in der Wettkampfphase nur, wenn sonst nichts passt
    const ex = pick(slot.category, undefined, (e) => (e.category === 'hit' ? (input.seasonPhase === 'wettkampf' ? -20 : -0.3) : 0));
    if (ex) items.push(item(ex, slot.block, slot.minutes));
  }

  const withBreaks = insertCirculation(items, exercises, input, rnd, used);
  return fitDuration(withBreaks, input.durationMin);
}

/**
 * Fügt nach statischen/wartezeitintensiven Abschnitten (≥ CIRC_LOW_MIN am Stück, frühestens CIRC_GAP_MIN nach der letzten Pause, nie direkt nach dem Aufwärmen) eine Kreislauf-Zwischenübung ein.
 * Die Zeit wird vom vorherigen Abschnitt abgezogen.
 */
export function insertCirculation(
  items: PlanItem[],
  exercises: Exercise[],
  input: PlanInput,
  rnd: () => number = Math.random,
  used: Set<string> = new Set(),
): PlanItem[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const pool = exercises.filter((e) => e.category === 'zwischenuebung' && fits(e, input));
  const out: PlanItem[] = [];
  let low = 0;
  // Minuten seit der letzten Zwischenübung (oder seit Trainingsbeginn ohne Aufwärmen)
  let sinceBreak = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const ex = byId.get(it.exerciseId);
    out.push(it);
    if (!ex || it.block === 'zwischen' || it.block === 'aufwaermen') {
      // Aufwärmen bringt den Kreislauf ohnehin hoch – zählt nicht als ruhige Phase
      low = 0;
      sinceBreak = it.block === 'zwischen' || it.block === 'aufwaermen' ? 0 : sinceBreak + it.durationMin;
      continue;
    }
    sinceBreak += it.durationMin;
    if (isLowActivity(ex)) low += it.durationMin;
    else low = 0;
    const next = items[i + 1];
    const nextEx = next && byId.get(next.exerciseId);
    const due = low >= CIRC_LOW_MIN && sinceBreak >= CIRC_GAP_MIN;
    if (due && next && nextEx && isLowActivity(nextEx) && next.block !== 'cooldown' && next.block !== 'zwischen') {
      const candidates = pool.filter((e) => !used.has(e.id));
      // Zufällig, aber Übungen mit wenig Wartezeit bevorzugt (Gewicht sinkt mit dem Warteanteil)
      const weight = (e: Exercise) => Math.max(5, 60 - e.waitPct);
      let z = candidates.length ? undefined : pool[0];
      if (candidates.length) {
        let r = rnd() * candidates.reduce((sum, e) => sum + weight(e), 0);
        z = candidates.find((e) => (r -= weight(e)) < 0) ?? candidates[candidates.length - 1];
      }
      if (z) {
        used.add(z.id);
        const dur = Math.min(1.5, Math.max(0.5, z.durationMin));
        it.durationMin = Math.max(1, it.durationMin - dur);
        out.push({
          uid: uid('i'),
          exerciseId: z.id,
          variant: variantForLevel(z, input.level),
          durationMin: dur,
          block: 'zwischen',
          reason: `Nach ${Math.round(low)} min geringer Intensität (${ex.character}, ca. ${ex.waitPct} % Wartezeit) – Kreislauf und Aufmerksamkeit wieder hochbringen.`,
        });
      }
      low = 0;
      sinceBreak = 0;
    } else if (low > 0 && next && nextEx && !isLowActivity(nextEx)) {
      low = 0;
    }
  }
  return out;
}

/** Rundet Zeiten auf ganze Minuten und gleicht die Summe exakt auf die Trainingsdauer ab. */
export function fitDuration(items: PlanItem[], total: number): PlanItem[] {
  if (!items.length) return items;
  const fixed = items.filter((i) => i.block === 'zwischen').reduce((a, b) => a + b.durationMin, 0);
  const flex = items.filter((i) => i.block !== 'zwischen');
  const flexSum = flex.reduce((a, b) => a + b.durationMin, 0);
  const factor = flexSum ? (total - fixed) / flexSum : 1;
  for (const it of flex) it.durationMin = Math.max(2, Math.round(it.durationMin * factor));
  const sum = items.reduce((a, b) => a + b.durationMin, 0);
  const diff = Math.round((total - sum) * 100) / 100;
  // Rest auf das Abschlussspiel bzw. den längsten Abschnitt buchen
  const target = [...flex].sort((a, b) => (b.block === 'abschluss' ? 1 : 0) - (a.block === 'abschluss' ? 1 : 0) || b.durationMin - a.durationMin)[0];
  if (target && diff !== 0) target.durationMin = Math.max(2, target.durationMin + diff);
  return items;
}

export function totalMinutes(items: PlanItem[]): number {
  return items.reduce((a, b) => a + b.durationMin, 0);
}

/** Verteilt die Zeiten anteilig neu; der Rest (auch Viertelminuten aus Zwischenübungen) geht auf den längsten Abschnitt. */
export function stretchTo(items: PlanItem[], total: number): PlanItem[] {
  const fixed = items.filter((i) => i.block === 'zwischen').reduce((a, b) => a + b.durationMin, 0);
  const flex = items.filter((i) => i.block !== 'zwischen');
  const flexSum = flex.reduce((a, b) => a + b.durationMin, 0) || 1;
  const f = (total - fixed) / flexSum;
  const out = items.map((i) => (i.block === 'zwischen' ? i : { ...i, durationMin: Math.max(1, Math.round(i.durationMin * f)) }));
  const rest = Math.round((total - totalMinutes(out)) * 100) / 100;
  const longest = out.reduce((best, i, k) => (i.block !== 'zwischen' && i.durationMin > out[best].durationMin ? k : best), out.findIndex((i) => i.block !== 'zwischen'));
  if (longest >= 0 && rest) out[longest] = { ...out[longest], durationMin: Math.max(1, out[longest].durationMin + rest) };
  return out;
}

/** Passende Alternativen für einen Plan-Eintrag (gleiche Kategorie bzw. Block, ähnlicher Schwerpunkt) */
export function alternatives(item: PlanItem, input: PlanInput, exercises: Exercise[], limit = 6): Exercise[] {
  const cur = exercises.find((e) => e.id === item.exerciseId);
  if (!cur) return [];
  const curMain = new Set(mainFoci(cur));
  return exercises
    .filter((e) => e.id !== cur.id && e.category === cur.category && fits(e, input))
    .map((e) => {
      let s = 0;
      for (const f of mainFoci(e)) if (curMain.has(f)) s += 3;
      for (const f of e.focus) if (cur.focus.some((c) => c.focus === f.focus)) s += f.weight * 0.5;
      s -= Math.abs(e.intensity - cur.intensity) * 0.3;
      return { e, s };
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.e);
}

export interface LoadPoint {
  t0: number;
  t1: number;
  rpe: number;
  uid: string;
}

export function loadCurve(items: PlanItem[], byId: Map<string, Exercise>): LoadPoint[] {
  let t = 0;
  return items.map((it) => {
    const ex = byId.get(it.exerciseId);
    const p = { t0: t, t1: t + it.durationMin, rpe: ex ? itemIntensity(ex, it.variant) : 5, uid: it.uid };
    t += it.durationMin;
    return p;
  });
}

/** Geplante Belastung (Dauer × RPE, angelehnt an Session-RPE) und Durchschnitt */
export function loadSummary(points: LoadPoint[]) {
  const dur = points.reduce((a, p) => a + (p.t1 - p.t0), 0);
  const load = points.reduce((a, p) => a + (p.t1 - p.t0) * p.rpe, 0);
  return { duration: dur, load: Math.round(load), avg: dur ? Math.round((load / dur) * 10) / 10 : 0, peak: Math.max(0, ...points.map((p) => p.rpe)) };
}

/** Minuten je Hauptschwerpunkt eines Plans */
export function focusMinutes(items: PlanItem[], byId: Map<string, Exercise>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const it of items) {
    const ex = byId.get(it.exerciseId);
    if (!ex) continue;
    const total = ex.focus.reduce((a, f) => a + f.weight, 0);
    for (const f of ex.focus) {
      const key = f.focus === 'kommunikation' ? 'stellungsspiel' : f.focus;
      out[key] = (out[key] ?? 0) + (it.durationMin * f.weight) / total;
    }
  }
  return out;
}

/**
 * Schwerpunkte, die in den letzten Einheiten zu kurz kamen: Anteil < 40 % des Durchschnitts
 * der Kernschwerpunkte (oder gar nicht vorgekommen).
 */
export function neglectedFoci(recent: TrainingPlan[], byId: Map<string, Exercise>): Focus[] {
  const core: Focus[] = ['aufschlag', 'annahme', 'zuspiel', 'angriff', 'block', 'feldabwehr', 'stellungsspiel'];
  if (!recent.length) return [];
  const sum: Record<string, number> = {};
  for (const p of recent) for (const [k, v] of Object.entries(focusMinutes(p.items, byId))) sum[k] = (sum[k] ?? 0) + v;
  const avg = core.reduce((a, f) => a + (sum[f] ?? 0), 0) / core.length;
  return core.filter((f) => (sum[f] ?? 0) < avg * 0.4).sort((a, b) => (sum[a] ?? 0) - (sum[b] ?? 0));
}

export function blankInput(level: Level = 'freizeit'): PlanInput {
  return {
    date: new Date().toISOString().slice(0, 10),
    durationMin: 90,
    women: 5,
    men: 5,
    level,
    courts: 1,
    // in Turnhallen praktisch immer vorhanden; im Planer abwählbar
    material: [...GYM_MATERIAL],
    focus: { aufschlag: 10, annahme: 20, zuspiel: 10, angriff: 20, block: 5, feldabwehr: 15, stellungsspiel: 10, spielverstaendnis: 10, athletik: 0 },
    playPracticePlay: false,
  };
}

export function newPlan(input: PlanInput, items: PlanItem[], title?: string): TrainingPlan {
  const d = new Date(input.date);
  const label = isNaN(d.getTime()) ? input.date : d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
  return { id: uid('plan'), title: title ?? `Training ${label}`, input, items, isTemplate: false, createdAt: Date.now(), updatedAt: Date.now() };
}
