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
