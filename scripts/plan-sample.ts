/**
 * Erzeugt Beispielpläne mit den echten Inhalten und gibt sie als Text aus (Qualitätskontrolle des Generators).
 * Aufruf: npx tsx scripts/plan-sample.ts [Dauer] [Frauen] [Männer] [Niveau] [Seed]
 */
import { loadAll } from './load-content';
import { blankInput, generatePlan, loadCurve, loadSummary, totalMinutes } from '../src/planner/generator';
import type { Level } from '../src/domain/schema';

const [dur = '90', w = '5', m = '5', level = 'freizeit', seed = '1'] = process.argv.slice(2);
const { exercises } = loadAll();
const byId = new Map(exercises.map((e) => [e.id, e]));
const input = { ...blankInput(level as Level), durationMin: Number(dur), women: Number(w), men: Number(m) };
const items = generatePlan(input, exercises, { seed: Number(seed) });
let t = 0;
for (const it of items) {
  const ex = byId.get(it.exerciseId)!;
  console.log(`${String(Math.round(t)).padStart(3)}′ ${String(it.durationMin).padStart(4)} min  ${(it.block ?? '').padEnd(10)} ${ex.title} [${it.variant}]${it.reason ? `\n        ↳ ${it.reason}` : ''}`);
  t += it.durationMin;
}
const s = loadSummary(loadCurve(items, byId));
console.log(`Summe ${totalMinutes(items)} min · Ø RPE ${s.avg} · Spitze ${s.peak}`);
