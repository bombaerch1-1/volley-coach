/**
 * Erzeugt die mitgelieferten Vorlagen (content/templates/vorlagen.json) aus Steckbriefen mit dem Generator.
 * Einmalig bzw. nach größeren Inhaltsänderungen ausführen und das Ergebnis prüfen:
 *   npx tsx scripts/make-templates.ts && npx tsx scripts/plan-sample.ts
 * Die Steckbriefe (Titel, Beschreibung, Eingaben) sind die eigentliche Vorlage – die Übungsauswahl ist reproduzierbar (Seed).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadAll, ROOT } from './load-content';
import { blankInput, generatePlan } from '../src/planner/generator';
import type { PlanInput, TrainingPlan } from '../src/domain/schema';

interface Brief {
  id: string;
  title: string;
  description: string;
  input: Partial<PlanInput>;
  seed: number;
}

const F = (o: Record<string, number>) => ({ aufschlag: 0, annahme: 0, zuspiel: 0, angriff: 0, block: 0, feldabwehr: 0, stellungsspiel: 0, spielverstaendnis: 0, athletik: 0, ...o });

const BRIEFS: Brief[] = [
  {
    id: 'vorlage-saisonstart',
    title: 'Saisonstart: alle Grundlagen',
    description: 'Ausgewogene Einheit nach der Sommerpause: viele Ballkontakte, alle Elemente einmal, ruhiger Belastungsanstieg.',
    input: { durationMin: 90, level: 'freizeit', seasonPhase: 'vorbereitung', focus: F({ aufschlag: 10, annahme: 20, zuspiel: 15, angriff: 15, block: 5, feldabwehr: 15, stellungsspiel: 10, spielverstaendnis: 10 }) },
    seed: 11,
  },
  {
    id: 'vorlage-annahme-aufschlag',
    title: 'Annahme & Aufschlag',
    description: 'Der Klassiker für Mixed-Teams: Punkte werden über Aufschlag und Annahme entschieden. Annahme zur Zielzone vor Position 2/3.',
    input: { durationMin: 90, level: 'freizeit', focus: F({ aufschlag: 30, annahme: 40, stellungsspiel: 15, spielverstaendnis: 15 }) },
    seed: 12,
  },
  {
    id: 'vorlage-angriff-zuspiel-42',
    title: 'Angriff & Zuspiel im 4-2',
    description: 'Zuspiel von Position 2 durch die festen Zuspieler, Angriff über 4 und 3, Anlauf und Platzierung bei 2,35 m.',
    input: { durationMin: 90, level: 'mixedliga', focus: F({ zuspiel: 35, angriff: 40, stellungsspiel: 10, spielverstaendnis: 15 }) },
    seed: 13,
  },
  {
    id: 'vorlage-abwehr-block',
    title: 'Abwehr & Block',
    description: 'Block-Abwehr-Abstimmung, Abwehrgrundstellung, Lob und Finte erlaufen. Viele Trainerbälle vom Kasten, danach spielnah.',
    input: { durationMin: 90, level: 'mixedliga', focus: F({ block: 30, feldabwehr: 40, stellungsspiel: 15, spielverstaendnis: 15 }) },
    seed: 14,
  },
  {
    id: 'vorlage-einsteiger',
    title: 'Einsteiger: spielen lernen',
    description: 'Für neue Mitspielerinnen und Mitspieler: Werfen/Fangen als Brücke, Bagger und Pritschen, kleine Spiele mit vielen Kontakten.',
    input: { durationMin: 75, level: 'einsteiger', women: 4, men: 4, focus: F({ annahme: 25, zuspiel: 25, aufschlag: 15, spielverstaendnis: 25, stellungsspiel: 10 }) },
    seed: 15,
  },
  {
    id: 'vorlage-spieltag',
    title: 'Vor dem Spieltag',
    description: 'Wettkampfnah und nicht zu lang: Aufschlag unter Druck, Annahme, Rotation im 4-2, viel 6:6. Belastung moderat.',
    input: { durationMin: 75, level: 'mixedliga', seasonPhase: 'wettkampf', women: 6, men: 6, focus: F({ aufschlag: 20, annahme: 20, stellungsspiel: 25, spielverstaendnis: 20, angriff: 15 }) },
    seed: 16,
  },
  {
    id: 'vorlage-play-practice-play',
    title: 'Play – Practice – Play',
    description: 'Erst spielen und Probleme sehen, dann gezielt üben, dann wieder spielen: Spielverständnis und Entscheidungen im Vordergrund.',
    input: { durationMin: 90, level: 'freizeit', playPracticePlay: true, focus: F({ spielverstaendnis: 30, stellungsspiel: 20, annahme: 15, angriff: 15, feldabwehr: 20 }) },
    seed: 17,
  },
  {
    id: 'vorlage-kurz-60',
    title: 'Kurze Einheit (60 min)',
    description: 'Wenn die Halle nur eine Stunde frei ist: kompaktes Aufwärmen, ein Technikblock, eine Spielform, Abschlussspiel.',
    input: { durationMin: 60, level: 'freizeit', focus: F({ annahme: 25, angriff: 25, feldabwehr: 20, spielverstaendnis: 30 }) },
    seed: 18,
  },
  {
    id: 'vorlage-ambitioniert-komplex',
    title: 'Ambitioniert: Komplex & Tempo',
    description: 'Zwei Stunden für erfahrene Teams: Komplexübungen mit Übergang, Sprungaufschlag, Hinterfeldangriff, Wash-Spielformen.',
    input: { durationMin: 120, level: 'ambitioniert', women: 6, men: 6, courts: 1, focus: F({ aufschlag: 15, annahme: 15, zuspiel: 10, angriff: 15, block: 10, feldabwehr: 15, stellungsspiel: 10, spielverstaendnis: 10 }) },
    seed: 19,
  },
  {
    id: 'vorlage-athletik-praevention',
    title: 'Athletik & Prävention',
    description: 'Sprung-Lande-Technik, Knie- und Schulterprävention, Schnelligkeit – kombiniert mit Abwehr und Spielformen.',
    input: { durationMin: 90, level: 'freizeit', focus: F({ athletik: 30, feldabwehr: 20, block: 15, annahme: 15, spielverstaendnis: 20 }) },
    seed: 20,
  },
];

const { exercises } = loadAll();
const templates: TrainingPlan[] = BRIEFS.map((b, n) => {
  const input: PlanInput = { ...blankInput(b.input.level ?? 'freizeit'), date: '2025-09-01', ...b.input };
  const items = generatePlan(input, exercises, { seed: b.seed }).map((it, i) => ({ ...it, uid: `${b.id}-${i + 1}` }));
  return { id: b.id, title: b.title, description: b.description, input, items, isTemplate: true, createdAt: 1756684800000 + n, updatedAt: 1756684800000 + n };
});
writeFileSync(join(ROOT, 'templates', 'vorlagen.json'), JSON.stringify({ templates }, null, 2) + '\n');
console.log(`${templates.length} Vorlagen geschrieben.`);
for (const t of templates) console.log(`- ${t.title}: ${t.items.length} Abschnitte, ${t.items.reduce((a, b) => a + b.durationMin, 0)} min`);
