/** Abdeckungsmatrix Schwerpunkt × Niveau × Kategorie. Schreibt docs/COVERAGE.md. Exit 1 bei Lücken (--strict). */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadAll, ROOT } from './load-content';
import { coverage, CORE_FOCI, REQUIREMENTS } from '../src/domain/checks';
import { CATEGORIES, FOCI, LEVELS } from '../src/domain/schema';

const { exercises, tactics, rules, templates } = loadAll();
const c = coverage(exercises);
const lines: string[] = [];
lines.push('# Abdeckungsmatrix der Inhalte', '', `Automatisch erzeugt mit \`npm run coverage:matrix\`.`, '');
lines.push(`Übungen gesamt: **${c.total}** (Soll ≥ ${REQUIREMENTS.total}) · Taktikszenarien: **${tactics.length}** (≥ 25) · Regelkarten: **${rules.length}** (≥ 40) · Vorlagen: **${templates.length}** (≥ 10)`, '');
lines.push('## Kategorien', '', '| Kategorie | Anzahl |', '|---|---|');
for (const k of CATEGORIES) lines.push(`| ${k} | ${c.byCategory[k]} |`);
lines.push('', '## Hauptschwerpunkt × Kategorie (Gewicht 3; Kommunikation zählt zu Stellungsspiel)', '');
lines.push(`| Schwerpunkt | ${CATEGORIES.join(' | ')} | Technik+Komplex |`, `|---|${CATEGORIES.map(() => '---').join('|')}|---|`);
for (const f of FOCI) lines.push(`| ${f} | ${CATEGORIES.map((k) => c.focusCategory[f][k]).join(' | ')} | ${c.technikByFocus[f]} |`);
lines.push('', '## Hauptschwerpunkt × Niveau', '');
lines.push(`| Schwerpunkt | ${LEVELS.join(' | ')} |`, `|---|${LEVELS.map(() => '---').join('|')}|`);
for (const f of FOCI) lines.push(`| ${f}${CORE_FOCI.includes(f) ? ' *' : ''} | ${LEVELS.map((l) => c.focusLevel[f][l]).join(' | ')} |`);
lines.push('', '\\* Kernschwerpunkt (Soll je Niveau ≥ 2)', '', '## Lücken', '');
lines.push(...(c.gaps.length ? c.gaps.map((g) => `- ${g}`) : ['Keine – alle Mindestanforderungen erfüllt.']));
const out = lines.join('\n') + '\n';
writeFileSync(join(ROOT, '..', 'docs', 'COVERAGE.md'), out);
console.log(out);
if (process.argv.includes('--strict') && c.gaps.length) process.exit(1);
