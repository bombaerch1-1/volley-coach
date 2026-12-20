import { useEffect, useRef, useState } from 'react';
import { LEVELS, type Level } from '../../domain/schema';
import { NET_HEIGHTS } from '../../engine/constants';
import { useSettings, type Theme } from '../../stores/settings';
import { usePlayers } from '../../stores/players';
import { usePlans } from '../../stores/plans';
import { useContent } from '../../stores/content';
import { useProgress } from '../../stores/progress';
import { download, importJson, makeBackup, makeShare, readFileJson } from '../../data/backup';
import { germanVoices, say, speechAvailable } from '../../lib/speech';
import { beep, unlockAudio } from '../../lib/audio';
import { isStandalone, wakeLockSupported } from '../../lib/device';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';
import { toast } from '../../components/Toast';

export default function SettingsPage() {
  const s = useSettings();
  return (
    <div className="page-inner stack" style={{ maxWidth: 900 }}>
      <div className="page-head">
        <h1>Einstellungen &amp; Daten</h1>
      </div>
      <section className="card stack">
        <h2 className="h3">Darstellung</h2>
        <div className="field">
          Farbschema
          <div className="segmented" role="group" aria-label="Farbschema">
            {(
              [
                ['system', 'System'],
                ['light', 'Hell'],
                ['dark', 'Dunkel'],
              ] as [Theme, string][]
            ).map(([k, l]) => (
              <button key={k} aria-pressed={s.theme === k} onClick={() => s.set({ theme: k })}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          Netzhöhe in Animationen
          <div className="segmented" role="group" aria-label="Netzhöhe">
            {(
              [
                [NET_HEIGHTS.mixed, 'Mixed 2,35 m'],
                [NET_HEIGHTS.damen, 'Damen 2,24 m'],
                [NET_HEIGHTS.herren, 'Herren 2,43 m'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} aria-pressed={s.netHeight === v} onClick={() => s.set({ netHeight: v })}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          Standard-Niveau für neue Pläne
          <div className="segmented" role="group" aria-label="Standard-Niveau">
            {LEVELS.map((l: Level) => (
              <button key={l} aria-pressed={s.defaultLevel === l} onClick={() => s.set({ defaultLevel: l })}>
                {t.level[l]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card stack">
        <h2 className="h3">Ton &amp; Ansagen</h2>
        <label className="row toggle">
          <input type="checkbox" checked={s.beeps} onChange={(e) => s.set({ beeps: e.target.checked })} /> Signaltöne (Countdown, Wechsel, Ende)
        </label>
        <label className="row toggle">
          <input type="checkbox" checked={s.voice} onChange={(e) => s.set({ voice: e.target.checked })} disabled={!speechAvailable()} /> Sprachansagen („Noch 30 Sekunden“, „Wechsel“)
        </label>
        {!speechAvailable() && <p className="muted small">Dieser Browser bietet keine Sprachausgabe.</p>}
        <VoicePicker />
        <label className="field">
          Lautstärke Signale/Ansagen: {Math.round(s.volume * 100)} %
          <input type="range" min={0.1} max={1} step={0.05} value={s.volume} onChange={(e) => s.set({ volume: Number(e.target.value) })} />
        </label>
        <label className="field">
          Musiklautstärke: {Math.round(s.musicVolume * 100)} %
          <input type="range" min={0} max={1} step={0.05} value={s.musicVolume} onChange={(e) => s.set({ musicVolume: Number(e.target.value) })} />
        </label>
        <div className="row">
          <button className="btn" onClick={() => {
            unlockAudio();
            beep('go');
          }}>
            <Icon name="volume" /> Signal testen
          </button>
          <button className="btn" onClick={() => say('Noch 30 Sekunden')}>
            <Icon name="mic" /> Ansage testen
          </button>
        </div>
        <p className="muted small">iPad: Stummschalter/Lautstärke des Geräts beachten. Töne funktionieren erst nach der ersten Berührung (Vorgabe von iOS).</p>
      </section>

      <PlayersSection />
      <DataSection />

      <section className="card stack">
        <h2 className="h3">Gerät</h2>
        <ul className="list-plain small">
          <li>Als App installiert: {isStandalone() ? 'ja' : 'nein – siehe „Installieren“ unten'}</li>
          <li>Bildschirm wach halten: {wakeLockSupported() ? 'unterstützt' : 'nicht unterstützt (iOS < 16.4?)'}</li>
          <li>Sprachausgabe: {speechAvailable() ? 'verfügbar' : 'nicht verfügbar'}</li>
          <li>Offline: Die App funktioniert nach dem ersten Laden ohne Internet.</li>
        </ul>
        <details>
          <summary>Installieren</summary>
          <p className="small">
            <strong>iPad/iPhone (Safari):</strong> Teilen-Symbol → „Zum Home-Bildschirm“. <strong>Android (Chrome):</strong> Menü ⋮ → „App installieren“. <strong>PC (Chrome/Edge):</strong> Installations-Symbol in der Adressleiste.
          </p>
        </details>
      </section>

      <section className="card stack">
        <h2 className="h3">Über Volley Coach</h2>
        <p className="small">
          Trainings-App für Mixed-Freizeitteams. Inhalte basieren auf aktuellen Ansätzen der Trainingswissenschaft (spielnahes Training, Constraints-Led Approach, RAMP-Aufwärmen, externer Aufmerksamkeitsfokus) und den offiziellen Volleyballregeln 2025–2028 sowie der Mixed-Ordnung Mittelfranken (27.02.2020). Regelkarten nennen ihre Quelle und das Stand-Datum. Keine Gewähr – im Zweifel gilt das offizielle Regelwerk bzw. die Entscheidung der Spielleitung.
        </p>
        <p className="muted small">Alle Daten bleiben auf diesem Gerät. Es werden keine Daten an Server übertragen.</p>
      </section>
    </div>
  );
}

function VoicePicker() {
  const { voiceURI, set } = useSettings();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => germanVoices());
  useEffect(() => {
    if (!speechAvailable()) return;
    const fn = () => setVoices(germanVoices());
    speechSynthesis.addEventListener?.('voiceschanged', fn);
    return () => speechSynthesis.removeEventListener?.('voiceschanged', fn);
  }, []);
  if (!voices.length) return null;
  return (
    <label className="field">
      Stimme
      <select className="input" value={voiceURI ?? ''} onChange={(e) => set({ voiceURI: e.target.value || undefined })}>
        <option value="">Automatisch</option>
        {voices.map((v) => (
          <option key={v.voiceURI} value={v.voiceURI}>
            {v.name} {v.localService ? '' : '(online)'}
          </option>
        ))}
      </select>
    </label>
  );
}

function PlayersSection() {
  const { usePlayers: on, minWomen, set } = useSettings();
  const { players, loaded, load, add, update, remove } = usePlayers();
  const [name, setName] = useState('');
  const [g, setG] = useState<'f' | 'm'>('f');
  useEffect(() => {
    if (on && !loaded) void load();
  }, [on, loaded, load]);
  return (
    <section className="card stack">
      <h2 className="h3">Teams &amp; Spieler</h2>
      <label className="field">
        Mindestanzahl Frauen pro Team bei der Einteilung
        <div className="segmented" role="group" aria-label="Mindestanzahl Frauen">
          {[0, 1, 2, 3].map((n) => (
            <button key={n} aria-pressed={minWomen === n} onClick={() => set({ minWomen: n })}>
              {n}
            </button>
          ))}
        </div>
      </label>
      <label className="row toggle">
        <input type="checkbox" checked={on} onChange={(e) => set({ usePlayers: e.target.checked })} /> Spielerverwaltung nutzen (optional: Namen für Anwesenheit und Teameinteilung)
      </label>
      {on && (
        <>
          <p className="muted small">Spielstärke ist optional (1 = Einstieg … 5 = sehr stark) und wird nur für ausgeglichene Teams verwendet. Die Liste bleibt auf diesem Gerät.</p>
          <form className="row" onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await add({ name: name.trim(), g, active: true });
            setName('');
          }}>
            <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
            <div className="segmented" role="group" aria-label="Geschlecht">
              <button type="button" aria-pressed={g === 'f'} onClick={() => setG('f')}>
                Frau
              </button>
              <button type="button" aria-pressed={g === 'm'} onClick={() => setG('m')}>
                Mann
              </button>
            </div>
            <button className="btn primary" type="submit">
              <Icon name="plus" /> Hinzufügen
            </button>
          </form>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>F/M</th>
                <th>Stärke (optional)</th>
                <th>Aktiv</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id}>
                  <td>
                    <input className="input" value={p.name} aria-label="Name" onChange={(e) => void update({ ...p, name: e.target.value, updatedAt: Date.now() })} />
                  </td>
                  <td>
                    <button className="btn small" onClick={() => void update({ ...p, g: p.g === 'f' ? 'm' : 'f', updatedAt: Date.now() })} aria-label={`Geschlecht ändern (${p.g === 'f' ? 'Frau' : 'Mann'})`}>
                      <span className={`dot${p.g === 'm' ? ' m' : ''}`} /> {p.g === 'f' ? 'F' : 'M'}
                    </button>
                  </td>
                  <td>
                    <select className="input" value={p.strength ?? ''} aria-label="Spielstärke" onChange={(e) => void update({ ...p, strength: e.target.value ? Number(e.target.value) : undefined, updatedAt: Date.now() })}>
                      <option value="">–</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="checkbox" checked={p.active} aria-label="Aktiv" style={{ width: 24, height: 24 }} onChange={(e) => void update({ ...p, active: e.target.checked, updatedAt: Date.now() })} />
                  </td>
                  <td>
                    <button className="btn icon ghost small" aria-label={`${p.name} löschen`} onClick={() => confirm(`${p.name} löschen?`) && void remove(p.id)}>
                      <Icon name="trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

function DataSection() {
  const file = useRef<HTMLInputElement>(null);
  const { plans } = usePlans();
  const { custom } = useContent();
  const resetProgress = useProgress((s) => s.reset);
  const [usage, setUsage] = useState<string | null>(null);
  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => e.usage !== undefined && setUsage(`${(e.usage / 1024 / 1024).toFixed(1)} MB belegt`));
  }, []);
  return (
    <section className="card stack">
      <h2 className="h3">Daten sichern &amp; übertragen</h2>
      <p className="small">
        Alle Pläne, eigenen Übungen, Spieler, Trainingshistorie und Tafel-Szenen liegen lokal auf diesem Gerät{usage ? ` (${usage})` : ''}. Regelmäßig ein Backup speichern – z. B. in iCloud Drive/OneDrive. Musikdateien sind nicht enthalten.
      </p>
      <div className="row">
        <button className="btn primary" onClick={async () => {
          const b = await makeBackup();
          download(`volley-coach-backup-${new Date().toISOString().slice(0, 10)}.json`, b);
        }}>
          <Icon name="download" /> Komplettes Backup speichern
        </button>
        <button className="btn" onClick={() => download(`volley-coach-teilen-${new Date().toISOString().slice(0, 10)}.json`, makeShare(plans, custom))} disabled={!plans.length && !custom.length}>
          <Icon name="download" /> Pläne &amp; eigene Übungen teilen
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const r = await importJson(await readFileJson(f));
            await Promise.all([usePlans.getState().load(), reloadContent()]);
            toast(`Importiert: ${r.plans} Pläne, ${r.exercises} Übungen${r.records ? `, ${r.records} Datensätze` : ''}${r.warnings.length ? ` – ${r.warnings.length} Hinweise` : ''}`);
            if (r.warnings.length) alert(r.warnings.join('\n'));
          } catch (err) {
            alert(`Import fehlgeschlagen: ${(err as Error).message}`);
          }
        }} />
        <button className="btn" onClick={() => file.current?.click()}>
          <Icon name="upload" /> Datei importieren
        </button>
      </div>
      <p className="muted small">Beim Import werden Einträge zusammengeführt: Bei gleicher ID gewinnt der neuere Stand – es wird nichts gelöscht.</p>
      <div className="row">
        <button className="btn ghost small" onClick={() => confirm('Lernfortschritt (Quiz) zurücksetzen?') && resetProgress()}>
          Lernfortschritt zurücksetzen
        </button>
      </div>
    </section>
  );
}

async function reloadContent() {
  // eigene Übungen neu einlesen
  const { repo } = await import('../../data/db');
  const recs = await repo('exercises').list();
  const custom = recs.map((r) => ({ ...r.exercise, source: 'custom' as const }));
  const st = useContent.getState();
  const all = [...st.builtin, ...custom];
  useContent.setState({ custom, all, byId: new Map(all.map((e) => [e.id, e])) });
}
