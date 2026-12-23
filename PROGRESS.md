# Fortschritt

Checkliste aller Module und Inhalte. Stand 20.12.2026: alle Punkte erledigt, Nachweise in `docs/SELBSTPRUEFUNG.md`.

## Grundlagen
- [x] Repo, Build-Setup (Vite, React, TypeScript, PWA)
- [x] Datenmodell (Zod-Schemas) `src/domain/schema.ts`
- [x] Inhaltsprüfung (`npm run validate:content`) und Abdeckungsmatrix (`npm run coverage:matrix`)
- [x] Animations-Engine (Zeitleiste, Ballphysik, Haltungen) + Tests
- [x] Persistenz (IndexedDB, Repository-Schicht, sync-fähig)
- [x] Design-System (Hell/Dunkel, Vereinsfarbe Grün), Navigation, i18n-Texte

## Module
- [x] 3D-Renderer (Feld, Netz, Figuren, Ball, Kamera-Presets, didaktische Ebenen)
- [x] Übungsbibliothek (Suche, Filter, Favoriten, Detail, eigene Übungen)
- [x] Animations-Editor (2D-Keyframes, 3D-Vorschau)
- [x] Trainingsplaner (Generator, Drag & Drop, Belastungskurve, Vorlagen, Historie, Druck/PDF)
- [x] Trainingsmodus (Ablauf, Timer, Sprachansagen, Vollbild-Animation, Wake Lock)
- [x] Taktiktafel
- [x] Punktezähler
- [x] Teameinteilung
- [x] Musik
- [x] Notizen, Anwesenheit, Abschlussbewertung
- [x] Theorie & Taktik
- [x] Regelkunde inkl. Quiz und Mixedrunde Mittelfranken
- [x] Einstellungen, Export/Import

## Inhalte
- [x] Aufschlag (≥ 8 Technik/Komplex)
- [x] Annahme (≥ 8)
- [x] Zuspiel (≥ 8)
- [x] Angriff (≥ 8)
- [x] Block (≥ 8)
- [x] Feldabwehr (≥ 8)
- [x] Stellungsspiel/Kommunikation (≥ 8)
- [x] Spielformen (20)
- [x] Aufwärmen/Prävention (12)
- [x] Athletik (10)
- [x] Kreislauf-Zwischenübungen (12)
- [x] Cool-down/Mobilität (6)
- [x] Abdeckungsmatrix ohne Lücken
- [x] Taktikszenarien (≥ 25)
- [x] Regelkarten (≥ 40, inkl. aller Mixed-Sonderregeln)
- [x] Beispieltrainings (10)

## Abschluss
- [x] Tests grün, Build erfolgreich
- [x] Offline-Betrieb geprüft (Playwright)
- [x] README (Installation Tablet/PC, Bedienung, Pflege der Inhalte)
- [x] Selbstprüfung gegen alle Anforderungen (docs/SELBSTPRUEFUNG.md)

## Ergebnis
- 139 Übungen (8 HIT), 27 Taktikszenarien, 62 Regelkarten, 11 Vorlagen; Abdeckungsmatrix ohne Lücken
- Unit-Tests 52/52, E2E 68/68 (inkl. Offline und Barrierefreiheit), Build OK
- [x] 3D-Animationen neu aufgebaut: Körpermodell mit Fußzielen, Standflächen, Kamera- und Temporegie
- [x] HIT-Gruppe, Power Jumping auf dem Weichboden, eingebauter EDM-Beat, 8 weitere Übungen
- [x] Hinweise in einer Leiste unter der Animation, 1.241 Kurzformen, Lesezeit geprüft

## Mögliche nächste Schritte
- Geräteprüfung auf dem Trainings-iPad (Installation, Wake Lock, Sprache, Musik)
- Klärung der als „ungeprüft“ markierten Regelkarten mit Staffelleitung/Schiedsrichterwart
- Synchronisation zwischen Geräten (Datenmodell vorbereitet: UUID, `updatedAt`, Löschmarker)
