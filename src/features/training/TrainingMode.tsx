/**
 * Trainingsmodus (Vollbild, Einhandbedienung): aktueller/nächster Abschnitt groß, Abschnitts-Timer mit Ansagen,
 * Animation, Werkzeuge (Punkte, Teams, Taktiktafel, Musik, Notizen, Anwesenheit) und Abschluss mit Team-RPE.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import type { Exercise, PlanItem, TrainingPlan } from '../../domain/schema';
import { usePlans } from '../../stores/plans';
import { useContent } from '../../stores/content';
import { usePlayers } from '../../stores/players';
import { useSettings } from '../../stores/settings';
import type { TrainingSession } from '../../data/db';
import { t } from '../../i18n';
import { uid } from '../../lib/id';
import { fmt } from '../../lib/timer';
import { keepAwake, enterFullscreen, exitFullscreen } from '../../lib/device';
import { say } from '../../lib/speech';
import { beep, unlockAudio } from '../../lib/audio';
import { Icon, type IconName } from '../../components/Icon';
import { Dialog } from '../../components/Dialog';
import { toast } from '../../components/Toast';
import { useTimer } from '../tools/useTimer';
import { ScoreTool, presetBoards } from '../tools/ScoreTool';
import { TeamsTool } from '../tools/TeamsTool';
import { TacticBoard } from '../tools/TacticBoard';
import { TimerTool } from '../tools/TimerTool';
import { MusicTool } from '../tools/MusicTool';
import { useMusic, type MusicPhase } from '../tools/music';
import { itemTimer } from './itemTimer';
import { beatLevel, useBeat } from '../../lib/beat';
import { AnimationPlayer } from '../viewer/AnimationPlayer';
import { formatMin } from '../library/exerciseText';
import { BLOCK_COLORS } from '../planner/PlanEditor';
import { Notes } from './Notes';
import { activeSession, setActiveSession } from './session';
import './training.css';

type Panel = 'ablauf' | 'punkte' | 'teams' | 'tafel' | 'timer' | 'musik' | 'notizen' | 'anwesenheit';
const PANELS: { id: Panel; label: string; icon: IconName }[] = [
  { id: 'ablauf', label: 'Ablauf', icon: 'planner' },
  { id: 'punkte', label: 'Punkte', icon: 'score' },
  { id: 'teams', label: 'Teams', icon: 'teams' },
  { id: 'tafel', label: 'Tafel', icon: 'board' },
  { id: 'timer', label: 'Timer', icon: 'timer' },
  { id: 'musik', label: 'Musik', icon: 'music' },
  { id: 'notizen', label: 'Notizen', icon: 'note' },
  { id: 'anwesenheit', label: 'Anwesend', icon: 'check' },
];

const MUSIC_PHASE: Partial<Record<NonNullable<PlanItem['block']>, MusicPhase>> = {
  aufwaermen: 'aufwaermen',
  zwischen: 'zwischen',
  athletik: 'zwischen',
  cooldown: 'cooldown',
};

export default function TrainingMode() {
  const { planId } = useParams<{ planId: string }>();
  const [, go] = useLocation();
  const { plans, loaded, saveSession, sessions } = usePlans();
  const { byId, status } = useContent();
  const plan = plans.find((p) => p.id === planId);
  if (!plan) return <div className="empty">{loaded && status !== 'loading' ? 'Plan nicht gefunden.' : 'Lädt …'}</div>;
  if (status !== 'ready') return <div className="empty">Lädt …</div>;
  return <Runner key={plan.id} plan={plan} byId={byId} saveSession={saveSession} sessions={sessions} onExit={() => go('/planer')} />;
}

function Runner({
  plan,
  byId,
  saveSession,
  sessions,
  onExit,
}: {
  plan: TrainingPlan;
  byId: Map<string, Exercise>;
  saveSession: (s: TrainingSession) => Promise<void>;
  sessions: TrainingSession[];
  onExit: () => void;
}) {
  const resume = useRef(activeSession(plan.id));
  const [session, setSession] = useState<TrainingSession>(() => {
    const existing = resume.current && sessions.find((s) => s.id === resume.current!.sessionId);
    if (existing) return existing;
    return {
      id: uid('sess'),
      updatedAt: Date.now(),
      planId: plan.id,
      plan,
      date: new Date().toISOString().slice(0, 10),
      startedAt: Date.now(),
      attendance: [],
      attendanceCount: { women: plan.input.women, men: plan.input.men },
      notes: [],
      doneItems: [],
    };
  });
  const [index, setIndex] = useState(() => Math.min(resume.current?.index ?? 0, plan.items.length - 1));
  const [panel, setPanel] = useState<Panel>('ablauf');
  const [showAnim, setShowAnim] = useState(false);
  const [wrapUp, setWrapUp] = useState(false);
  const [autoMusic, setAutoMusic] = useState(true);
  const [ownHit, setOwnHit] = useState(false);
  const [fs, setFs] = useState(false);
  const usePlayersSetting = useSettings((s) => s.usePlayers);

  const item = plan.items[index];
  const ex = item && byId.get(item.exerciseId);
  const nextItem = plan.items[index + 1];
  const nextEx = nextItem && byId.get(nextItem.exerciseId);
  const variant = ex?.variants.find((v) => v.level === item.variant);

  const onDone = useCallback(() => {
    if (nextEx) setTimeout(() => say(`Als Nächstes: ${nextEx.title}`), 1600);
  }, [nextEx]);
  const tm = useTimer(itemTimer(item, ex), { onDone });

  // Wake Lock
  useEffect(() => {
    void keepAwake(true);
    return () => void keepAwake(false);
  }, []);
  useEffect(() => {
    const fn = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fn);
    return () => document.removeEventListener('fullscreenchange', fn);
  }, []);

  // Abschnitt gewechselt → Timer neu, Zählweise, Musik
  const firstRun = useRef(true);
  useEffect(() => {
    tm.reset(itemTimer(item, ex));
    if (firstRun.current && resume.current?.elapsed) tm.seek(resume.current.elapsed);
    firstRun.current = false;
    if (ex?.scoring) presetBoards(ex.scoring.mode, ex.scoring.target);
    const phase = ex?.category === 'hit' ? 'hit' : item?.block && MUSIC_PHASE[item.block];
    const music = useMusic.getState();
    if (autoMusic) {
      if (phase === 'hit') {
        // eigene HIT-Playlist geht vor, sonst übernimmt der eingebaute Beat mit dem Timer
        void music.playPhase('hit').then((ok) => {
          setOwnHit(ok);
          if (!ok && useMusic.getState().playing) useMusic.getState().stop();
        });
      } else if (phase) void music.playPhase(phase);
      else if (music.playing && music.activePlaylist) music.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Eingebauter Beat: läuft mit dem Timer, ruhig in der Pause, Aufbau kurz vor dem Start
  const bpm = autoMusic && !ownHit ? variant?.bpm : undefined;
  const level = beatLevel(tm.snap.phase, tm.snap.remaining);
  const beatPlaying = useBeat((s) => s.playing);
  const beatOn = !!bpm && tm.running && tm.snap.phase !== 'done';
  useEffect(() => {
    if (!beatOn) return;
    useBeat.getState().start(bpm!, beatLevel(tm.snap.phase, tm.snap.remaining));
    return () => useBeat.getState().stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beatOn, bpm]);
  useEffect(() => {
    if (beatOn) useBeat.getState().setLevel(level);
  }, [beatOn, level]);

  // Session speichern (gedrosselt) + Zeiger
  const sessRef = useRef(session);
  sessRef.current = session;
  useEffect(() => {
    const h = setTimeout(() => void saveSession(session), 500);
    return () => clearTimeout(h);
  }, [session, saveSession]);
  useEffect(() => {
    if (wrapUp && session.endedAt) return;
    setActiveSession(plan.id, { sessionId: session.id, index, elapsed: Math.floor(tm.elapsed) });
  }, [plan.id, session.id, session.endedAt, index, tm.elapsed, wrapUp]);

  const patch = (p: Partial<TrainingSession>) => setSession((s) => ({ ...s, ...p, updatedAt: Date.now() }));

  const goTo = (i: number, markDone = true) => {
    if (i < 0 || i >= plan.items.length) return;
    unlockAudio();
    if (markDone && i > index && item && !session.doneItems.includes(item.uid)) patch({ doneItems: [...session.doneItems, item.uid] });
    setIndex(i);
    beep('switch');
    const e = byId.get(plan.items[i].exerciseId);
    if (e) say(`Wechsel: ${e.title}`);
  };
  const next = () => (index < plan.items.length - 1 ? goTo(index + 1) : setWrapUp(true));
  const skip = () => {
    if (index < plan.items.length - 1) goTo(index + 1, false);
  };

  // Tastatur (Fernbedienung/Presenter): Pfeile, Leertaste
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') next();
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goTo(index - 1, false);
      else if (e.key === ' ' && panel === 'ablauf') {
        e.preventDefault();
        tm.toggle();
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  });

  const elapsedTotal = plan.items.slice(0, index).reduce((a, b) => a + b.durationMin, 0) + tm.elapsed / 60;
  const totalMin = plan.items.reduce((a, b) => a + b.durationMin, 0);
  const remainingSec = tm.snap.phase === 'done' ? 0 : tm.config.mode === 'interval' ? tm.snap.total - tm.elapsed : tm.snap.remaining;

  const finish = async (data: { teamRpe?: number; good?: string; bad?: string }) => {
    const s = { ...sessRef.current, ...data, endedAt: Date.now(), updatedAt: Date.now(), doneItems: item && !sessRef.current.doneItems.includes(item.uid) ? [...sessRef.current.doneItems, item.uid] : sessRef.current.doneItems };
    await saveSession(s);
    setActiveSession(plan.id, null);
    useMusic.getState().stop();
    if (document.fullscreenElement) await exitFullscreen();
    toast('Training gespeichert – in der Historie des Planers.');
    onExit();
  };

  const counts = session.attendanceCount ?? { women: plan.input.women, men: plan.input.men };

  return (
    <div className="tm">
      <header className="tm-top">
        <button className="btn icon" aria-label="Training beenden" onClick={() => setWrapUp(true)}>
          <Icon name="close" />
        </button>
        {/* Fortschritt: Antippen springt zum Abschnitt (gleiche Funktion per Tastatur über Zurück/Weiter) */}
        <div className="tm-progress" role="progressbar" aria-label="Trainingsfortschritt" aria-valuemin={1} aria-valuemax={plan.items.length} aria-valuenow={index + 1} aria-valuetext={`Abschnitt ${index + 1} von ${plan.items.length}`}>
          {plan.items.map((it, i) => (
            <div
              key={it.uid}
              className={`tm-seg${i === index ? ' current' : ''}${session.doneItems.includes(it.uid) ? ' done' : ''}`}
              style={{ flex: it.durationMin, ['--c' as string]: BLOCK_COLORS[it.block ?? 'technik'] }}
              title={`${i + 1}: ${byId.get(it.exerciseId)?.title ?? ''}`}
              onClick={() => goTo(i, false)}
            />
          ))}
        </div>
        <span className="tm-clock num" title="Trainingszeit">
          {Math.floor(elapsedTotal)}′ / {Math.round(totalMin)}′
        </span>
        <button className="btn icon" aria-label={fs ? 'Vollbild beenden' : 'Vollbild'} onClick={() => (fs ? exitFullscreen() : enterFullscreen())}>
          <Icon name={fs ? 'exitfs' : 'fullscreen'} />
        </button>
      </header>

      <div className="tm-body">
        <main className="tm-main">
          {panel === 'ablauf' ? (
            <>
              <section className="tm-current" style={{ ['--c' as string]: BLOCK_COLORS[item?.block ?? 'technik'] }}>
                <div className="tm-label">
                  {index + 1}/{plan.items.length} · {t.block[item?.block ?? 'technik']}
                  {variant && ` · ${t.difficulty[item.variant]}`}
                </div>
                <h1 className="tm-title">{ex?.title ?? 'Unbekannte Übung'}</h1>
                {variant && <div className="tm-variant">{variant.name}</div>}
                {variant && (
                  <ol className="tm-cps">
                    {variant.coachingPoints.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ol>
                )}
                {item?.reason && <p className="reason small">{item.reason}</p>}
                {item?.note && <p className="tm-note">Notiz: {item.note}</p>}
                {variant && (
                  <details className="tm-details">
                    <summary>Ablauf, Regeln &amp; Leitfragen</summary>
                    <p>{variant.description}</p>
                    {variant.constraints.length > 0 && (
                      <ul>
                        {variant.constraints.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    )}
                    {ex && (
                      <>
                        <p>
                          <strong>Leitfragen:</strong> {ex.questions.join(' · ')}
                        </p>
                        <p>
                          <strong>Mixed:</strong> {ex.mixedHints.join(' · ')}
                        </p>
                        <p>
                          <strong>Sicherheit:</strong> {ex.safety.join(' · ')}
                        </p>
                      </>
                    )}
                  </details>
                )}
                {variant && (
                  <button className="btn large" onClick={() => setShowAnim(true)}>
                    <Icon name="play" /> Animation zeigen
                  </button>
                )}
              </section>
              {nextEx && nextItem && (
                <button className="tm-next" onClick={() => goTo(index + 1)}>
                  <span className="muted small">Als Nächstes · {formatMin(nextItem.durationMin)}</span>
                  <strong>{nextEx.title}</strong>
                  <span className="small">{nextEx.variants.find((v) => v.level === nextItem.variant)?.name}</span>
                </button>
              )}
            </>
          ) : (
            <div className="tm-panel">
              {panel === 'punkte' && <ScoreTool compact />}
              {panel === 'teams' && <TeamsTool present={session.attendance.length ? session.attendance : undefined} counts={counts} />}
              {panel === 'tafel' && <TacticBoard />}
              {panel === 'timer' && <TimerTool large />}
              {panel === 'musik' && (
                <div className="stack">
                  <label className="row toggle">
                    <input type="checkbox" checked={autoMusic} onChange={(e) => setAutoMusic(e.target.checked)} />
                    Musik automatisch nach Phase (Aufwärmen, Zwischenübungen/Athletik, HIT mit Beat, Cool-down)
                  </label>
                  <MusicTool compact />
                </div>
              )}
              {panel === 'notizen' && (
                <Notes
                  notes={session.notes}
                  context={ex?.title}
                  onAdd={(text) => patch({ notes: [...session.notes, { t: Date.now(), text, itemUid: item?.uid }] })}
                  onRemove={(i) => patch({ notes: session.notes.filter((_, k) => k !== i) })}
                />
              )}
              {panel === 'anwesenheit' && <Attendance session={session} patch={patch} managed={usePlayersSetting} />}
            </div>
          )}
        </main>

        <aside className={`tm-timer phase-${tm.snap.phase}`} aria-label="Abschnitts-Timer">
          <div className="tm-time num" role="timer" aria-live="off">
            {fmt(tm.config.mode === 'interval' ? tm.snap.remaining : remainingSec)}
          </div>
          {tm.config.mode === 'interval' && (
            <div className="tm-interval">
              {tm.snap.phase === 'rest' ? 'Pause' : tm.snap.phase === 'done' ? 'Fertig' : 'Belastung'} · Runde {tm.snap.round}/{tm.config.rounds}
              {bpm && <div className="muted">{beatPlaying ? '♪ Beat läuft' : 'Beat'} · {bpm} bpm</div>}
            </div>
          )}
          <div className="timer-bar">
            <span style={{ width: `${Math.min(100, (tm.elapsed / Math.max(1, tm.config.mode === 'interval' ? tm.snap.total : tm.config.duration)) * 100)}%` }} />
          </div>
          <div className="tm-controls">
            <button className="btn icon xl" aria-label="Vorheriger Abschnitt" onClick={() => goTo(index - 1, false)} disabled={index === 0}>
              <Icon name="prev" />
            </button>
            <button className="btn primary xl tm-play" onClick={() => {
              unlockAudio();
              tm.toggle();
            }} aria-label={tm.running ? 'Pause' : 'Timer starten'}>
              <Icon name={tm.running ? 'pause' : 'play'} />
            </button>
            <button className="btn icon xl" aria-label={index < plan.items.length - 1 ? 'Nächster Abschnitt' : 'Training abschließen'} onClick={next}>
              <Icon name={index < plan.items.length - 1 ? 'next' : 'check'} />
            </button>
          </div>
          <div className="tm-controls small">
            <button className="btn" onClick={() => tm.config.mode === 'countdown' ? tm.adjust(60) : tm.reset({ ...tm.config, rounds: tm.config.rounds + 1 })} title="Abschnitt verlängern">
              +1 {tm.config.mode === 'countdown' ? 'min' : 'Runde'}
            </button>
            <button className="btn" onClick={() => tm.reset(itemTimer(item, ex))} aria-label="Timer zurücksetzen">
              <Icon name="replay" />
            </button>
            <button className="btn" onClick={skip} disabled={index >= plan.items.length - 1} aria-label="Abschnitt überspringen">
              <Icon name="skip" /> Überspringen
            </button>
          </div>
        </aside>
      </div>

      <nav className="tm-tabs" aria-label="Werkzeuge im Training">
        {PANELS.map((p) => (
          <button key={p.id} aria-pressed={panel === p.id} onClick={() => setPanel(p.id)}>
            <Icon name={p.icon} />
            <span>{p.label}</span>
          </button>
        ))}
      </nav>

      {showAnim && variant && (
        <div className="tm-anim" role="dialog" aria-modal="true" aria-label={`Animation ${ex?.title}`}>
          <AnimationPlayer scene={variant.animation} coachingPoints={variant.coachingPoints} captions={variant.captions} title={`${ex?.title} – ${variant.name}`} large onClose={() => setShowAnim(false)} />
          <button className="btn large tm-anim-close" onClick={() => setShowAnim(false)}>
            <Icon name="close" /> Schließen
          </button>
        </div>
      )}
      {wrapUp && <WrapUp onCancel={() => setWrapUp(false)} onFinish={finish} onDiscard={() => {
        if (!confirm('Training verwerfen, ohne zu speichern?')) return;
        setActiveSession(plan.id, null);
        useMusic.getState().stop();
        onExit();
      }} done={session.doneItems.length} total={plan.items.length} />}
    </div>
  );
}

function Attendance({ session, patch, managed }: { session: TrainingSession; patch: (p: Partial<TrainingSession>) => void; managed: boolean }) {
  const { players, loaded, load } = usePlayers();
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);
  const active = useMemo(() => players.filter((p) => p.active), [players]);
  if (managed && active.length) {
    const present = new Set(session.attendance);
    const set = (ids: string[]) => {
      const w = active.filter((p) => ids.includes(p.id) && p.g === 'f').length;
      patch({ attendance: ids, attendanceCount: { women: w, men: ids.length - w } });
    };
    return (
      <div className="stack">
        <div className="row between">
          <strong>
            Anwesend: {session.attendance.length} ({session.attendanceCount?.women ?? 0} F / {session.attendanceCount?.men ?? 0} M)
          </strong>
          <button className="btn small" onClick={() => set(present.size ? [] : active.map((p) => p.id))}>
            {present.size ? 'Alle abwählen' : 'Alle anwesend'}
          </button>
        </div>
        <div className="attendance-grid">
          {active.map((p) => (
            <button key={p.id} className="chip big" aria-pressed={present.has(p.id)} onClick={() => set(present.has(p.id) ? session.attendance.filter((x) => x !== p.id) : [...session.attendance, p.id])}>
              <span className={`dot${p.g === 'm' ? ' m' : ''}`} /> {p.name}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const c = session.attendanceCount ?? { women: 0, men: 0 };
  return (
    <div className="stack">
      <p className="muted small">Ohne Spielerverwaltung wird nur die Anzahl erfasst (Spielerliste optional unter „Mehr“).</p>
      {(['women', 'men'] as const).map((k) => (
        <div key={k} className="row">
          <span style={{ width: 90 }}>{k === 'women' ? 'Frauen' : 'Männer'}</span>
          <button className="btn icon" aria-label={`${k === 'women' ? 'Frauen' : 'Männer'} weniger`} onClick={() => patch({ attendanceCount: { ...c, [k]: Math.max(0, c[k] - 1) } })}>
            <Icon name="minus" />
          </button>
          <output className="badge-num" style={{ minWidth: 40, textAlign: 'center', fontSize: '1.6rem' }}>
            {c[k]}
          </output>
          <button className="btn icon" aria-label={`${k === 'women' ? 'Frauen' : 'Männer'} mehr`} onClick={() => patch({ attendanceCount: { ...c, [k]: c[k] + 1 } })}>
            <Icon name="plus" />
          </button>
        </div>
      ))}
    </div>
  );
}

function WrapUp({ onCancel, onFinish, onDiscard, done, total }: { onCancel: () => void; onFinish: (d: { teamRpe?: number; good?: string; bad?: string }) => void; onDiscard: () => void; done: number; total: number }) {
  const [rpe, setRpe] = useState<number | undefined>();
  const [good, setGood] = useState('');
  const [bad, setBad] = useState('');
  return (
    <Dialog title="Training abschließen" onClose={onCancel} wide>
      <div className="stack">
        <p className="muted">
          {done} von {total} Abschnitten erledigt.
        </p>
        <div className="field">
          Wie anstrengend war das Training fürs Team? (Session-RPE 0–10)
          <div className="rpe-grid" role="group" aria-label="Team-RPE">
            {Array.from({ length: 11 }, (_, i) => (
              <button key={i} className="btn" aria-pressed={rpe === i} onClick={() => setRpe(i)}>
                {i}
              </button>
            ))}
          </div>
          <span className="muted small">0 = Ruhe · 3 = moderat · 5 = anstrengend · 7 = sehr anstrengend · 10 = maximal</span>
        </div>
        <label className="field">
          Was lief gut?
          <textarea className="input" rows={2} value={good} onChange={(e) => setGood(e.target.value)} />
        </label>
        <label className="field">
          Was nehmen wir mit / was ändern?
          <textarea className="input" rows={2} value={bad} onChange={(e) => setBad(e.target.value)} />
        </label>
        <div className="row">
          <button className="btn primary large" onClick={() => onFinish({ teamRpe: rpe, good: good.trim() || undefined, bad: bad.trim() || undefined })}>
            <Icon name="check" /> Speichern &amp; beenden
          </button>
          <button className="btn" onClick={onCancel}>
            Weiter trainieren
          </button>
          <button className="btn ghost danger" onClick={onDiscard}>
            Verwerfen
          </button>
        </div>
      </div>
    </Dialog>
  );
}
