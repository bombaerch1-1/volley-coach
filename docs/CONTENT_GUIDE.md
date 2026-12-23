# Inhalts-Leitfaden (Übungen, Animationen, Taktik, Regeln, Vorlagen)

Alle Inhalte liegen als JSON-Dateien unter `content/` – strikt getrennt vom Code. Die App lädt jede `.json`-Datei der Ordner automatisch. Maßgeblich für Felder und Wertebereiche ist `src/domain/schema.ts` (Zod-Schemas). Nach jeder Änderung:

```bash
npm run validate:content -- --warnings
```

Nur 0 Fehler ist zulässig; Warnungen so weit wie möglich beheben. Die Abdeckungsmatrix erzeugt `npm run coverage:matrix` (schreibt `docs/COVERAGE.md`).

| Ordner | Inhalt | Wurzelobjekt |
|---|---|---|
| `content/exercises/*.json` | Übungen | `{ "exercises": [ … ] }` |
| `content/tactics/*.json` | Theorie- & Taktikszenarien | `{ "scenarios": [ … ] }` |
| `content/rules/*.json` | Regel-Situationskarten | `{ "cards": [ … ] }` |
| `content/templates/*.json` | Beispieltrainings | `{ "templates": [ … ] }` |

Dateien dürfen beliebig aufgeteilt werden (z. B. `angriff-1.json`, `angriff-2.json` mit je 3–5 Übungen).

---

## 1. Fachlicher Rahmen

- Zielgruppe: Amateur-Mixed-Teams (Frauen und Männer gemischt), Mixedrunde Mittelfranken (BVV). Netzhöhe **2,35 m**, immer mind. 3 Frauen auf dem Feld, meist **ohne Libero**.
- Typisches System des Auftraggeber-Teams: **4-2 mit zwei festen Zuspielern, gestellt wird von Position 2** (Zuspieler vorne rechts; Läuferwechsel nur gelegentlich). Übungen und Szenen sollen dieses Setting abbilden, wo es eine Rolle spielt (Zuspielposition vorn rechts / zwischen 2 und 3).
- Niveaus: `einsteiger`, `freizeit`, `mixedliga`, `ambitioniert` – Schwerpunkt Freizeit bis Mixed-Liga. Eine Übung gehört zu allen Niveaus, für die mindestens eine Variante passt.
- Rahmen: 90–120 min, 6–16 Spieler, 1–2 Felder, heterogene Leistungsstände.

### Didaktische Leitlinien (verbindlich)
- Spielgemäß: viele Ballkontakte, wenig Wartezeit, kleine Gruppen; Small-Sided Games (2:2, 3:3, 4:4).
- Constraints-Led Approach: Lernen über Regeln, Feldgrößen, Aufgaben (z. B. „Punkt zählt nur nach 3 Kontakten“).
- Repräsentatives Lerndesign: Wahrnehmung und Handlung gekoppelt (Ball kommt über das Netz statt aus der Hand, Entscheidung statt festem Ablauf), Variabilität / differenzielles Lernen statt monotoner Wiederholung.
- **Coaching-Punkte mit externem Fokus** (auf Ball, Ziel, Effekt – nicht auf Körperteile): „Spiel den Ball durch das Fenster über der Zuspielerin“ statt „Strecke die Ellbogen“. Höchstens 3 pro Variante.
- Sparsames Feedback, Leitfragen statt Vortrag (Feld `questions`).
- Differenzierung innerhalb einer Übung: Stärkere und Schwächere gleichzeitig gefordert (z. B. unterschiedliche Zielzonen, Aufschlagentfernung, Zusatzaufgaben).
- RAMP-Aufwärmen (Raise – Activate – Mobilise – Potentiate), Prävention Knie/Landung, Sprunggelenk, Schulter.
- Belastung über RPE 1–10 (Feld `intensity`).
- `rationale`: 2–4 Sätze, **warum** die Übung so aufgebaut ist.
- Mixed-Hinweise sachlich, ohne Stereotype: Unterschiede über **Leistungsprofile** (Sprungkraft, Schlaghärte, Erfahrung, Reichhöhe) beschreiben, nicht über Geschlecht als Eigenschaft. Z. B. „Spieler mit großer Reichhöhe …“, „wer hart schlägt …“.
- Sicherheitshinweise konkret (Landetechnik, Abstände, herumliegende Bälle, Netz-/Pfostenpolster).
- Fachlich Unsicheres kennzeichnen statt erfinden. Keine Dubletten unter anderem Namen, keine Füllübungen.
- Verbot: „TODO“, „analog“, „Platzhalter“, „weitere Übungen …“ – der Validator lehnt das ab.

### Felder einer Übung (Kurzreferenz)
| Feld | Bedeutung |
|---|---|
| `id` | eindeutig, Kleinbuchstaben/Bindestrich, mit Präfix der Datei (siehe unten) |
| `category` | `aufwaermen`, `technik`, `komplex`, `spielform`, `athletik`, `hit`, `zwischenuebung`, `cooldown` |
| `focus` | Liste `{focus, weight}`; weight 3 = Hauptschwerpunkt (mind. einer), 2 = deutlich, 1 = Nebeneffekt. Werte: `aufschlag`, `annahme`, `zuspiel`, `angriff`, `block`, `feldabwehr`, `stellungsspiel`, `kommunikation`, `spielverstaendnis`, `athletik`, `mobilitaet` |
| `durationMin` | Standarddauer in Minuten (Zwischenübungen 0,5–1,5) |
| `players` | min/max Spielerzahl (Gesamtgruppe, für die die Organisation funktioniert) |
| `courts` | benötigte Felder 0–2 (0 = kein Netz nötig) |
| `material` | aus: `baelle`, `netz`, `huetchen`, `leibchen`, `matten`, `reifen`, `zauberschnur`, `kasten`, `bank`, `medizinball`, `theraband`, `koordinationsleiter`, `zielfeld`, `ballwagen`, `stoppuhr`, `weichboden` |
| `intensity` | RPE 1–10 (Richtwerte: Cool-down 2, Technik statisch 3–4, Komplex 5–6, Spielform 6–8, Athletik/Zwischenübung 7–9) |
| `character` | `statisch` (Wartezeiten, wenig Bewegung) oder `dynamisch` |
| `contactsPerMin` | geschätzte Ballkontakte pro Spieler und Minute (0 bei Übungen ohne Ball) |
| `waitPct` | geschätzter Wartezeitanteil in % |
| `errors` | typische Fehler mit Korrektur (2–4) |
| `questions` | Leitfragen an die Spieler (2–3) |
| `mixedHints`, `safety` | je 1–3 konkrete Hinweise |
| `interval` | Timer-Vorgabe `{work, rest, rounds}` in Sekunden – Pflicht bei Athletik, HIT und Zwischenübungen |
| `scoring` | Zählweise für Spielformen: `mode` `rally` (jeder Ballwechsel), `bonus` (Bonuspunkte für Aktion), `wash` (zwei Ballwechsel gewinnen = Punkt), `action` (Punkt nur nach bestimmter Aktion), `time`; `target`, `note` |
| `variants` | genau 3: `leicht`, `mittel`, `schwer` (in dieser Reihenfolge) |

Jede Variante: `name`, `description` (Ablauf & Organisation), `progression` (wie man steigert), `regression` (wie man vereinfacht), `constraints`, `coachingPoints` (1–3), `captions` (je Coaching-Punkt eine Kurzform als Stichpunkt, höchstens 40 Zeichen, für die Leiste unter der Animation), optional `durationMin`/`intensity`, optional `interval` (ersetzt die Vorgabe der Übung) und `bpm` (80–180, Tempo des eingebauten Beats), und eine **eigene** `animation` (alle drei Animationen müssen sich unterscheiden: andere Spielerzahl, Laufwege, Ziele, Tempo oder Zusatzaufgaben).

### HIT und Weichboden
- Belastung, Pause und Runden realistisch angeben; bei Sprüngen eine Obergrenze nennen.
- Auf `softmat` nur gerade Sprünge: keine Drehungen, kein seitliches Abdrücken, eine Person pro Matte, Landung in der Mitte (Risiko: die Matte hält den Fuß fest, das Sprunggelenk verdreht).
- Power Jumping als Ausdauertraining beschreiben, nicht als Ersatz für Sprungkrafttraining auf festem Boden.
- `bpm` sind Praxiswerte: `reps` in der Animation passend zum Takt wählen (`d · bpm / 60`).

### ID-Präfixe je Datei
`auf-` Aufschlag · `ann-` Annahme · `zus-` Zuspiel · `ang-` Angriff · `blo-` Block · `abw-` Feldabwehr · `ste-` Stellungsspiel/Kommunikation · `spf-` Spielformen · `aw-` Aufwärmen · `ath-` Athletik · `hit-` hochintensive Intervalle · `zw-` Kreislauf-Zwischenübungen · `cd-` Cool-down/Mobilität.

---

## 2. Animations-DSL

Eine Animation beschreibt **Akteure, Laufwege, Ballkontakte und Haltungen mit Zeitpunkten**. Die Engine (`src/engine/timeline.ts`) erzeugt daraus Bewegungen, Körperhaltungen und die Ballflugbahn. Es gibt keine handanimierten Sequenzen.

### Koordinatensystem (Meter)
```
              y = -9  Grundlinie Team B
   +------------------------------------+
   |  B: P2(-3,-1.5) P3(0,-1.5) P4(3,-1.5)|   Team B blickt Richtung +y
   |  B: P1(-3,-7)  P6(0,-7)  P5(3,-7)    |
   |---------- y=-3  Angriffslinie -------|
   |=============== NETZ y=0 =============|   x = -4.5 … 4.5 (Antennen an den Seitenlinien)
   |---------- y=+3  Angriffslinie -------|
   |  A: P4(-3,1.5) P3(0,1.5)  P2(3,1.5)  |   Team A blickt Richtung -y (zum Netz)
   |  A: P5(-3,7)   P6(0,7)    P1(3,7)    |
   +------------------------------------+
              y = +9  Grundlinie Team A   (Trainer-Kamera schaut von der Seite, Team A vorne)
```
- **Team A** spielt auf `y > 0`, rechts = `+x`. **Team B** auf `y < 0`, rechts = `-x`.
- Aufschlag Team A: hinter der Grundlinie bei `y ≈ 9.6–10.5`; Team B: `y ≈ -9.6 … -10.5`.
- Zuspielposition Team A (4-2, Zuspiel von Position 2): `[1.5, 0.8]` (zwischen 2 und 3) bzw. `[2.5, 0.8]`.
- Anlauf Position 4 Team A: Start `[-4.0, 3.5]` → Absprung `[-3.3, 0.9]`; Position 2: `[4.0, 3.5]` → `[3.3, 0.9]`; Mitte: `[0.6, 3.0]` → `[0.3, 0.8]`.
- Trainer am Netz Team A: `[0.5, 0.6]`; Trainer auf Kasten (Abwehrübungen) gegenüber: `[0, -1.5]` (Team `C`).
- Erlaubter Bereich: `|x| ≤ 9`, `|y| ≤ 14`.

### Akteure (`actors`)
```json
{ "id": "R1", "team": "A", "g": "f", "label": "A", "pos": [-2, 6.3] }
```
- `team`: `A`, `B` oder `C` (Trainer/Helfer, grau). `g`: `f` Frau, `m` Mann, `x` neutral. Mixed-Übungen zeigen bewusst Frauen und Männer gemischt.
- `label` (max. 3 Zeichen) erscheint über der Figur: z. B. `Z` Zuspiel, `A` Annahme, `H` Hauptangreifer, `M` Mitte, `D` Diagonal, `B` Block, `T` Trainer, `S` Aufschlag, Ziffern für Stationen.
- `face` (optional, Grad): 0 = Richtung −y, 90 = Richtung +x, 180 = Richtung +y. Ohne Angabe blickt die Figur automatisch zum Ball bzw. in Laufrichtung.

### Laufwege (`moves`)
```json
{ "a": "H", "t": 4.6, "to": [-3.3, 0.9], "style": "approach", "d": 0.9 }
```
- Start zum Zeitpunkt `t`, Ziel `to`, Dauer `d` (optional; sonst aus Stil und Distanz). Stile und Tempo (m/s): `walk` 1,4 · `jog` 2,6 · `run` 3,6 · `sprint` 5,5 · `shuffle` (Sidestep, Blick bleibt zum Ball) 2,3 · `back` (rückwärts) 2,0 · `skip` 2,2 · `approach` (Angriffsanlauf) 3,2 · `crossover` 3,3.
- Max. 7,5 m/s. Laufwege eines Spielers laufen nacheinander.
- **Der Spieler muss vor seinem Ballkontakt angekommen sein** (Validator warnt sonst). Beim Angriff endet der Anlauf ca. 0,1–0,3 s vor dem Kontakt.

### Ballkontakte (`touches`)
```json
{ "t": 4.0, "a": "Z", "act": "set" }
{ "t": 5.45, "a": "H", "act": "attack", "to": [1.5, -6.5] }
```
- Aktionen: `serve` (oben/Flatter, mit automatischem Anwurf), `jumpserve`, `underserve`, `pass` (Bagger), `overhead` (oberes Zuspiel in Annahme/Abwehr), `set` (Pritschen), `jumpset`, `attack` (mit Absprung), `standattack`, `tip` (Lob/Finte), `block` (Absprung am Netz), `dig` (tiefe Abwehr), `toss` (Anwurf von unten), `throw` (beidhändiger Wurf), `hit` (Trainer schlägt), `catch` (Fangen).
- **Der Ball fliegt von Kontakt zu Kontakt** (gleiche Ball-ID `b`, Standard `b1`). Die Flugzeit ist die Zeitdifferenz der Kontakte; die Engine rechnet daraus eine echte Wurfparabel (g = 9,81). Das Timing bestimmt also Höhe und Tempo:

| Situation | Distanz | Flugzeit |
|---|---|---|
| Aufschlag Flatter Grundlinie → Annahme | 14–17 m | 1,3–1,7 s |
| Sprungaufschlag | 14–17 m | 0,9–1,1 s |
| Aufschlag von unten | 12–16 m | 1,6–1,9 s |
| Annahme → Zuspieler | 5–7 m | 1,4–1,7 s |
| Zuspiel hoch auf Pos. 4 / 2 | 4–5 m | 1,3–1,6 s |
| Zuspiel schnell Mitte | 1 m | 0,5–0,7 s |
| Angriff → Abwehr | 6–9 m | 0,5–0,8 s |
| Lob/Finte | 3–5 m | 0,9–1,2 s |
| Abwehr → Zuspieler | 5–7 m | 1,3–1,6 s |
| Pritschen/Baggern Partner 4–6 m | | 1,2–1,6 s |
| Trainer-Anwurf (toss) 3–6 m | | 0,9–1,3 s |

- Kontakthöhen ergeben sich automatisch (Bagger ~0,75 m, Pritschen ~2,35 m, Angriff ~3,05 m bei Männern; Frauen ×0,92).
- Der **letzte Kontakt eines Balls braucht `to`** (Landepunkt; optional `d` Flugdauer) oder ist ein `catch`. Nach `catch` hält der Spieler den Ball; ein späterer Kontakt desselben Spielers (z. B. `toss`, `serve`) spielt ihn weiter.
- Mehrere Bälle: `"b": "b2"` usw. – z. B. Trainer wirft im Wechsel.
- Validator-Fehler: Ball geht durchs Netz (Höhe an der Netzebene < Netz + Ballradius), Ball schneller als 32 m/s, Kontakte desselben Balls < 0,25 s auseinander. Warnung: Scheitel > 7 m (Hallendecke), Ball außerhalb der Antennen.
- Tipp bei „durchs Netz“: Flugzeit verlängern (höherer Bogen) oder Spieler weiter vom Netz.

### Haltungen (`poses`) – v. a. Aufwärmen, Athletik, Cool-down
```json
{ "t": 0.5, "a": "P1", "pose": "squat", "d": 6, "reps": 4 }
```
Haltungen: `ready`, `stand`, `squat`, `lunge`, `sidelunge`, `jumpjack`, `highknees`, `armcircle`, `stretchup`, `sidestretch`, `quadstretch`, `hamstring`, `calfraise`, `plank`, `pushup`, `sit`, `lie`, `jump`, `kneel`, `celebrate`, `point`, `bounce` (Grundsprung), `scissor` (Skischritt), `tuckjump` (Hocksprung), `burpee`, `climber` (Bergsteiger). `reps` wiederholt zyklische Bewegungen innerhalb von `d`. Haltungen haben Vorrang vor Laufen und Ballkontakten. Laufstile (`skip`, `shuffle`, `back`, `sprint`, `crossover`) zeigen Lauf-ABC.

### Weitere Elemente
- `objects`: `cone`, `target`, `mat`, `softmat` (Weichbodenmatte, 30 cm, gibt nach; `weichboden` muss dann im Material stehen), `hoop`, `box`, `ballcart`, `bench`, `ladder` (mit `pos` oder `rect`), `zone` (`rect: [x1,y1,x2,y2]`, `label`, `color`), `line`/`band` (`from`, `to`).
- `cues`: Coaching-Hinweise im relevanten Moment: `{ "t": 2.0, "d": 1.2, "cp": 1, "a": "R2" }` zeigt Coaching-Punkt Nr. 1 (0-basiert) der Variante an Spieler R2; alternativ `"text"`.
- `marks`: Timing-Markierungen auf der Zeitleiste `{ "t": 1.6, "label": "Ball über Netz: Ruf" }`.
- `wrong` (Vergleich richtig/falsch, empfohlen bei Technikübungen): ersetzt die angegebenen Listen, z. B. `{ "label": "Ohne Beinarbeit …", "moves": [], "cues": [ … ] }`.
- `view`: `full` (ganzes Feld), `half` (Hälfte Team A), `hall` (Halle ohne Fokus aufs Netz). `noNet: true` für Übungen ohne Netz. `duration` optional (Standard: letztes Ereignis + 1,5 s). Animationen zeigen einen repräsentativen Ausschnitt von 5–20 s, der in Schleife läuft.

### Vollständiges Beispiel
Siehe `docs/examples/annahme-referenz.json` (Übung „Annahme-Dreieck mit Zielzone“ mit drei Varianten, Zielzone, Laufwegen, Cues und Richtig/Falsch-Vergleich).

---

## 3. Taktikszenarien (`content/tactics`)

```json
{ "id": "tak-annahme-w", "title": "…", "topic": "annahme", "focus": ["annahme"], "levels": ["freizeit"],
  "summary": "…",
  "steps": [ { "title": "…", "text": "…", "hint": "…",
    "frame": { "players": [ { "id": "A1", "team": "A", "g": "f", "label": "Z", "pos": [2.5, 1.0], "highlight": true } ],
               "ball": [0, -9.8],
               "arrows": [ { "from": [2.5, 7], "to": [1.5, 0.8], "kind": "run", "label": "Läufer" } ],
               "zones": [ { "rect": [-4.5, 3, 4.5, 9], "color": "yellow", "label": "Annahmeraum" } ] } } ],
  "quiz": [ { "question": "Was machst du hier?", "options": ["…", "…", "…"], "correct": 1, "explanation": "…" } ] }
```
- Mind. 3 Schritte; Spieler mit derselben `id` werden zwischen Schritten animiert verschoben.
- Pfeilarten: `run` (Laufweg), `ball` (Pass), `attack` (Schlag), `serve`.
- Abschluss mit Entscheidungsaufgabe(n) im `quiz` (Frage + Optionen + Erklärung; optional eigenes `frame`).
- `uncertain`: Hinweis, wenn Inhalte fachlich nicht eindeutig sind.

## 4. Regelkarten (`content/rules`)

```json
{ "id": "reg-libero-vorderzone", "title": "…", "area": "international", "topic": "libero",
  "situation": "…", "question": "Wie entscheidet der Schiedsrichter?",
  "options": ["…", "…", "…"], "correct": 0, "explanation": "…",
  "sources": [ { "document": "FIVB/DVV Offizielle Volleyballregeln 2025–2028", "rule": "19.3.1.4", "url": "https://…", "asOf": "2025-01-01" } ],
  "isNew": false, "uncertain": "…optional…", "frame": { …optional, wie Taktik… } }
```
- `area`: `international` oder `mixed-mfr` (Mixedrunde Mittelfranken).
- Jede Karte nennt Quelle, Regelnummer und Stand-Datum. Neuerungen 2025–2028 mit `isNew: true`. Nicht verifizierte Aussagen bekommen `uncertain`.

## 5. Vorlagen (`content/templates`)

Fertige Trainings im Format `TrainingPlan` (siehe Schema) mit `isTemplate: true`. Jedes `items[].exerciseId` muss existieren; die Summe der Dauern entspricht `input.durationMin` (±5 min).
