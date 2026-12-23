import { useEffect, useRef, useState } from 'react';
import { PHASE_LABEL, useMusic, type MusicPhase } from './music';
import { unlockAudio } from '../../lib/audio';
import { BPM_MAX, BPM_MIN, useBeat } from '../../lib/beat';
import { useSettings } from '../../stores/settings';
import { Icon } from '../../components/Icon';
import { toast } from '../../components/Toast';

/** Musik: lokale Dateien importieren, Playlists den Trainingsphasen zuordnen, abspielen. */
export function MusicTool({ compact }: { compact?: boolean }) {
  const m = useMusic();
  const musicVolume = useSettings((s) => s.musicVolume);
  const file = useRef<HTMLInputElement>(null);
  const [newName, setNewName] = useState('');
  const [newPhase, setNewPhase] = useState<MusicPhase>('aufwaermen');

  useEffect(() => {
    if (!m.loaded) void m.load();
  }, [m]);

  return (
    <div className="stack">
      <div className="card music-now">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="muted small">Läuft gerade</div>
          <div className="music-title">{m.currentName ?? '—'}</div>
        </div>
        <button className="btn icon" onClick={m.toggle} aria-label={m.playing ? 'Pause' : 'Abspielen'} disabled={!m.currentName}>
          <Icon name={m.playing ? 'pause' : 'play'} />
        </button>
        <button className="btn icon" onClick={() => void m.next()} aria-label="Nächster Titel" disabled={!m.queue.length}>
          <Icon name="next" />
        </button>
        <label className="row music-vol">
          <Icon name="volume" />
          <input type="range" min={0} max={1} step={0.05} value={musicVolume} aria-label="Musiklautstärke" onChange={(e) => useSettings.setState({ musicVolume: Number(e.target.value) })} />
        </label>
      </div>
      <p className="muted small">Bei Timer-Signalen und Sprachansagen wird die Musik automatisch leiser. Dateien bleiben nur auf diesem Gerät.</p>

      <BeatCard />

      <section className="stack">
        <h3>Playlists</h3>
        {m.playlists.length === 0 && <p className="muted">Noch keine Playlist. Lege unten eine an und ordne sie einer Phase zu – im Trainingsmodus startet sie dann automatisch.</p>}
        {m.playlists.map((p) => (
          <div key={p.id} className="card stack" style={{ gap: 8 }}>
            <div className="row">
              <strong style={{ flex: 1 }}>{p.name}</strong>
              <select className="input" style={{ width: 'auto' }} value={p.phase} aria-label="Phase" onChange={(e) => void m.savePlaylist({ ...p, phase: e.target.value as MusicPhase, updatedAt: Date.now() })}>
                {Object.entries(PHASE_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button className="btn" onClick={() => void m.playPlaylist(p.id)} disabled={!p.trackIds.length}>
                <Icon name="play" /> Abspielen
              </button>
              <button className="btn icon ghost" aria-label={`Playlist ${p.name} löschen`} onClick={() => void m.deletePlaylist(p.id)}>
                <Icon name="trash" />
              </button>
            </div>
            {!compact && (
              <div className="chips">
                {m.tracks.map((t) => {
                  const on = p.trackIds.includes(t.id);
                  return (
                    <button key={t.id} className="chip" aria-pressed={on} onClick={() => void m.savePlaylist({ ...p, updatedAt: Date.now(), trackIds: on ? p.trackIds.filter((x) => x !== t.id) : [...p.trackIds, t.id] })}>
                      {t.name}
                    </button>
                  );
                })}
                {!m.tracks.length && <span className="muted small">Erst Titel importieren.</span>}
              </div>
            )}
          </div>
        ))}
        {!compact && (
          <div className="row">
            <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Name der Playlist" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Name der neuen Playlist" />
            <select className="input" style={{ width: 'auto' }} value={newPhase} onChange={(e) => setNewPhase(e.target.value as MusicPhase)} aria-label="Phase der neuen Playlist">
              {Object.entries(PHASE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button className="btn" onClick={async () => {
              await m.createPlaylist(newName.trim() || PHASE_LABEL[newPhase], newPhase);
              setNewName('');
            }}>
              <Icon name="plus" /> Playlist anlegen
            </button>
          </div>
        )}
      </section>

      {!compact && (
        <section className="stack">
          <div className="row">
            <h3 style={{ flex: 1 }}>Titel ({m.tracks.length})</h3>
            <input ref={file} type="file" accept="audio/*" multiple hidden onChange={async (e) => {
              if (!e.target.files) return;
              const n = await m.importFiles(e.target.files);
              toast(`${n} Titel importiert`);
              e.target.value = '';
            }} />
            <button className="btn primary" onClick={() => file.current?.click()}>
              <Icon name="upload" /> Audiodateien importieren
            </button>
          </div>
          <ul className="list-plain">
            {m.tracks.map((t) => (
              <li key={t.id} className="row">
                <button className="btn icon ghost" aria-label={`${t.name} abspielen`} onClick={() => void m.playTrack(t.id)}>
                  <Icon name="play" />
                </button>
                <span style={{ flex: 1 }}>{t.name}</span>
                <button className="btn icon ghost" aria-label={`${t.name} löschen`} onClick={() => void m.removeTrack(t.id)}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Eingebauter Beat: im Code erzeugt, läuft offline und ohne importierte Titel */
function BeatCard() {
  const b = useBeat();
  return (
    <section className="card stack" style={{ gap: 8 }} aria-label="Eingebauter EDM-Beat">
      <div className="row">
        <strong style={{ flex: 1 }}>Eingebauter EDM-Beat</strong>
        <button
          className="btn"
          onClick={() => {
            if (b.playing) b.stop();
            else {
              useMusic.getState().stop();
              unlockAudio();
              b.start(b.bpm);
            }
          }}
        >
          <Icon name={b.playing ? 'pause' : 'play'} /> {b.playing ? 'Beat stoppen' : 'Beat starten'}
        </button>
      </div>
      <label className="row">
        <span className="num" style={{ minWidth: 76 }}>
          {b.bpm} bpm
        </span>
        <input type="range" min={BPM_MIN} max={BPM_MAX} step={1} value={b.bpm} aria-label="Tempo des Beats in Schlägen pro Minute" style={{ flex: 1 }} onChange={(e) => b.setBpm(Number(e.target.value))} />
      </label>
      <p className="muted small">Startet bei HIT-Übungen mit dem Timer: volle Energie in der Belastung, ruhig in der Pause. Eigene Titel gehen vor, sobald eine Playlist der Phase „HIT / Power Jumping“ zugeordnet ist.</p>
    </section>
  );
}
