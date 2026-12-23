# Volley Coach

Trainings-App (PWA) für Volleyball-Mixed-Teams im Freizeit- und Ligabetrieb (Mixedrunde Mittelfranken, BVV). Die App läuft offline auf iPad, Android-Tablet, Handy und PC.

- Übungsbibliothek mit 139 Übungen, darunter 8 HIT-Übungen (Power Jumping auf dem Weichboden, Tabata, Intervalle mit Ball): je 3 Varianten mit 3D-/2D-Animation, Coaching-Punkten, Fehlerbildern, Leitfragen, Mixed- und Sicherheitshinweisen.
- Trainingsplaner: Generator (RAMP → Technik → Spielformen → Abschlussspiel → Cool-down, optional Play–Practice–Play) mit Belastungskurve, Drag & Drop, 11 Vorlagen, Historie und Druck/PDF.
- Trainingsmodus: Ablauf, Timer mit Signaltönen und Sprachansagen, Punktezähler mit Sonderwertungen, Teameinteilung mit Mindestanzahl Damen, Taktiktafel, Musik nach Phasen, Notizen per Text oder Sprache, Anwesenheit und Abschlussbewertung.
- Theorie & Taktik: 27 interaktive Szenarien mit Quiz.
- Regelkunde: 62 Situationskarten (45 international inkl. Neuerungen 2025, 17 Mixed-Ordnung), Quiz und in der App editierbar.

Alle Daten bleiben lokal auf dem Gerät (IndexedDB). Sie lassen sich als Datei sichern und auf einem anderen Gerät importieren.

---

## 1. Installation

Die App wird über eine URL bereitgestellt, z. B. GitHub Pages: `https://<benutzer>.github.io/volley-coach/` (Einrichtung siehe Abschnitt 4). Nach dem ersten Aufruf ist sie vollständig offline nutzbar.

### iPad (iPadOS 16.4 oder neuer)
1. Die URL in **Safari** öffnen. Andere Browser auf iOS können nicht installieren.
2. Teilen-Symbol (Quadrat mit Pfeil) → **„Zum Home-Bildschirm“** → „Hinzufügen“.
3. Die App vom Home-Bildschirm starten. Sie läuft dann ohne Browserleiste.
4. Beim ersten Start mit Internet werden alle Inhalte inklusive 3D-Code vorgeladen; danach ist kein Netz mehr nötig. Unter **Mehr → Gerät** steht, ob die App installiert ist und ob der Bildschirm wach gehalten werden kann.

Hinweise zum iPad:
- Bleibt der Bildschirm im Trainingsmodus trotzdem nicht an, für die Dauer des Trainings unter Einstellungen → Anzeige & Helligkeit → Automatische Sperre „Nie“ wählen. Das kommt bei manchen iPadOS-Versionen in installierten Web-Apps vor.
- Sprachansagen nutzen die Stimmen des Geräts. Eine bessere deutsche Stimme lässt sich unter Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen laden und danach in **Mehr → Ton & Ansagen** auswählen.
- Spracheingabe für Notizen: Falls die Spracherkennung in der App nicht verfügbar ist, das Diktat-Mikrofon der Bildschirmtastatur verwenden.
- Safari kann Daten von Websites, die länger als 7 Tage nicht genutzt wurden, löschen. Installierte Apps auf dem Home-Bildschirm sind davon ausgenommen. Trotzdem regelmäßig eine Sicherung anlegen (Abschnitt 2.7).

### Android-Tablet / Handy
1. Die URL in **Chrome** öffnen.
2. Menü (⋮) → **„App installieren“** bzw. „Zum Startbildschirm hinzufügen“.

### PC / Mac
1. Die URL in **Chrome oder Edge** öffnen.
2. Installieren-Symbol rechts in der Adressleiste (Monitor mit Pfeil) → „Installieren“.
3. Firefox und Safari (macOS) funktionieren als normale Webseite, ebenfalls offline.

### Updates
Ist eine neue Version verfügbar, zeigt die App den Hinweis „Neue Version verfügbar“ mit der Schaltfläche „Aktualisieren“. Eigene Daten bleiben erhalten.

---

## 2. Bedienung

Navigation: links (Tablet/PC) bzw. unten (Handy) – Start, Übungen, Planer, Training, Werkzeuge, Taktik, Regeln und Mehr (Einstellungen).

Beim ersten Start bietet die Startseite eine kurze **Einführung** (7 Schritte) an. Später lässt sie sich über die Schaltfläche „Einführung“ oben auf der Startseite erneut öffnen.

### 2.1 Übungen
- Suche nach Titel, Stichwort oder Inhalt; Filter nach Kategorie, Schwerpunkt, Niveau, Personenzahl, Favoriten und eigenen Übungen.
- Detailansicht: Varianten leicht/mittel/schwer jeweils mit eigener Animation. Die Kamera folgt automatisch der Aktion („Automatik“), und das Tempo wird an wichtigen Ballkontakten von selbst langsamer („Auto“). Ballkontakte werden mit einem kurzen Ring markiert. Die Animation ist umschaltbar zwischen 3D und 2D, mit Kamera-Presets (Automatik, Übersicht, Von oben, Spielersicht, frei) und Ebenen (Laufwege, Ballwege, Zonen, Blickrichtung, Timing, Coaching-Punkte). Es gibt einen Vergleich richtig/falsch, feste Tempi (1×, ½×, ¼×) und Einzelschritt.
- **Neue Übung** bzw. **Bearbeiten**: Übungseditor mit Grunddaten, Didaktik, Varianten und Animationseditor. Der Animationseditor arbeitet mit 2D-Keyframes, zeigt eine 3D-Vorschau und prüft die Szene laufend auf Fehler (z. B. Ball durchs Netz, unrealistische Laufwege). Eingebaute Übungen werden beim Bearbeiten als eigene Kopie gespeichert.

### 2.2 Training planen
1. **Planer → Neues Training planen**.
2. Eckdaten eingeben: Datum, Dauer, Anzahl Damen/Herren, Felder, Saisonphase, Niveau und vorhandenes Material.
3. Schwerpunkte mit Schiebereglern gewichten. Die Summe bleibt immer 100 %.
4. Optional **Play–Practice–Play** einschalten.
5. **Plan erstellen**. Der Generator baut den Ablauf und fügt Kreislauf-Zwischenübungen mit Begründung ein, wenn die Belastung zu lange niedrig ist.
6. Anpassen:
   - Reihenfolge per Ziehen oder Pfeilen ändern.
   - Übung **tauschen** (passende Alternativen).
   - Variante und Dauer ändern.
   - Notiz ergänzen.
   - Das Zeitbudget oben zeigt Über- oder Unterzeit an. **Zeiten anpassen** verteilt die Differenz.
7. Weitere Aktionen: **Drucken / PDF** (1–2 Seiten A4, „Als PDF speichern“ im Druckdialog), **Duplizieren**, **Als Vorlage**, **Teilen** (Datei).
8. In der Planer-Übersicht: eigene Pläne, 10 Vorlagen und die Historie durchgeführter Trainings. Vernachlässigte Schwerpunkte der letzten Einheiten werden markiert.

### 2.3 Training leiten
- **Training** → Plan wählen → Start. Der Bildschirm bleibt an. Vollbild gibt es über das Symbol oben rechts.
- Oben stehen die Fortschrittsleiste und die Zeit, in der Mitte die aktuelle Übung (Titel, Variante, max. 3 Coaching-Punkte) und darunter die nächste Übung.
- Steuerung:
  - Start/Pause und vor/zurück.
  - +1 min, Neustart, Überspringen.
  - Tastatur: Leertaste für Start/Pause, Pfeiltasten zum Wechseln.
- Untere Leiste:
  - Ablauf
  - Punkte (Zählweise aus der Übung, z. B. Bonuspunkte)
  - Teams (Einteilung mit Mindestanzahl Damen je Team)
  - Tafel
  - Timer (Intervalle)
  - Musik
  - Notizen (Text oder Sprache)
  - Anwesend
- Der Stand wird laufend gespeichert. Ein abgebrochenes Training lässt sich auf der Startseite fortsetzen.
- Zum Ende die **Abschlussbewertung** ausfüllen: Belastung (RPE 0–10), was gut lief und was nicht. Das Training erscheint dann in der Historie.

### 2.4 Werkzeuge (auch ohne Plan)
- **Timer**: Countdown und Intervalle (Belastung/Pause/Runden) mit Signaltönen und Ansagen.
- **Punktezähler**:
  - Bis zu 3 Felder parallel.
  - Zählweisen Rallye, Bonuspunkte, Wash und Punkt nach Aktion; Satzende z. B. Mixed 25/25/15, bis 25, 15, 11 oder offen.
  - Rückgängig-Funktion.
- **Teams**: Spielende aus der Liste oder nur Anzahlen, Mindestanzahl Damen je Team und Ausgleich nach Spielstärke, falls hinterlegt.
- **Taktiktafel**:
  - Figuren verschieben, Laufwege und Ballwege zeichnen.
  - Aufstellungen 6:6, 4:4 und 3:3.
  - Feld drehen, Szenen speichern.
- **Musik**: Audiodateien importieren und Playlists den Phasen Aufwärmen, Zwischenübung, Cool-down und frei zuordnen. Bei Ansagen wird die Musik automatisch leiser.
- **EDM-Beat**: Ein eingebauter Beat (80–180 bpm) läuft ohne Dateien und offline. Bei HIT-Übungen mit Tempoangabe startet er im Trainingsmodus mit dem Timer: volle Energie in der Belastung, ruhig in der Pause, Aufbau in den letzten 4 Sekunden vor dem Start. Eine eigene Playlist mit der Phase „HIT / Power Jumping“ hat Vorrang. Abschalten: „Musik automatisch nach Phase“ im Trainingsmodus. Bleibt der Beat auf dem iPad stumm, den Stummmodus ausschalten.

### 2.5 Taktik
Die Szenarien lassen sich Schritt für Schritt oder automatisch abspielen. Jedes endet mit einem Quiz. Der Fortschritt wird gespeichert.

### 2.6 Regeln
- **International**: Situationskarten mit Entscheidung, Begründung und Quelle. Neuerungen 2025 und ungeprüfte Punkte sind gekennzeichnet.
- **Mixed**: Sonderregeln der Mixedrunde Mittelfranken (Mixed-Ordnung vom 27.02.2020).
- **Quiz**: 10 zufällige Karten, wahlweise nach Themenbereich oder nur zuvor falsch beantwortete.
- Situation, Erklärung und Quellen einer Karte lassen sich in der App bearbeiten. Die Änderung wird lokal gespeichert und ist als „bearbeitet“ markiert. „Original wiederherstellen“ macht sie rückgängig.

### 2.7 Mehr (Einstellungen und Daten)
- Darstellung hell/dunkel/System, Netzhöhe (Mixed 2,35 m), Standard-Niveau.
- Ton & Ansagen: Stimme, Lautstärken, Testansage.
- Spielende (optional): Name, Damen/Herren, optionale Gesamtstärke 1–5, Mindestanzahl Damen je Team.
- **Daten sichern**: exportiert Pläne, Historie mit Notizen und Bewertungen, eigene Übungen, Spielende, gespeicherte Tafeln, Playlists und Regel-Anpassungen als `.json`-Datei. Nicht enthalten sind Musikdateien (Größe) und Geräteeinstellungen wie Theme und Stimme.
- **Importieren**: führt eine Sicherung oder geteilte Datei zusammen. Neuere Einträge gewinnen, nichts wird blind überschrieben.

---

## 3. Inhalte pflegen

Alle fachlichen Inhalte liegen als JSON in `content/` und sind vom Code getrennt:

| Ordner | Inhalt |
|---|---|
| `content/exercises/*.json` | Übungen inkl. Varianten und Animationsszenen |
| `content/tactics/*.json` | Taktikszenarien mit Schritten und Quiz |
| `content/rules/*.json` | Regelkarten (international, Mixed-Ordnung) mit Quelle und Datum |
| `content/templates/vorlagen.json` | 10 Vorlage-Trainings (erzeugt) |

Das Format ist in [`docs/CONTENT_GUIDE.md`](docs/CONTENT_GUIDE.md) beschrieben: Felder, Koordinatensystem, Animations-DSL und ein vollständiges Beispiel. Das Datenmodell steht in `src/domain/schema.ts`.

Arbeitsablauf nach einer Änderung:

```bash
npm run validate:content
```

Dieser Befehl prüft Schema, eindeutige IDs, didaktische Regeln (z. B. max. 3 Coaching-Punkte, 3 Varianten) und jede Animationsszene. Bei einem Fehler bricht auch der Build ab.

```bash
npm run coverage:matrix
```

Dieser Befehl schreibt `docs/COVERAGE.md` und listet Lücken der Mindestabdeckung. Mit `-- --strict` schlägt er bei Lücken fehl, wie in der CI.

```bash
npm run templates
```

Dieser Befehl erzeugt die Vorlagen neu aus den Kurzbeschreibungen in `scripts/make-templates.ts`. Das ist nach Änderungen an Übungen oder am Generator nötig.

```bash
npm run plan:sample -- 90 5 5 freizeit 1
```

Dieser Befehl gibt einen Beispielplan aus (Dauer, Damen, Herren, Niveau, Seed) und dient zur Kontrolle des Generators.

```bash
npm run net:report
```

Dieser Befehl listet Ballflüge, die die Netzebene zu tief überqueren. Er hilft bei neuen Animationen; die Inhaltsprüfung meldet solche Fälle ebenfalls als Fehler.

Alternativ ohne Code: Übungen im Übungseditor der App anlegen. Eigene Übungen und Regel-Anpassungen lassen sich per Sicherungsdatei auf andere Geräte übertragen. Soll eine eigene Übung fest in die App: Sicherung exportieren, unter `stores.exercises` das Objekt `exercise` der Übung kopieren, `source` entfernen und in eine Datei unter `content/exercises/` einfügen, dann `npm run validate:content`.

**Regeln aktualisieren:** Bei neuen Regeln des DVV/BVV oder einer neuen Mixed-Ordnung die betroffenen Karten in `content/rules/` anpassen. Dabei `sources` (Dokument, Regelnummer, Stand `asOf`) und ggf. `isNew` pflegen und `uncertain` entfernen, sobald ein Punkt geklärt ist. Die Recherche-Grundlage steht in `docs/research/regeln-recherche.md`.

---

## 4. Entwicklung, Tests und Bereitstellung

Voraussetzung: Node.js 22.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

`npm test` führt die Unit-Tests aus (Vitest: Engine, Generator, Datenhaltung, Inhalte). `npm run build` prüft die Inhalte, führt den Typecheck aus und erzeugt `dist/`.

End-to-End-Tests (Playwright: Rundgang, Offline-Betrieb, Barrierefreiheit WCAG 2.2 AA mit axe, Ladezeit):

```bash
npx playwright install chromium
```

```bash
npm run build && npm run test:e2e
```

Bei einem bereits vorhandenen Chromium kann `PW_CHROMIUM=/pfad/zu/chromium` gesetzt werden.

### GitHub Pages
1. Repository öffentlich schalten (Settings → General → Danger Zone → Change visibility).
2. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. Actions → „Deploy GitHub Pages“ → **Run workflow** (oder Push auf `main`) → App unter `https://<benutzer>.github.io/volley-coach/`.

Bei einem privaten Repository mit bezahltem Plan statt Schritt 1 die Repository-Variable `PAGES_ENABLED` = `true` setzen.

GitHub Pages für **private** Repositories setzt einen kostenpflichtigen Plan voraus (Pro/Team/Enterprise). Ohne diesen Plan gibt es zwei Möglichkeiten: das Repository öffentlich schalten oder `dist/` (gebaut mit `npm run build`) auf einem beliebigen statischen Webspace mit HTTPS ablegen. Für einen anderen Pfad als `/` muss vor dem Build `VC_BASE=/unterpfad/` gesetzt werden.

Die CI (`.github/workflows/ci.yml`) prüft bei jedem Push Inhalte, Abdeckung, Typen, Unit-Tests, Build und E2E-Tests.

### Projektstruktur (Kurzfassung)

| Pfad | Zweck |
|---|---|
| `src/domain/` | Datenmodell (Zod) und Inhaltsprüfungen |
| `src/engine/` | Animations-Engine (Zeitleiste, Ballphysik, Validierung) |
| `src/planner/` | Trainingsgenerator, Belastungskurve, Schwerpunkt-Logik |
| `src/data/` | IndexedDB-Repository (sync-fähig: UUID, `updatedAt`, Löschmarker), Sicherung/Import |
| `src/features/` | Module: library, viewer (3D/2D), editor, planner, training, tools, theory, rules, settings, home |
| `content/` | Fachinhalte (JSON) |
| `docs/` | Inhalts-Leitfaden, Abdeckungsmatrix, Regel-Recherche, Selbstprüfung |
| `DECISIONS.md`, `PROGRESS.md` | Entscheidungen und Fortschritt |
