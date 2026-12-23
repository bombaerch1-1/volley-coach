import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { DIFFICULTIES, type Difficulty } from '../../domain/schema';
import { t } from '../../i18n';
import { useContent } from '../../stores/content';
import { Icon } from '../../components/Icon';
import { AnimationPlayer } from '../viewer/AnimationPlayer';
import { FocusBars } from './ExerciseCard';
import { AddToPlanDialog } from './AddToPlanDialog';
import { formatMin } from './exerciseText';
import { download, makeShare } from '../../data/backup';
import { toast } from '../../components/Toast';
import { useBeat } from '../../lib/beat';
import { unlockAudio } from '../../lib/audio';
import { useMusic } from '../tools/music';
import { duplicateExercise } from '../editor/duplicate';

export default function ExerciseDetail() {
  const { id } = useParams<{ id: string }>();
  const { byId, status, favorites, toggleFavorite, deleteCustom, saveCustom } = useContent();
  const [, go] = useLocation();
  const [level, setLevel] = useState<Difficulty>('leicht');
  const [adding, setAdding] = useState(false);
  const ex = byId.get(id);
  if (!ex) return <div className="empty">{status === 'ready' ? 'Übung nicht gefunden.' : 'Lädt …'}</div>;
  const v = ex.variants.find((x) => x.level === level) ?? ex.variants[0];
  const fav = favorites.has(ex.id);

  const duplicate = async () => {
    const copy = duplicateExercise(ex);
    await saveCustom(copy);
    toast('Kopie angelegt');
    go(`/uebungen/${copy.id}/bearbeiten`);
  };

  return (
    <div className="page-inner">
      <div className="row" style={{ marginBottom: 8 }}>
        <Link href="/uebungen" className="btn ghost small">
          ← {t.nav.library}
        </Link>
      </div>
      <div className="page-head">
        <h1>{ex.title}</h1>
        <button className="btn icon" aria-pressed={fav} aria-label={fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} onClick={() => toggleFavorite(ex.id)}>
          <Icon name="star" />
        </button>
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> {t.library.addToPlan}
        </button>
        {ex.source === 'custom' ? (
          <>
            <Link href={`/uebungen/${ex.id}/bearbeiten`} className="btn">
              <Icon name="edit" /> {t.common.edit}
            </Link>
            <button className="btn" onClick={() => download(`uebung-${ex.id}.json`, makeShare([], [ex]))}>
              <Icon name="download" /> {t.common.export}
            </button>
            <button
              className="btn danger"
              onClick={async () => {
                if (!confirm(`Übung „${ex.title}“ löschen?`)) return;
                await deleteCustom(ex.id);
                go('/uebungen');
              }}
            >
              <Icon name="trash" />
            </button>
          </>
        ) : (
          <button className="btn" onClick={duplicate}>
            <Icon name="copy" /> {t.common.duplicate}
          </button>
        )}
      </div>
      <p className="muted" style={{ maxWidth: 820 }}>
        {ex.summary}
      </p>
      <div className="row" style={{ marginBottom: 16 }}>
        <span className="chip green">{t.category[ex.category]}</span>
        {ex.levels.map((l) => (
          <span key={l} className="chip">
            {t.level[l]}
          </span>
        ))}
        {ex.tags.map((tag) => (
          <span key={tag} className="chip">
            #{tag}
          </span>
        ))}
      </div>

      <div className="detail-grid">
        <section className="stack">
          <div className="tabs" role="tablist" aria-label="Schwierigkeitsvariante">
            {DIFFICULTIES.map((d) => (
              <button key={d} role="tab" aria-selected={level === d} onClick={() => setLevel(d)}>
                {t.difficulty[d]}: {ex.variants.find((x) => x.level === d)?.name}
              </button>
            ))}
          </div>
          <AnimationPlayer scene={v.animation} coachingPoints={v.coachingPoints} captions={v.captions} title={`${ex.title} – ${v.name}`} />
          {v.bpm && <BeatButton key={v.level} bpm={v.bpm} />}
          <div className="card flat">
            <h2>{v.name}</h2>
            <p>{v.description}</p>
            {v.constraints.length > 0 && (
              <>
                <h3>{t.library.constraints}</h3>
                <ul className="bullets">
                  {v.constraints.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
            <h3>{t.library.coaching}</h3>
            <ol className="bullets coaching">
              {v.coachingPoints.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ol>
            <div className="grid cols-2">
              <div>
                <h3>↑ {t.library.progression}</h3>
                <p>{v.progression}</p>
              </div>
              <div>
                <h3>↓ {t.library.regression}</h3>
                <p>{v.regression}</p>
              </div>
            </div>
          </div>
        </section>

        <aside className="stack">
          <div className="card flat">
            <div className="kpi-grid">
              <div className="kpi">
                <b>{formatMin(v.durationMin ?? ex.durationMin)}</b>
                <span>Dauer</span>
              </div>
              <div className="kpi">
                <b>
                  {ex.players.min}–{ex.players.max}
                </b>
                <span>{t.common.players}</span>
              </div>
              <div className="kpi">
                <b>{v.intensity ?? ex.intensity}</b>
                <span>{t.library.intensity}</span>
              </div>
              <div className="kpi">
                <b>{ex.contactsPerMin}</b>
                <span>{t.library.contacts}</span>
              </div>
              <div className="kpi">
                <b>{ex.waitPct} %</b>
                <span>{t.library.waiting}</span>
              </div>
              <div className="kpi">
                <b>{ex.courts}</b>
                <span>{t.common.courts}</span>
              </div>
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>
              Charakter: {t.character[ex.character]}
              {ex.material.length > 0 && <> · Material: {ex.material.map((m) => t.material[m]).join(', ')}</>}
              {(v.interval ?? ex.interval) && (
                <>
                  {' '}
                  · Intervall {(v.interval ?? ex.interval)!.work}/{(v.interval ?? ex.interval)!.rest} s × {(v.interval ?? ex.interval)!.rounds}
                </>
              )}
              {v.bpm && <> · Beat {v.bpm} Schläge/min</>}
              {ex.scoring && <> · Zählweise: {ex.scoring.note ?? ex.scoring.mode}</>}
            </p>
            <FocusBars ex={ex} />
            <p className="small muted" style={{ marginTop: 6 }}>
              {ex.focus
                .slice()
                .sort((a, b) => b.weight - a.weight)
                .map((f) => `${t.focus[f.focus]} ${'●'.repeat(f.weight)}`)
                .join(' · ')}
            </p>
          </div>
          <div className="card flat">
            <h3>{t.library.goal}</h3>
            <p>{ex.goal}</p>
            <h3>{t.library.why}</h3>
            <p>{ex.rationale}</p>
          </div>
          <div className="card flat">
            <h3>{t.library.errors}</h3>
            <ul className="list-plain stack">
              {ex.errors.map((e) => (
                <li key={e.error}>
                  <b>✗ {e.error}</b>
                  <br />
                  <span>→ {e.correction}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card flat">
            <h3>{t.library.questions}</h3>
            <ul className="bullets">
              {ex.questions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <h3>{t.library.mixed}</h3>
            <ul className="bullets">
              {ex.mixedHints.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <h3>{t.library.safety}</h3>
            <ul className="bullets">
              {ex.safety.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
      {adding && <AddToPlanDialog ex={ex} variant={level} onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Hörprobe des eingebauten Beats im Tempo der Variante */
function BeatButton({ bpm }: { bpm: number }) {
  const playing = useBeat((s) => s.playing);
  useEffect(() => () => useBeat.getState().stop(), []);
  return (
    <button
      className="btn"
      aria-pressed={playing}
      onClick={() => {
        const beat = useBeat.getState();
        if (playing) return beat.stop();
        useMusic.getState().stop();
        unlockAudio();
        beat.start(bpm);
      }}
    >
      <Icon name={playing ? 'pause' : 'play'} /> EDM-Beat {bpm} bpm {playing ? 'stoppen' : 'anhören'}
    </button>
  );
}
