/**
 * Prüft alle Inhalte gegen Schema und Inhaltsregeln.
 *   npm run validate:content              – alle Dateien
 *   npm run validate:content -- --warnings – zusätzlich Warnungen ausgeben
 *   npm run validate:content -- --only exercises/angriff.json
 */
import { loadAll } from './load-content';
import { checkExercises, checkRules, checkTactics, checkTemplates } from '../src/domain/checks';

const args = process.argv.slice(2);
const showWarnings = args.includes('--warnings');
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : undefined;

const { exercises, tactics, rules, templates, problems } = loadAll();
let errors = 0;
let warnings = 0;

for (const p of problems) {
  if (only && !p.file.endsWith(only)) continue;
  console.log(`✖ ${p.file}: ${p.message}`);
  errors++;
}
const exList = only ? exercises.filter((e) => e._file.endsWith(only)) : exercises;
const issues = [
  ...checkExercises(exList),
  ...(only ? [] : checkTactics(tactics)),
  ...(only ? [] : checkRules(rules)),
  ...(only ? [] : checkTemplates(templates, new Set(exercises.map((e) => e.id)))),
];
for (const i of issues) {
  if (i.level === 'error') {
    errors++;
    console.log(`✖ ${i.where}: ${i.message}`);
  } else {
    warnings++;
    if (showWarnings) console.log(`⚠ ${i.where}: ${i.message}`);
  }
}
console.log(`\nÜbungen: ${exercises.length} · Taktik: ${tactics.length} · Regelkarten: ${rules.length} · Vorlagen: ${templates.length}`);
console.log(`${errors} Fehler, ${warnings} Warnungen${showWarnings ? '' : ' (Details mit --warnings)'}`);
process.exit(errors ? 1 : 0);
