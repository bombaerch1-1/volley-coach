# Entscheidungen

Offene Detailentscheidungen, die während der Entwicklung getroffen wurden.

## Vorgaben aus der Rückfragerunde
- Repo `volley-coach`, privat; Auslieferung über GitHub Pages (GitHub Actions). Hinweis: Pages für private Repos erfordert einen kostenpflichtigen GitHub-Plan (Pro/Team). Alternativ Repo öffentlich schalten.
- Zielgerät iPad ab iPadOS 16.4 (Screen Wake Lock verfügbar); Android-Tablet und PC unterstützt.
- Synchronisation später: neutrales Datenmodell (UUIDs, `updatedAt`, Löschmarker `deleted`), Speicherzugriff nur über eine austauschbare Repository-Schicht.
- Spielerverwaltung optional; Spielstärke als optionaler Gesamtwert 1–5.
- Team-Kontext: 4-2 mit zwei festen Zuspielern, Zuspiel von Position 2, ohne Libero → Inhalte und Vorlagen gewichten dieses Setting.
- Regelquellen: Online recherchiert; nicht verifizierte Aussagen sind in der App als „ungeprüft“ markiert.
- Sprachansagen über die Web Speech API, Signaltöne per Web Audio (keine Audiodateien nötig).
- Musik: Import lokaler Audiodateien in IndexedDB.
- 3D: stilisierte, im Code erzeugte Low-Poly-Figuren; Frauen/Männer zusätzlich zur Farbe über Form unterscheidbar.
- Design: neutrales Sportdesign, Vereinsfarbe Grün mit Weiß und Schwarz.
- PDF: druckoptimierte Ansicht + Browserdruck („Als PDF speichern“).

## Architektur
- **Vite + React 19 + TypeScript**, State mit **Zustand**, Routing per Hash (wouter) – funktioniert unter GitHub Pages ohne Server-Rewrites.
- **Zod** als einzige Quelle für Datentypen; derselbe Validator prüft eingebaute Inhalte (Build) und importierte Dateien (App).
- **Inhalte als JSON** in `content/`, getrennt vom Code; beim Build gebündelt und vom Service Worker vorgehalten (offline).
- **Animations-Engine** als reine Funktion `evaluate(scene, t)` (deterministisch, testbar, für 2D und 3D gleich). Ballflug: Wurfparabel aus Start, Ziel und Flugzeit (g = 9,81) – das Timing der Daten bestimmt die Bahn, damit sind Bahnen immer physikalisch plausibel. Validator erkennt Bälle durchs Netz, zu hohe Geschwindigkeiten und Laufwege.
- Varianten haben je eine vollständige eigene Szene (statt Parameter-Patches) – einfacher zu pflegen und eindeutig prüfbar.
- Typische Fehler und Leitfragen sind pro Übung hinterlegt (gelten für alle Varianten); Coaching-Punkte pro Variante (max. 3), wie gefordert.
- „Vergleich richtig/falsch“ ist eine optionale Ebene pro Variante (`wrong`), vorrangig bei Technikübungen.
- Gewichtung der Schwerpunkte 1–3 (Neben-, deutlicher, Hauptschwerpunkt); der Generator rechnet daraus Zeitanteile je Schwerpunkt.
- Kommunikation wird in der Abdeckungsmatrix mit Stellungsspiel zusammengefasst (Vorgabe: „Stellungsspiel/Kommunikation“).
- three.js-Code wird erst beim Öffnen einer Animation geladen (Code-Splitting) → schneller Start.

## Trainingsgenerator
- **Material**: Fehlt Material, gelten Ersatzmaterialien (Zielfeld → Hütchen, Ballwagen → Bälle). Matten, Bank, Kasten und Reifen sind als Hallenausstattung vorausgewählt und lassen sich abwählen.
- **Personenzahl**: Übungen bleiben wählbar, solange die Anwesenden die maximale Personenzahl um höchstens 25 % übersteigen (Rotation/Wartende).
- **Kreislauf-Zwischenübungen**: Einfügen nach ≥ 15 min mit niedriger Intensität, frühestens 20 min nach der letzten und nie direkt nach dem Aufwärmen; jede trägt ihre Begründung.
- **Abwechslung**: Aufwärmen und Cool-down werden pro Plan leicht zufällig gewichtet (Seed), damit nicht immer dieselben Übungen kommen; ab 12 min Aufwärmzeit zwei Aufwärmübungen (RAMP).
- **Zeiten**: Dauern werden so angepasst, dass die Summe exakt der Trainingsdauer entspricht.
- **Vorlagen** werden per Skript aus Kurzbeschreibungen und festem Seed erzeugt (`npm run templates`) – reproduzierbar und nach Inhaltsänderungen neu erzeugbar.

## Leistung
- three.js/R3F liegt in einem eigenen, verzögert geladenen Chunk (nur beim Öffnen einer Animation). Ein manueller Chunk für three wurde entfernt, weil er React in denselben Chunk zog und damit beim Start geladen wurde.
- Inhalte (JSON) bilden einen eigenen Chunk; Service Worker lädt alles beim ersten Start vor, auch den 3D-Code.

## Barrierefreiheit
- Automatische Prüfung mit axe (WCAG 2.2 AA) für alle Seiten in hell und dunkel als E2E-Test; die CI schlägt bei ernsten/kritischen Verstößen fehl.
- Fortschrittssegmente im Trainingsmodus sind nicht einzeln anklickbar (Zielgröße); Wechsel über Vor/Zurück-Tasten und Pfeiltasten.
- Bei Symbol-Buttons mit sichtbarem Text bestimmt der sichtbare Text den zugänglichen Namen (WCAG 2.5.3 „Label in Name“).
- Zonenbeschriftungen in 2D-Grafiken werden über den Spielerfiguren gezeichnet und passen sich der Ausrichtung an.

## Bereitstellung
- Pages-Workflow läuft nur, wenn die Repository-Variable `PAGES_ENABLED=true` gesetzt ist – so schlägt er bei privatem Repo ohne Pages-Plan nicht fehl.
- Lokale E2E-Tests können ein vorhandenes Chromium über `PW_CHROMIUM` nutzen.

## Fachliche Unsicherheiten (aus der Inhaltserstellung)
- Gültigkeit der Mixed-Ordnung vom 27.02.2020 mit der Mixedrunde klären.
- 14 Regelkarten mit Hinweis „ungeprüft“ (Liste in `docs/SELBSTPRUEFUNG.md`), u. a. Doppelwechsel, Leihspielerin, nur zwei Herren.
- Bezeichnungen von Abwehrsystemen variieren regional.
- Die Zwischenübung „Ball-Staffel“ hat mit ca. 45 % den höchsten Warteanteil ihrer Kategorie; der Generator wählt Zwischenübungen zufällig, gewichtet nach geringer Wartezeit.

## 3D-Animationen: Präzision und Kamera (Dezember 2026)
- **Kontaktpunkte aus der Körperhaltung**: Die Engine kennt dieselben Körpermaße und dieselbe Gelenkkette wie die 3D-Figur (`src/engine/body.ts`). Blickrichtung und Haltung im Kontaktmoment werden zuerst festgelegt; der Ballpunkt ergibt sich daraus (Hände über der Stirn beim Pritschen, Unterarme beim Baggern, Schlaghand beim Angriff/Aufschlag, beide Hände beim Block). Feste Kontakthöhen entfallen.
- **Blickrichtung beim Kontakt**: Zuspiel/Angriff/Aufschlag zum Ziel, Block zum Netz, Annahme/Abwehr zum Ball mit 35 % bzw. 25 % Drehung zum Ziel (Plattform zeigt Richtung Ziel).
- **Netz**: Angriff und Block erhöhen bei Bedarf den Sprung (max. 0,85 m), damit der Ball über der Netzkante getroffen wird und die Bahn das Netz überquert; beim letzten Ball einer Szene wird notfalls die Flugzeit verlängert. Vier Szenen mit fest getakteten Folgekontakten wurden zeitlich angepasst. `npm run net:report` listet zu tiefe Netzüberquerungen.
- **Aufschlag und Trainerschlag**: Ball liegt zuerst in der linken Hand, wird im Moment des Loslassens mit gestrecktem Arm angeworfen und über dem Kopf getroffen (`SELF_TOSS`).
- **Gehaltene Bälle** sitzen im Renderer an den Händen der tatsächlich gezeigten Figur, auch während Überblendungen.
- **Haltungen ohne Nachlauf**: Die Figur zeigt die Haltung exakt aus der Engine; nur beim Wechsel der Bewegung wird 0,12 s überblendet. Dadurch stimmen Ball und Hand im Kontaktmoment überein.
- **Kontakt-Impuls**: kurzer gelber Ring am Ball im Moment der Berührung (Ebene „Coaching-Punkte“).
- **Trainersicht rahmt automatisch**: Aus allen Spieler- und Ballpositionen über die Szene wird die Kamera so nah gesetzt, dass alles im Bild ist (Rand 5 %, Hinweise stehen unter dem Bild). Querformat: Blick von der Seitenlinie; Hochformat oder quer liegende Übungen: von hinten. Vogelperspektive ebenfalls eingepasst.
- **Leistung**: Bodenflächen werden von oben nach unten gezeichnet (weniger Überzeichnen); die Pixeldichte sinkt automatisch, wenn die Bildrate unter ~50 fps fällt.
- Übungsdetail: Animationsspalte breiter (2:1), im Hochformat kein horizontales Überlaufen mehr.

## 3D-Animationen: Körper, Kamera- und Temporegie (Dezember 2026)
Ersetzt die Punkte „Haltungen ohne Nachlauf“ und „Trainersicht rahmt automatisch“ oben als Standardansicht; die Gesamtansicht heißt jetzt „Übersicht“.
- **Beine über Fußziele**: Haltungen geben Rumpf, Arme und Fußpositionen vor; Knie und Hüfte werden berechnet (Zwei-Knochen-IK). Füße stehen dadurch immer auf einer Fläche. Beim Laufen bleibt der Standfuß am Ort (`src/engine/gait.ts`), beim Drehen im Stand wird ein Schritt gesetzt.
- **Standflächen**: Matte 6 cm, Langbank 30 cm, Kasten 60 cm (`src/engine/surface.ts`). Trainer mit Kasten stehen auf der Kastenfläche. Wer auf einer Matte liegt oder stützt, richtet sich längs zur Matte aus.
- **Bewegungsablauf in echten Sekunden**: Techniken sind Schlüsselbilder relativ zum Ballkontakt; Sprünge folgen der Fallzeit aus der Sprunghöhe.
- **Kameraregie** (`src/engine/director.ts`): vorab berechnete, geglättete Fahrt. Im Ballkontakt groß auf den Spieler, bei weiten Bällen mit dem Ball mit, am Netz schräg über das Netz. Wer die Aktion verdeckt, wird durchscheinend; Pfosten und Antenne auf der Kameraseite ebenfalls. Bei „Bewegung reduzieren“ im System startet der Player mit der „Übersicht“.
- **Temporegie**: Zeitlupe bei den ersten zwei Kontakten je Technik, Leerlauf etwas schneller, schnelle Kamerafahrten langsamer. Szenen dauern höchstens gut doppelt so lang.
- **Bekannte Grenze**: Sehr hohe Bälle verlassen kurz den Ausschnitt (ca. 8 % der Flugzeit), damit die Spieler groß bleiben.
- **Leistung**: Bei niedriger Bildrate sinkt erst die Pixeldichte, dann entfällt der Schattenwurf (weiche Bodenschatten bleiben).
- Drei Spielform-Szenen wurden um 0,1–0,3 s verschoben, damit der Ball das Netz sauber überquert.

## Hinweisleiste unter der Animation (Dezember 2026)
- **Kein Hinweistext mehr im Bild**: Phase, Hinweis, Fehlertext und „Zeitlupe“ stehen in einer Leiste mit gleichbleibender Höhe unter dem Bild. Die Kamera nutzt den früher freigehaltenen Streifen.
- **Kurzformen** (`captions`, höchstens 40 Zeichen) stehen im Player; die ausführlichen Coaching-Punkte bleiben in Übungsdetail, Trainingsmodus und Druck. Eigene Übungen ohne Kurzform zeigen den vollen Text.
- **Lesezeit vor Gleichzeitigkeit** (`src/engine/captions.ts`): Immer nur ein Hinweis, er bleibt bis zum nächsten stehen. Reicht die Zeit nicht, verschiebt sich der Beginn, und die Szene hält am Ende bis zu 3 s an. Hinweise können der Bewegung dadurch etwas vor- oder nachlaufen.
- **Vollbild quer auf dem Handy**: nur Bild, Leiste, Abspielsteuerung und Zeitleiste; Kamera und Ebenen vorher wählen.

## HIT, Power Jumping und Beat (Dezember 2026)
- **Eigene Kategorie `hit`** mit 8 Übungen. Im Plan liegen sie im Block Athletik; der Generator wählt sie dort seltener als Athletik und in der Wettkampfphase nur, wenn nichts anderes passt.
- **Power Jumping auf dem Weichboden: ja, als Ausdauer- und Motivationsteil.** Weicher Untergrund verringert Landebelastung und Muskelkater; für den reaktiven Absprung ist fester Boden besser. Die Belege sind indirekt (Sand, allgemeine HIIT-Studien), nichts davon stammt aus Volleyball auf Weichbodenmatten.
- **Sicherheitsregeln** nach DGUV Information 202-035: nur gerade Sprünge, eine Person pro Matte, Landung in der Mitte.
- **Weichboden nur bei Auswahl**: Der Generator schlägt die Matten nur vor, wenn sie als Material angehakt sind.
- **Beat im Code erzeugt** (`src/lib/beat.ts`, Web Audio): keine Musikrechte, keine Dateien, offline. Eigene Playlist der Phase HIT hat Vorrang. Tempo- und Intervallwerte sind Praxiswerte, keine Studienvorgaben.
- **Kürzerer Planabschnitt**: Der Intervalltimer kürzt die Runden, statt auf einen einfachen Countdown zu wechseln.

## Einführung
- 7 Schritte als Dialog auf der Startseite; beim ersten Besuch als Hinweiskarte angeboten, danach über „Einführung“ erneut aufrufbar. Gemerkt wird nur, dass sie gesehen wurde (`localStorage`).
