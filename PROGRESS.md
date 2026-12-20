# Fortschritt

Checkliste aller Module und Inhalte. Bei „weiter“ wird am ersten offenen Punkt angesetzt.

## Grundlagen
- [x] Repo, Build-Setup (Vite, React, TypeScript, PWA)
- [x] Datenmodell (Zod-Schemas) `src/domain/schema.ts`
- [x] Inhaltsprüfung (`npm run validate:content`) und Abdeckungsmatrix (`npm run coverage:matrix`)
- [x] Animations-Engine (Zeitleiste, Ballphysik, Haltungen) + Tests
- [ ] Persistenz (IndexedDB, Repository-Schicht, sync-fähig)
- [ ] Design-System (Hell/Dunkel, Vereinsfarbe Grün), Navigation, i18n-Texte

## Module
- [ ] 3D-Renderer (Feld, Netz, Figuren, Ball, Kamera-Presets, didaktische Ebenen)
- [ ] Übungsbibliothek (Suche, Filter, Favoriten, Detail, eigene Übungen)
- [ ] Animations-Editor (2D-Keyframes, 3D-Vorschau)
- [ ] Trainingsplaner (Generator, Drag & Drop, Belastungskurve, Vorlagen, Historie, Druck/PDF)
- [ ] Trainingsmodus (Ablauf, Timer, Sprachansagen, Vollbild-Animation, Wake Lock)
- [ ] Taktiktafel
- [ ] Punktezähler
- [ ] Teameinteilung
- [ ] Musik
- [ ] Notizen, Anwesenheit, Abschlussbewertung
- [ ] Theorie & Taktik
- [ ] Regelkunde inkl. Quiz und Mixedrunde Mittelfranken
- [ ] Einstellungen, Export/Import

## Inhalte
- [ ] Aufschlag (≥ 8 Technik/Komplex)
- [ ] Annahme (≥ 8)
- [ ] Zuspiel (≥ 8)
- [ ] Angriff (≥ 8)
- [ ] Block (≥ 8)
- [ ] Feldabwehr (≥ 8)
- [ ] Stellungsspiel/Kommunikation (≥ 8)
- [ ] Spielformen (20)
- [ ] Aufwärmen/Prävention (12)
- [ ] Athletik (10)
- [ ] Kreislauf-Zwischenübungen (12)
- [ ] Cool-down/Mobilität (6)
- [ ] Abdeckungsmatrix ohne Lücken
- [ ] Taktikszenarien (≥ 25)
- [ ] Regelkarten (≥ 40, inkl. aller Mixed-Sonderregeln)
- [ ] Beispieltrainings (10)

## Abschluss
- [ ] Tests grün, Build erfolgreich
- [ ] Offline-Betrieb geprüft (Playwright)
- [ ] README (Installation Tablet/PC, Bedienung, Pflege der Inhalte)
- [ ] Selbstprüfung gegen alle Anforderungen (docs/SELBSTPRUEFUNG.md)
