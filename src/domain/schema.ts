/**
 * Zentrales Datenmodell (Single Source of Truth).
 * Alle Inhalte (Übungen, Animationen, Taktik, Regeln, Vorlagen) werden gegen diese
 * Schemas validiert – beim Build (scripts/validate-content.ts) und beim Import von Dateien.
 */
import { z } from 'zod';

// ---------------------------------------------------------------- Grundbegriffe

export const FOCI = [
  'aufschlag',
  'annahme',
  'zuspiel',
  'angriff',
  'block',
  'feldabwehr',
  'stellungsspiel',
  'kommunikation',
  'spielverstaendnis',
  'athletik',
  'mobilitaet',
] as const;
export const Focus = z.enum(FOCI);
export type Focus = z.infer<typeof Focus>;

export const CATEGORIES = [
  'aufwaermen',
  'technik',
  'komplex',
  'spielform',
  'athletik',
  'hit',
  'zwischenuebung',
  'cooldown',
] as const;
export const Category = z.enum(CATEGORIES);
export type Category = z.infer<typeof Category>;

export const LEVELS = ['einsteiger', 'freizeit', 'mixedliga', 'ambitioniert'] as const;
export const Level = z.enum(LEVELS);
export type Level = z.infer<typeof Level>;

export const DIFFICULTIES = ['leicht', 'mittel', 'schwer'] as const;
export const Difficulty = z.enum(DIFFICULTIES);
export type Difficulty = z.infer<typeof Difficulty>;

export const MATERIALS = [
  'baelle',
  'netz',
  'huetchen',
  'leibchen',
  'matten',
  'weichboden',
  'reifen',
  'zauberschnur',
  'kasten',
  'bank',
  'medizinball',
  'theraband',
  'koordinationsleiter',
  'zielfeld',
  'ballwagen',
  'stoppuhr',
] as const;
export const Material = z.enum(MATERIALS);
export type Material = z.infer<typeof Material>;

export const SEASON_PHASES = ['vorbereitung', 'wettkampf', 'uebergang'] as const;
export const SeasonPhase = z.enum(SEASON_PHASES);
export type SeasonPhase = z.infer<typeof SeasonPhase>;

/** Punkt auf dem Feld in Metern. x: -4.5 … 4.5 (Seitenlinien), y: -9 … 9 (Grundlinien), Netz bei y = 0.
 *  Team A spielt auf der Hälfte y > 0, Team B auf y < 0. Bereiche außerhalb des Feldes sind erlaubt (|x| ≤ 9, |y| ≤ 14). */
export const Vec2 = z.tuple([z.number().min(-9).max(9), z.number().min(-14).max(14)]);
export type Vec2 = z.infer<typeof Vec2>;

// ---------------------------------------------------------------- Animation (Szenen-DSL)

export const TEAMS = ['A', 'B', 'C'] as const; // C = Trainer/Zuspieler von außen
export const Team = z.enum(TEAMS);
export type Team = z.infer<typeof Team>;

export const Gender = z.enum(['f', 'm', 'x']);
export type Gender = z.infer<typeof Gender>;

export const MOVE_STYLES = ['run', 'sprint', 'walk', 'shuffle', 'back', 'skip', 'approach', 'crossover', 'jog'] as const;
export const MoveStyle = z.enum(MOVE_STYLES);
export type MoveStyle = z.infer<typeof MoveStyle>;

/** Ballaktionen. Die Engine leitet daraus Kontakthöhe, Körperhaltung und (zusammen mit dem Timing) die Flugbahn ab. */
export const TOUCH_ACTS = [
  'serve', // Aufschlag von unten/oben (Flatter), mit automatischem Anwurf
  'jumpserve', // Sprungaufschlag
  'underserve', // Aufschlag von unten
  'pass', // Bagger (unteres Zuspiel)
  'overhead', // oberes Zuspiel als Annahme/Abwehr (Pritschen in der Annahme)
  'set', // Pritschen / Zuspiel
  'jumpset', // Sprungpass
  'attack', // Angriffsschlag mit Absprung
  'standattack', // Schlag aus dem Stand
  'tip', // Lob / Finte
  'block', // Block (Absprung)
  'dig', // Feldabwehr tief
  'toss', // Anwurf von unten (Trainer)
  'throw', // Wurf beidhändig über Kopf
  'hit', // Trainer schlägt aus dem Stand (Abwehrtraining)
  'catch', // Fangen
] as const;
export const TouchAct = z.enum(TOUCH_ACTS);
export type TouchAct = z.infer<typeof TouchAct>;

export const POSES = [
  'ready',
  'stand',
  'squat',
  'lunge',
  'sidelunge',
  'jumpjack',
  'highknees',
  'armcircle',
  'stretchup',
  'sidestretch',
  'quadstretch',
  'hamstring',
  'calfraise',
  'plank',
  'pushup',
  'sit',
  'lie',
  'jump',
  'kneel',
  'celebrate',
  'point',
  'bounce', // kleine Hüpfer im Takt
  'scissor', // Skischritt-Hüpfer: Füße wechseln vor/zurück
  'tuckjump', // Hocksprung
  'burpee',
  'climber', // Bergsteiger im Liegestütz
] as const;
export const PoseName = z.enum(POSES);
export type PoseName = z.infer<typeof PoseName>;

export const SceneActor = z.object({
  id: z.string().min(1).max(8),
  team: Team,
  g: Gender.default('x'),
  /** Kurzlabel auf der Figur bzw. im 2D-Feld, z. B. "Z" für Zuspieler, "T" für Trainer */
  label: z.string().max(3).optional(),
  pos: Vec2,
  /** Blickrichtung in Grad (0 = Richtung Netz von Team A aus, also -y), alternativ automatisch */
  face: z.number().optional(),
});
export type SceneActor = z.infer<typeof SceneActor>;

export const SceneMove = z.object({
  a: z.string(),
  t: z.number().min(0),
  to: Vec2,
  /** Dauer in s; ohne Angabe aus Laufstil und Distanz berechnet */
  d: z.number().positive().optional(),
  style: MoveStyle.optional(),
});
export type SceneMove = z.infer<typeof SceneMove>;

export const SceneTouch = z.object({
  t: z.number().min(0),
  a: z.string(),
  act: TouchAct,
  /** Ball-ID, Standard "b1" – für Übungen mit mehreren Bällen */
  b: z.string().optional(),
  /** Nur beim letzten Kontakt eines Balls: Landepunkt */
  to: Vec2.optional(),
  /** Flugdauer zum Landepunkt in s (nur zusammen mit "to") */
  d: z.number().positive().optional(),
});
export type SceneTouch = z.infer<typeof SceneTouch>;

export const ScenePose = z.object({
  t: z.number().min(0),
  a: z.string(),
  pose: PoseName,
  d: z.number().positive(),
  /** Wiederholungen der Bewegung (z. B. 4 Kniebeugen in d Sekunden) */
  reps: z.number().int().min(1).max(30).optional(),
});
export type ScenePose = z.infer<typeof ScenePose>;

export const SceneCue = z.object({
  t: z.number().min(0),
  d: z.number().positive().default(2),
  /** Index des Coaching-Punktes der Variante (0–2) oder eigener Text */
  cp: z.number().int().min(0).max(2).optional(),
  text: z.string().max(140).optional(),
  a: z.string().optional(),
});
export type SceneCue = z.infer<typeof SceneCue>;

export const OBJECT_KINDS = ['cone', 'target', 'mat', 'softmat', 'hoop', 'box', 'ballcart', 'zone', 'line', 'ladder', 'bench', 'band'] as const;
export const SceneObject = z.object({
  kind: z.enum(OBJECT_KINDS),
  pos: Vec2.optional(),
  /** Für zone/mat/softmat/target/ladder: Rechteck [x1, y1, x2, y2] */
  rect: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  /** Für line/band: Start- und Endpunkt */
  from: Vec2.optional(),
  to: Vec2.optional(),
  label: z.string().max(24).optional(),
  color: z.enum(['green', 'red', 'yellow', 'blue', 'white']).optional(),
});
export type SceneObject = z.infer<typeof SceneObject>;

export const SceneMark = z.object({ t: z.number().min(0), label: z.string().max(40) });

export const SceneAlt = z.object({
  label: z.string().max(90),
  moves: z.array(SceneMove).optional(),
  touches: z.array(SceneTouch).optional(),
  poses: z.array(ScenePose).optional(),
  cues: z.array(SceneCue).optional(),
});
export type SceneAlt = z.infer<typeof SceneAlt>;

export const Scene = z.object({
  /** Länge einer Schleife in s; Standard: letztes Ereignis + 1,5 s */
  duration: z.number().positive().max(120).optional(),
  /** Ausschnitt für die Kamera: ganzes Feld, eigene Hälfte (Team A) oder ganze Halle */
  view: z.enum(['full', 'half', 'hall']).default('full'),
  netHeight: z.number().min(2).max(2.5).optional(),
  /** Ohne Netz (z. B. Athletik) */
  noNet: z.boolean().optional(),
  actors: z.array(SceneActor).min(1).max(24),
  objects: z.array(SceneObject).default([]),
  moves: z.array(SceneMove).default([]),
  touches: z.array(SceneTouch).default([]),
  poses: z.array(ScenePose).default([]),
  cues: z.array(SceneCue).default([]),
  marks: z.array(SceneMark).default([]),
  /** Vergleich richtig/falsch: ersetzt die angegebenen Listen */
  wrong: SceneAlt.optional(),
});
export type Scene = z.infer<typeof Scene>;
export type SceneInput = z.input<typeof Scene>;

// ---------------------------------------------------------------- Übungen

export const FocusWeight = z.object({ focus: Focus, weight: z.number().int().min(1).max(3) });
export type FocusWeight = z.infer<typeof FocusWeight>;

export const ErrorCorrection = z.object({ error: z.string().min(5), correction: z.string().min(5) });

/** Timer-Vorgabe: Belastung und Pause in s, Anzahl Runden */
export const Interval = z.object({ work: z.number().int().positive(), rest: z.number().int().min(0), rounds: z.number().int().positive() });
export type Interval = z.infer<typeof Interval>;

export const Variant = z.object({
  level: Difficulty,
  name: z.string().min(2).max(60),
  /** Ablauf und Organisation */
  description: z.string().min(20),
  /** Was sich gegenüber der vorherigen Stufe ändert (Progression) bzw. wie man vereinfacht (Regression) */
  progression: z.string().min(10),
  regression: z.string().min(10),
  /** Regeln/Constraints dieser Variante */
  constraints: z.array(z.string()).default([]),
  coachingPoints: z.array(z.string().min(5)).min(1).max(3),
  /** Kurzform je Coaching-Punkt für die Leiste unter der Animation (Stichpunkt, eine Zeile) */
  captions: z.array(z.string().max(40)).max(3).optional(),
  durationMin: z.number().positive().optional(),
  intensity: z.number().int().min(1).max(10).optional(),
  /** abweichende Timer-Vorgabe dieser Variante */
  interval: Interval.optional(),
  /** Tempo des eingebauten Beats (Schläge pro Minute); ohne Angabe läuft kein Beat */
  bpm: z.number().int().min(80).max(180).optional(),
  animation: Scene,
});
export type Variant = z.infer<typeof Variant>;
export type VariantInput = z.input<typeof Variant>;

export const ScoringPreset = z.object({
  mode: z.enum(['rally', 'bonus', 'wash', 'action', 'time']),
  target: z.number().int().positive().optional(),
  note: z.string().optional(),
});
export type ScoringPreset = z.infer<typeof ScoringPreset>;

export const Exercise = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  source: z.enum(['builtin', 'custom']).default('builtin'),
  title: z.string().min(3).max(70),
  summary: z.string().min(10).max(240),
  goal: z.string().min(10),
  /** Warum die Übung so aufgebaut ist (trainingswissenschaftliche Begründung) */
  rationale: z.string().min(20),
  category: Category,
  focus: z.array(FocusWeight).min(1),
  levels: z.array(Level).min(1),
  durationMin: z.number().positive().max(45),
  players: z.object({ min: z.number().int().min(1), max: z.number().int().min(1) }),
  courts: z.number().int().min(0).max(2),
  material: z.array(Material).default([]),
  intensity: z.number().int().min(1).max(10),
  character: z.enum(['statisch', 'dynamisch']),
  /** geschätzte Ballkontakte pro Spieler und Minute */
  contactsPerMin: z.number().min(0).max(30),
  /** geschätzter Anteil Wartezeit in % */
  waitPct: z.number().min(0).max(100),
  errors: z.array(ErrorCorrection).min(1),
  questions: z.array(z.string().min(5)).min(1),
  mixedHints: z.array(z.string().min(10)).min(1),
  safety: z.array(z.string().min(10)).min(1),
  tags: z.array(z.string()).default([]),
  interval: Interval.optional(),
  scoring: ScoringPreset.optional(),
  variants: z.array(Variant).length(3),
  updatedAt: z.number().optional(),
  deleted: z.boolean().optional(),
});
export type Exercise = z.infer<typeof Exercise>;
export type ExerciseInput = z.input<typeof Exercise>;

export const ExerciseFile = z.object({ exercises: z.array(Exercise) });

// ---------------------------------------------------------------- Taktik (Board-Frames)

export const BoardPlayer = z.object({
  id: z.string(),
  team: Team,
  g: Gender.default('x'),
  label: z.string().max(3).optional(),
  pos: Vec2,
  highlight: z.boolean().optional(),
});
export type BoardPlayer = z.infer<typeof BoardPlayer>;

export const BoardArrow = z.object({
  from: Vec2,
  to: Vec2,
  kind: z.enum(['run', 'ball', 'attack', 'serve']).default('run'),
  label: z.string().max(24).optional(),
});
export type BoardArrow = z.infer<typeof BoardArrow>;

export const BoardZone = z.object({
  rect: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  color: z.enum(['green', 'red', 'yellow', 'blue', 'white']).default('yellow'),
  label: z.string().max(30).optional(),
});
export type BoardZone = z.infer<typeof BoardZone>;

export const BoardFrame = z.object({
  players: z.array(BoardPlayer),
  ball: Vec2.optional(),
  arrows: z.array(BoardArrow).default([]),
  zones: z.array(BoardZone).default([]),
});
export type BoardFrame = z.infer<typeof BoardFrame>;

export const QuizQuestion = z.object({
  question: z.string().min(10),
  options: z.array(z.string().min(1)).min(2).max(5),
  correct: z.number().int().min(0),
  explanation: z.string().min(10),
  frame: BoardFrame.optional(),
});
export type QuizQuestion = z.infer<typeof QuizQuestion>;

export const TacticStep = z.object({
  title: z.string().min(3),
  text: z.string().min(10),
  /** Positionen dieses Schritts; Wechsel zum nächsten Schritt wird animiert */
  frame: BoardFrame,
  hint: z.string().optional(),
});

export const TacticScenario = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(3),
  topic: z.enum([
    'spielsystem',
    'annahme',
    'abwehr',
    'block',
    'sicherung',
    'uebergang',
    'aufschlag',
    'positionswechsel',
    'mixed',
    'angriff',
  ]),
  focus: z.array(Focus).min(1),
  levels: z.array(Level).min(1),
  summary: z.string().min(10),
  steps: z.array(TacticStep).min(3),
  quiz: z.array(QuizQuestion).min(1),
  uncertain: z.string().optional(),
});
export type TacticScenario = z.infer<typeof TacticScenario>;
export const TacticFile = z.object({ scenarios: z.array(TacticScenario) });

// ---------------------------------------------------------------- Regelkunde

export const RuleSource = z.object({
  /** z. B. "FIVB/DVV Offizielle Volleyballregeln 2025–2028" */
  document: z.string(),
  rule: z.string(),
  url: z.string().url().optional(),
  /** Stand-Datum der Quelle (ISO) */
  asOf: z.string(),
});

export const RuleCard = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(3),
  area: z.enum(['international', 'mixed-mfr']),
  topic: z.enum([
    'aufstellung',
    'libero',
    'hinterfeld',
    'aufschlag',
    'netz',
    'mittellinie',
    'antenne',
    'beruehrung',
    'block',
    'verzoegerung',
    'wechsel',
    'sanktion',
    'spielbetrieb',
    'sonstiges',
  ]),
  situation: z.string().min(20),
  question: z.string().default('Wie entscheidet der Schiedsrichter?'),
  options: z.array(z.string()).min(2).max(5),
  correct: z.number().int().min(0),
  explanation: z.string().min(20),
  sources: z.array(RuleSource).min(1),
  /** Neuerung gegenüber der vorherigen Regelfassung */
  isNew: z.boolean().default(false),
  /** Hinweis, falls die Aussage nicht in einer Primärquelle verifiziert werden konnte */
  uncertain: z.string().optional(),
  frame: BoardFrame.optional(),
  updatedAt: z.number().optional(),
});
export type RuleCard = z.infer<typeof RuleCard>;
export const RuleFile = z.object({ cards: z.array(RuleCard) });

// ---------------------------------------------------------------- Trainingsplanung

export const PlanItem = z.object({
  uid: z.string(),
  exerciseId: z.string(),
  variant: Difficulty,
  durationMin: z.number().positive(),
  /** Begründung des Generators, z. B. bei Kreislauf-Zwischenübungen */
  reason: z.string().optional(),
  note: z.string().optional(),
  block: z.enum(['aufwaermen', 'technik', 'spielform', 'abschluss', 'zwischen', 'cooldown', 'athletik']).optional(),
});
export type PlanItem = z.infer<typeof PlanItem>;

export const PlanInput = z.object({
  date: z.string(),
  durationMin: z.number().int().min(30).max(180),
  women: z.number().int().min(0).max(30),
  men: z.number().int().min(0).max(30),
  level: Level,
  courts: z.number().int().min(1).max(2),
  material: z.array(Material),
  focus: z.record(z.string(), z.number().min(0).max(100)),
  seasonPhase: SeasonPhase.optional(),
  goal: z.string().optional(),
  playPracticePlay: z.boolean().default(false),
});
export type PlanInput = z.infer<typeof PlanInput>;

export const TrainingPlan = z.object({
  id: z.string(),
  title: z.string().min(1),
  input: PlanInput,
  items: z.array(PlanItem),
  isTemplate: z.boolean().default(false),
  description: z.string().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
  deleted: z.boolean().optional(),
});
export type TrainingPlan = z.infer<typeof TrainingPlan>;
export const TemplateFile = z.object({ templates: z.array(TrainingPlan) });
