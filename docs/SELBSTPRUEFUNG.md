# Selbstprüfung gegen die Anforderungen

Stand: 22.12.2026 (aktualisiert nach Neuaufbau der Körperbewegung, Kamera- und Temporegie). Prüfumgebung: Linux-Container, Chromium (headless, Playwright), Node 22.

Legende: ✅ erfüllt und geprüft · ⚠️ umgesetzt, aber nur eingeschränkt prüfbar (Hinweis dabei)

## Prüfergebnisse

| Prüfung | Ergebnis |
|---|---|
| Typecheck `tsc -b` | ✅ fehlerfrei |
| Inhaltsprüfung `npm run validate:content` | ✅ 139 Übungen, 27 Taktikszenarien, 62 Regelkarten, 11 Vorlagen – 0 Fehler, 0 Warnungen |
| Abdeckungsmatrix `npm run coverage:matrix -- --strict` | ✅ „Keine Lücken – alle Mindestanforderungen erfüllt“ (`docs/COVERAGE.md`) |
| Unit-Tests `npm test` | ✅ 49/49 (Engine inkl. Ball-an-Hand und Netzüberquerung, Füße auf Boden/Matte/Kasten in allen Übungsszenen, Kameraausschnitt an allen verfolgten Ballkontakten, Generator, Schwerpunkte, Teams, Zählweisen, Timer inkl. Intervallkürzung, Beat, Suche) |
| Build `npm run build` | ✅ erfolgreich; Service Worker mit 57 vorgeladenen Dateien (≈ 3,3 MB inkl. 3D-Code) |
| E2E `npm run test:e2e` | ✅ 67/67 (Tablet 1180×820 mit Touch und Pixel 7; inkl. Einführung hell/dunkel, HIT und Beat) |
| Offline | ✅ E2E: Service Worker aktiv → Netz aus → Neuladen → Übung mit 3D-Animation und Mixed-Regeln funktionieren |
| Barrierefreiheit | ✅ axe-core, WCAG 2.0/2.1/2.2 A+AA: 0 ernste/kritische Verstöße auf 14 Seiten × hell/dunkel und im Trainingsmodus ⚠️ Automatische Tests decken nur einen Teil von WCAG ab; ein Test mit VoiceOver steht aus. |
| EDM-Beat | ⚠️ Offline gerendert und gemessen: Tempo stimmt (±1 bpm), keine Übersteuerung; im Trainingsmodus folgt er Belastung, Pause und Aufbau. Klangeindruck und Lautstärke in der Halle nicht geprüft. |
| Startzeit < 2 s | ✅ Startseite sichtbar nach 0,45–0,52 s, mit 4-facher CPU-Drosselung nach 0,61–0,70 s (kalt und aus Cache, lokaler Server). three.js wird erst beim Öffnen einer Animation geladen. ⚠️ Nicht auf einem echten iPad gemessen. |
| 60 fps | ⚠️ In Chromium mit Software-Rendering ohne GPU (Bühne 675 px breit) rund 31 fps mit Schattenwurf und 45–51 fps, nachdem die App ihn bei niedriger Bildrate automatisch abgeschaltet hat (vor dem Neuaufbau 60 fps). Auf Geräten mit GPU ist deutlich mehr zu erwarten, auf einem echten iPad aber nicht gemessen. |

## Technische Anforderungen

| Anforderung | Status | Umsetzung / Nachweis |
|---|---|---|
| PWA, installierbar auf iPad/Android/PC | ✅ | Manifest (standalone, Icons 192/512/maskable, Apple-Touch-Icon), Installationsanleitung im README ⚠️ Installation auf echten Geräten nicht in dieser Umgebung geprüft |
| Offline-first (Service Worker, IndexedDB) | ✅ | Workbox-Precache aller Dateien; Daten in IndexedDB (`src/data/db.ts`); E2E-Offline-Test |
| React + TypeScript, Three.js via R3F, schlankes State-Management | ✅ | React 19, TS strict, @react-three/fiber 9, Zustand |
| Lokale Daten, Export/Import, sync-fähige Architektur | ✅ | Repository-Schicht mit UUID, `updatedAt`, Löschmarker; Zusammenführen nach „neuester gewinnt“; Sicherung/Teilen als JSON (`src/data/backup.ts`) |
| Screen Wake Lock, Vollbild | ✅ | `src/lib/device.ts`, Wiederanforderung nach Tab-Wechsel ⚠️ auf iPad abhängig von der iPadOS-Version, Hinweis im README |

## Modul 1 – Übungsbibliothek

| Anforderung | Status | Nachweis |
|---|---|---|
| Strukturierte Übungen, gewichtete Schwerpunkte, Kategorien | ✅ | Zod-Schema `src/domain/schema.ts`; Gewicht 1–3, Hauptschwerpunkt Pflicht (Prüfregel) |
| 3 Varianten mit je eigener Animation | ✅ | Schema erzwingt leicht/mittel/schwer; Prüfregel „keine identischen Animationen“ |
| Coaching-Punkte (max. 3), Fehler, Leitfragen, Mixed-Hinweise (Netz 2,35 m), Sicherheit | ✅ | Pflichtfelder im Schema; Netzhöhe in Einstellungen und 3D-Szene |
| Eigene Übungen, Favoriten, Suche, Filter | ✅ | Übungseditor; Favoriten; Suche mit Umlaut-Normalisierung (Unit-Test); Filter Kategorie, Schwerpunkt, Niveau, Personen, Favoriten, eigene |

## Modul 2 – Trainingsplaner

| Anforderung | Status | Nachweis |
|---|---|---|
| Eingaben, Schwerpunkt-Regler mit Summe 100 % | ✅ | `src/planner/focus.ts` (Unit-Tests: Summe immer 100) |
| Generator RAMP → Technik → Spielformen → Abschlussspiel → Cool-down | ✅ | `src/planner/generator.ts`, Unit-Tests zu Reihenfolge, Dauer, Material und Personenzahl |
| Play–Practice–Play | ✅ | Schalter im Planer; Vorlage „Play–Practice–Play“ |
| Automatische Kreislauf-Zwischenübungen mit Begründung | ✅ | Einfügen nach ≥ 15 min niedriger Belastung, Abstand ≥ 20 min, nicht direkt nach dem Aufwärmen; Begründung am Plan-Eintrag |
| Belastungskurve, Drag & Drop, Tauschen, Variante/Dauer ändern, Zeitbudget live | ✅ | `PlanEditor.tsx`; E2E-Rundgang (tauschen, verlängern, Zeiten anpassen) |
| Vorlagen, Duplizieren, Historie mit Hinweis auf vernachlässigte Schwerpunkte | ✅ | 10 Vorlagen; Historie in Planer und Startseite |
| Druck/PDF auf 1–2 Seiten | ✅ | Druckansicht A4 (`PrintView.tsx`, `print.css`); E2E öffnet die Druckansicht |

## Modul 3 – Trainingsmodus

| Anforderung | Status | Nachweis |
|---|---|---|
| Aktuelle und nächste Übung, Fortschritt, Steuerung | ✅ | `TrainingMode.tsx`; E2E: Start → weiter → Abschluss |
| Timer mit Tönen und Sprachansagen | ✅ | Web Audio und Web Speech; Ansage „Als Nächstes …“ ⚠️ Stimmenqualität hängt vom Gerät ab |
| Animation, Taktiktafel, Punktezähler mit Sonderwertungen | ✅ | Zählweisen Rallye, Bonus, Wash, Punkt nach Aktion; Satzende-Vorgaben (Unit-Tests) |
| Teameinteilung mit Mindestanzahl Damen | ✅ | `src/lib/teams.ts` mit Unit-Tests; Warnung bei zu wenigen Frauen |
| Musik-Playlists nach Phasen, Ducking | ✅ | Import in IndexedDB; Lautstärke ×0,2 während Ansagen ⚠️ iOS erlaubt die Lautstärkeregelung von Audio-Elementen nur eingeschränkt; Ducking dort ggf. wirkungslos |
| Notizen Text und Sprache | ✅ | Spracherkennung über `webkitSpeechRecognition`, mit Fehlermeldung ⚠️ In installierten iPad-Web-Apps evtl. nicht verfügbar → Diktat der Tastatur (README) |
| Anwesenheit, Abschluss mit RPE und gut/schlecht | ✅ | E2E: Abschluss erscheint in der Historie |
| Touch-Ziele ≥ 48 px, Lesbarkeit aus 3–5 m | ✅ | `--touch: 48px`, Trainings-Buttons 72 px; Titel bis 3,6 rem, Timer bis 7,5 rem; axe „target-size“ ohne Befund |

## Modul 4 – 3D-Animationen

| Anforderung | Status | Nachweis |
|---|---|---|
| Datengetrieben | ✅ | Szenen-DSL in JSON; `compileScene`/`evaluate` als reine Funktionen (Unit-Tests) |
| Feld, Netz, Antennen, Figuren, Ballphysik | ✅ | Low-Poly-Figuren (Frau/Mann unterscheidbar), Wurfparabel mit g = 9,81; Kontaktpunkte aus der Gelenkkette der Figur (Ball an Händen/Unterarmen, Unit-Test); Validator erkennt Bälle durchs Netz und unrealistische Geschwindigkeiten |
| Kamera-Presets, didaktische Ebenen | ✅ | „Automatik“ folgt der Aktion mit Zeitlupe an wichtigen Kontakten (`src/engine/director.ts`); „Übersicht“ und „Von oben“ zeigen die ganze Übung; Spielersicht, frei; Ebenen Laufwege, Ballwege, Zonen, Blickrichtung, Timing, Coaching-Punkte (inkl. Kontakt-Impuls) |
| Vergleich richtig/falsch | ✅ | `wrong`-Szene je Variante (vorrangig Technik) |
| 2D-Keyframe-Editor mit 3D-Vorschau | ✅ | `AnimationEditor.tsx` mit laufender Szenenprüfung |

## Modul 5 – Theorie & Taktik

| Anforderung | Status | Nachweis |
|---|---|---|
| ≥ 25 interaktive Szenarien mit Quiz | ✅ | 27 Szenarien, jeweils mit Schritten und Quiz; Fortschritt gespeichert |

## Modul 6 – Regelkunde

| Anforderung | Status | Nachweis |
|---|---|---|
| ≥ 40 Situationskarten | ✅ | 62 Karten (45 international, davon Neuerungen 2025 markiert; 17 Mixed-Ordnung) |
| Alle Sonderregeln der Mixed-Ordnung (27.02.2020) | ⚠️ | 17 Karten zur Mixed-Ordnung. Die Ordnung lag nicht als Originaldokument vor; Inhalte stammen aus öffentlich auffindbaren Quellen. 7 Mixed-Karten tragen einen „ungeprüft“-Hinweis (siehe unten). |
| Quiz | ✅ | 10 Zufallskarten, Filter nach Bereich, „nur falsch beantwortete“; E2E |
| Regeln als editierbare Daten mit Quelle und Datum | ✅ | JSON mit `sources` (Dokument, Regel, URL, Stand); Bearbeitung in der App mit Rücksetzen |

## Inhaltsumfang

| Anforderung | Soll | Ist |
|---|---|---|
| Übungen gesamt | ≥ 115 (Prüfregel jetzt 130) | 139 |
| Technik/Komplex je Kernschwerpunkt (Aufschlag, Annahme, Zuspiel, Angriff, Block, Feldabwehr, Stellungsspiel/Kommunikation) | je ≥ 8 | je 9 |
| Spielformen | 20 | 22 |
| Aufwärmen/Prävention | 12 | 13 |
| Athletik | 10 | 11 |
| HIT (nachträglich gewünscht) | 8 | 8 |
| Kreislauf-Zwischenübungen (30–90 s) | 12 | 13 (Dauer per Prüfregel erzwungen) |
| Cool-down/Mobilität | 6 | 7 |
| Abdeckungsmatrix ohne Lücken | – | ✅ |
| Taktikszenarien | ≥ 25 | 27 |
| Regelkarten | ≥ 40 | 62 |
| Vorlage-Trainings | 10 | 11 |
| Keine Platzhalter/TODO | – | ✅ Prüfregel gegen Platzhaltertexte in allen Inhalten |

## Design und Prozess

| Anforderung | Status | Nachweis |
|---|---|---|
| Deutsche Oberfläche | ✅ | Texte in `src/i18n/de.ts` |
| Hell/Dunkel | ✅ | hell, dunkel, System; axe-Tests in beiden Modi |
| WCAG 2.2 AA | ✅/⚠️ | siehe Prüfergebnisse |
| Tablet-first | ✅ | Seitennavigation ab Tablet, Trainingsmodus hoch und quer; visuelle Durchsicht im Hoch- und Querformat |
| DECISIONS.md, PROGRESS.md | ✅ | im Repo-Stamm |
| Einführung auf der Startseite | ✅ | 7 Schritte, beim ersten Start angeboten, jederzeit erneut aufrufbar; E2E-Test inkl. axe |
| README (Installation, Bedienung, Inhaltspflege) | ✅ | `README.md` |

## Offene Punkte (fachlich)

1. **Mixed-Ordnung 27.02.2020**: Mit der Staffelleitung der Mixedrunde Mittelfranken klären, ob die Fassung noch gilt und ob es Ergänzungen gibt.
2. **Als „ungeprüft“ markierte Regelkarten (14)**:
   - Mixed-Ordnung (7):
     - Doppelwechsel Dame/Herr
     - Einzelwechsel bei nur drei Damen
     - Seitenwechsel im 3. Satz
     - Leihspielerin für alle Sätze
     - Nur zwei Herren
     - Wertung bei Nichtantritt
     - Ausnahmewechsel einer Dame
   - International (7):
     - Zeitpunkt des Läufers
     - Misslungener Aufwurf
     - Doppelberührung bei gepritschter Annahme
     - Doppelberührung beim Zuspiel (BVV-Auslegung)
     - Gruppensichtblock
     - Ausnahmewechsel
     - Ball an der Hallendecke
   - Die App zeigt den Prüfhinweis an jeder dieser Karten. Nach Klärung `uncertain` aus der Karte entfernen.
3. **Amtliche deutsche DVV-Regelfassung 2025–2028** war nicht frei zugänglich. Die Karten beruhen auf dem FIVB-Original und der BVV-Regelinformation 25/26 (`docs/research/regeln-recherche.md`).
4. **Begriffe für Abwehrsysteme** werden regional unterschiedlich verwendet; die Bezeichnungen in den Taktikszenarien ggf. an die im Team üblichen anpassen.
5. **Geräteprüfung**: Installation, Wake Lock, Sprachansagen/-erkennung und Musik-Ducking einmal auf dem Trainings-iPad prüfen.
