/**
 * Eigene Übungen anlegen/bearbeiten. Eingebaute Übungen werden beim Bearbeiten automatisch dupliziert.
 * Prüfung live über dieselben Regeln wie der Inhalts-Validator (checkExercise, validateScene).
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { CATEGORIES, DIFFICULTIES, FOCI, LEVELS, MATERIALS, Exercise as ExerciseSchema, type Exercise, type Variant } from '../../domain/schema';
import { checkExercise } from '../../domain/checks';
import { useContent } from '../../stores/content';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';
import { toast } from '../../components/Toast';
import { duplicateExercise } from './duplicate';
import { AnimationEditor } from './AnimationEditor';
import { uid } from '../../lib/id';

function blankScene(step = 0): Variant['animation'] {
  // je Stufe leicht unterschiedliche Grundszene (Validator verlangt drei verschiedene Animationen)
  return {
    view: 'full',
    actors: [
      { id: 'T', team: 'C', g: 'x', label: 'T', pos: [2, 4] },
      { id: 'A1', team: 'A', g: 'f', label: '1', pos: [-1.5, 6] },
      { id: 'A2', team: 'A', g: 'm', label: '2', pos: [1.5, 6] },
    ],
    objects: [],
    moves: step > 0 ? [{ a: 'A1', t: 0.3, to: [-1.5 + step, 6 - step * 0.5], style: 'shuffle' }] : [],
    touches: [
      { t: 0.5, a: 'T', act: 'toss' },
      { t: 1.8, a: 'A1', act: 'pass' },
      { t: 3.4, a: 'A2', act: 'catch' },
    ],
    poses: [],
    cues: [{ t: 1.6, d: 2.5, cp: 0, a: 'A1' }],
    marks: [],
  };
}

function blankExercise(): Exercise {
  const v = (level: Variant['level'], name: string): Variant => ({
    level,
    name,
    description: 'Ablauf und Organisation beschreiben: Wer steht wo, was passiert, wie wird gewechselt?',
    progression: 'Was wird gegenüber der leichteren Stufe schwieriger?',
    regression: 'Wie lässt sich die Variante vereinfachen?',
    constraints: [],
    coachingPoints: ['Ball zur Zielzone spielen (externer Fokus)'],
    animation: blankScene(['leicht', 'mittel', 'schwer'].indexOf(level)),
  });
  return {
    id: `eigen-${uid().slice(0, 8)}`,
    source: 'custom',
    title: 'Neue Übung',
    summary: 'Kurzbeschreibung in einem Satz.',
    goal: 'Was sollen die Spielerinnen und Spieler danach besser können?',
    rationale: 'Warum ist die Übung so aufgebaut? (z. B. spielnah, viele Kontakte, Entscheidung)',
    category: 'technik',
    focus: [{ focus: 'annahme', weight: 3 }],
    levels: ['freizeit'],
    durationMin: 10,
    players: { min: 4, max: 12 },
    courts: 1,
    material: ['baelle', 'netz'],
    intensity: 5,
    character: 'dynamisch',
    contactsPerMin: 4,
    waitPct: 20,
    errors: [{ error: 'Typischer Fehler', correction: 'Korrektur mit externem Fokus' }],
    questions: ['Leitfrage an die Gruppe?'],
    mixedHints: ['Hinweis für gemischte Gruppen (Netz 2,35 m).'],
    safety: ['Sicherheitshinweis (z. B. Bälle im Feld wegräumen).'],
    tags: [],
    variants: [v('leicht', 'Leichte Variante'), v('mittel', 'Mittlere Variante'), v('schwer', 'Schwere Variante')],
  };
}

export default function ExerciseEditor() {
  const params = useParams<{ id?: string }>();
  const [, go] = useLocation();
  const { byId, saveCustom, status } = useContent();
  const [ex, setEx] = useState<Exercise | null>(null);
  const [vi, setVi] = useState(0);
  const [section, setSection] = useState<'basis' | 'didaktik' | 'varianten'>('basis');

  useEffect(() => {
    if (status !== 'ready' || ex) return;
    if (!params.id) {
      setEx(blankExercise());
      return;
    }
    const src = byId.get(params.id);
    if (!src) return;
    setEx(src.source === 'custom' ? structuredClone(src) : duplicateExercise(src));
    if (src.source !== 'custom') toast('Eingebaute Übung – du bearbeitest eine Kopie.');
  }, [status, params.id, byId, ex]);

  const issues = useMemo(() => {
    if (!ex) return [];
    const parsed = ExerciseSchema.safeParse(ex);
    const schemaIssues = parsed.success ? [] : parsed.error.issues.slice(0, 8).map((i) => ({ level: 'error' as const, where: i.path.join('.'), message: i.message }));
    return [...schemaIssues, ...(parsed.success ? checkExercise(parsed.data) : [])];
  }, [ex]);

  if (!ex) return <div className="empty">{status === 'ready' && params.id ? 'Übung nicht gefunden.' : 'Lädt …'}</div>;
  const errors = issues.filter((i) => i.level === 'error');
  const set = (patch: Partial<Exercise>) => setEx({ ...ex, ...patch });
  const v = ex.variants[vi];
  const setV = (patch: Partial<Variant>) => set({ variants: ex.variants.map((x, i) => (i === vi ? { ...x, ...patch } : x)) });

  const save = async () => {
    const parsed = ExerciseSchema.safeParse(ex);
    if (!parsed.success || errors.length) {
      toast('Bitte erst die markierten Fehler beheben.');
      return;
    }
    await saveCustom(parsed.data);
    toast('Übung gespeichert');
    go(`/uebungen/${ex.id}`);
  };

  return (
    <div className="page-inner stack">
      <div className="page-head">
        <button className="btn icon ghost" aria-label="Zurück" onClick={() => history.back()}>
          <Icon name="prev" />
        </button>
        <h1>{params.id ? 'Übung bearbeiten' : 'Neue Übung'}</h1>
        <button className="btn primary" onClick={save} disabled={errors.length > 0}>
          <Icon name="check" /> Speichern
        </button>
      </div>
      {issues.length > 0 && (
        <div className={`notice ${errors.length ? 'warn' : ''} small`} role="status">
          <strong>{errors.length ? `${errors.length} Fehler` : 'Hinweise'}:</strong>
          <ul className="list-plain">
            {issues.slice(0, 8).map((i, k) => (
              <li key={k}>
                {i.level === 'error' ? '✖' : '⚠'} {i.where && <code>{i.where}</code>} {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="tabs" role="tablist">
        {(
          [
            ['basis', 'Grunddaten'],
            ['didaktik', 'Didaktik & Sicherheit'],
            ['varianten', 'Varianten & Animation'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={section === k} onClick={() => setSection(k)}>
            {l}
          </button>
        ))}
      </div>

      {section === 'basis' && (
        <section className="card stack">
          <Text label="Titel" value={ex.title} max={70} onChange={(title) => set({ title })} />
          <Text label="Kurzbeschreibung" value={ex.summary} max={240} area onChange={(summary) => set({ summary })} />
          <Text label="Ziel" value={ex.goal} area onChange={(goal) => set({ goal })} />
          <Text label="Begründung (Trainingswissenschaft)" value={ex.rationale} area onChange={(rationale) => set({ rationale })} />
          <div className="input-grid">
            <label className="field">
              Kategorie
              <select className="input" value={ex.category} onChange={(e) => set({ category: e.target.value as Exercise['category'] })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.category[c]}
                  </option>
                ))}
              </select>
            </label>
            <Num label="Dauer (min)" value={ex.durationMin} step={0.5} min={0.5} max={45} onChange={(durationMin) => set({ durationMin })} />
            <Num label="Personen min" value={ex.players.min} min={1} max={30} onChange={(min) => set({ players: { ...ex.players, min } })} />
            <Num label="Personen max" value={ex.players.max} min={1} max={30} onChange={(max) => set({ players: { ...ex.players, max } })} />
            <Num label="Felder" value={ex.courts} min={0} max={2} onChange={(courts) => set({ courts })} />
            <Num label="Intensität (RPE 1–10)" value={ex.intensity} min={1} max={10} onChange={(intensity) => set({ intensity })} />
            <Num label="Ballkontakte/Pers./min" value={ex.contactsPerMin} min={0} max={30} step={0.5} onChange={(contactsPerMin) => set({ contactsPerMin })} />
            <Num label="Wartezeit (%)" value={ex.waitPct} min={0} max={100} step={5} onChange={(waitPct) => set({ waitPct })} />
            <label className="field">
              Charakter
              <select className="input" value={ex.character} onChange={(e) => set({ character: e.target.value as Exercise['character'] })}>
                <option value="dynamisch">dynamisch</option>
                <option value="statisch">statisch</option>
              </select>
            </label>
          </div>
          <div className="field">
            Niveaus
            <div className="chips">
              {LEVELS.map((l) => (
                <button key={l} className="chip" aria-pressed={ex.levels.includes(l)} onClick={() => set({ levels: ex.levels.includes(l) ? ex.levels.filter((x) => x !== l) : [...ex.levels, l] })}>
                  {t.level[l]}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            Schwerpunkte (Gewicht 0–3)
            <div className="focus-weights">
              {FOCI.map((f) => {
                const w = ex.focus.find((x) => x.focus === f)?.weight ?? 0;
                return (
                  <div key={f} className="row">
                    <span style={{ width: 150 }}>{t.focus[f]}</span>
                    <div className="segmented small" role="group" aria-label={`Gewicht ${t.focus[f]}`}>
                      {[0, 1, 2, 3].map((n) => (
                        <button key={n} aria-pressed={w === n} onClick={() => set({ focus: n === 0 ? ex.focus.filter((x) => x.focus !== f) : [...ex.focus.filter((x) => x.focus !== f), { focus: f, weight: n }] })}>
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="field">
            Material
            <div className="chips">
              {MATERIALS.map((m) => (
                <button key={m} className="chip" aria-pressed={ex.material.includes(m)} onClick={() => set({ material: ex.material.includes(m) ? ex.material.filter((x) => x !== m) : [...ex.material, m] })}>
                  {t.material[m]}
                </button>
              ))}
            </div>
          </div>
          <Text label="Stichwörter (durch Komma getrennt)" value={ex.tags.join(', ')} onChange={(s) => set({ tags: s.split(',').map((x) => x.trim()).filter(Boolean) })} />
          <div className="input-grid">
            <label className="field">
              Intervall (optional)
              <select className="input" value={ex.interval ? 'ja' : ''} onChange={(e) => set({ interval: e.target.value ? { work: 30, rest: 15, rounds: 3 } : undefined })}>
                <option value="">kein Intervall</option>
                <option value="ja">Belastung/Pause</option>
              </select>
            </label>
            {ex.interval && (
              <>
                <Num label="Belastung (s)" value={ex.interval.work} min={5} max={600} onChange={(work) => set({ interval: { ...ex.interval!, work } })} />
                <Num label="Pause (s)" value={ex.interval.rest} min={0} max={600} onChange={(rest) => set({ interval: { ...ex.interval!, rest } })} />
                <Num label="Runden" value={ex.interval.rounds} min={1} max={30} onChange={(rounds) => set({ interval: { ...ex.interval!, rounds } })} />
              </>
            )}
            <label className="field">
              Zählweise (optional)
              <select className="input" value={ex.scoring?.mode ?? ''} onChange={(e) => set({ scoring: e.target.value ? { ...ex.scoring, mode: e.target.value as NonNullable<Exercise['scoring']>['mode'] } : undefined })}>
                <option value="">–</option>
                <option value="rally">Rallye-Punkte</option>
                <option value="bonus">mit Bonuspunkten</option>
                <option value="wash">Wash (2 Ballwechsel)</option>
                <option value="action">Punkt nur nach Aktion</option>
                <option value="time">auf Zeit</option>
              </select>
            </label>
            {ex.scoring && <Num label="Bis Punkte" value={ex.scoring.target ?? 15} min={1} max={50} onChange={(target) => set({ scoring: { ...ex.scoring!, target } })} />}
          </div>
          {ex.scoring && <Text label="Hinweis zur Zählweise" value={ex.scoring.note ?? ''} onChange={(note) => set({ scoring: { ...ex.scoring!, note: note || undefined } })} />}
        </section>
      )}

      {section === 'didaktik' && (
        <section className="card stack">
          <div className="field">
            Fehlerbilder &amp; Korrekturen
            {ex.errors.map((e, i) => (
              <div key={i} className="row">
                <input className="input" style={{ flex: 1, minWidth: 180 }} value={e.error} aria-label="Fehler" onChange={(x) => set({ errors: ex.errors.map((y, k) => (k === i ? { ...y, error: x.target.value } : y)) })} />
                <input className="input" style={{ flex: 1, minWidth: 180 }} value={e.correction} aria-label="Korrektur" onChange={(x) => set({ errors: ex.errors.map((y, k) => (k === i ? { ...y, correction: x.target.value } : y)) })} />
                <button className="btn icon ghost small" aria-label="Entfernen" disabled={ex.errors.length <= 1} onClick={() => set({ errors: ex.errors.filter((_, k) => k !== i) })}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
            <button className="btn small" onClick={() => set({ errors: [...ex.errors, { error: '', correction: '' }] })}>
              + Fehlerbild
            </button>
          </div>
          <ListEdit label="Leitfragen" items={ex.questions} onChange={(questions) => set({ questions })} />
          <ListEdit label="Hinweise für Mixed" items={ex.mixedHints} onChange={(mixedHints) => set({ mixedHints })} />
          <ListEdit label="Sicherheit" items={ex.safety} onChange={(safety) => set({ safety })} />
        </section>
      )}

      {section === 'varianten' && (
        <section className="stack">
          <div className="tabs" role="tablist" aria-label="Variante">
            {DIFFICULTIES.map((d, i) => (
              <button key={d} role="tab" aria-selected={vi === i} onClick={() => setVi(i)}>
                {t.difficulty[d]}
              </button>
            ))}
          </div>
          <div className="card stack">
            <Text label="Name der Variante" value={v.name} max={60} onChange={(name) => setV({ name })} />
            <Text label="Ablauf & Organisation" value={v.description} area onChange={(description) => setV({ description })} />
            <div className="grid cols-2">
              <Text label="Progression (schwerer machen)" value={v.progression} area onChange={(progression) => setV({ progression })} />
              <Text label="Regression (leichter machen)" value={v.regression} area onChange={(regression) => setV({ regression })} />
            </div>
            <ListEdit label="Regeln / Constraints" items={v.constraints} min={0} onChange={(constraints) => setV({ constraints })} />
            <ListEdit label="Coaching-Punkte (max. 3, externer Fokus)" items={v.coachingPoints} max={3} onChange={(coachingPoints) => setV({ coachingPoints, captions: keepCaptions(v.coachingPoints, v.captions, coachingPoints) })} />
            <div className="field">
              Kurzform für die Leiste unter der Animation (max. 40 Zeichen; leer = voller Text)
              {v.coachingPoints.map((cp, i) => (
                <input key={i} className="input" maxLength={40} value={v.captions?.[i] ?? ''} placeholder={cp.slice(0, 40)} aria-label={`Kurzform zu Coaching-Punkt ${i + 1}`} onChange={(e) => setV({ captions: v.coachingPoints.map((_, k) => (k === i ? e.target.value : v.captions?.[k] ?? '')) })} />
              ))}
            </div>
            <div className="input-grid">
              <Num label="Dauer abweichend (min)" value={v.durationMin ?? 0} min={0} max={45} step={0.5} onChange={(n) => setV({ durationMin: n || undefined })} />
              <Num label="Beat (Schläge/min, 0 = aus)" value={v.bpm ?? 0} min={0} max={180} onChange={(n) => setV({ bpm: n ? Math.max(80, Math.min(180, n)) : undefined })} />
              <Num label="RPE abweichend" value={v.intensity ?? 0} min={0} max={10} onChange={(n) => setV({ intensity: n || undefined })} />
            </div>
            <div className="input-grid">
              <label className="field">
                Intervall dieser Variante
                <select className="input" value={v.interval ? 'ja' : ''} onChange={(e) => setV({ interval: e.target.value ? (ex.interval ?? { work: 30, rest: 30, rounds: 6 }) : undefined })}>
                  <option value="">wie Übung</option>
                  <option value="ja">abweichend</option>
                </select>
              </label>
              {v.interval && (
                <>
                  <Num label="Belastung (s)" value={v.interval.work} min={5} max={600} onChange={(work) => setV({ interval: { ...v.interval!, work } })} />
                  <Num label="Pause (s)" value={v.interval.rest} min={0} max={600} onChange={(rest) => setV({ interval: { ...v.interval!, rest } })} />
                  <Num label="Runden" value={v.interval.rounds} min={1} max={30} onChange={(rounds) => setV({ interval: { ...v.interval!, rounds } })} />
                </>
              )}
            </div>
            <div className="row">
              {vi > 0 && (
                <button className="btn small" onClick={() => setV({ animation: structuredClone(ex.variants[vi - 1].animation) })}>
                  Animation von „{t.difficulty[DIFFICULTIES[vi - 1]]}“ übernehmen
                </button>
              )}
            </div>
          </div>
          <h2 className="h3">Animation „{v.name}“</h2>
          <AnimationEditor key={vi} scene={v.animation} coachingPoints={v.coachingPoints} captions={v.captions} onChange={(animation) => setV({ animation })} />
        </section>
      )}
    </div>
  );
}

function Text({ label, value, onChange, area, max }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; max?: number }) {
  return (
    <label className="field">
      {label}
      {area ? <textarea className="input" rows={3} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} /> : <input className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );
}

function Num({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number }) {
  return (
    <label className="field">
      {label}
      <input className="input num" type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value))))} />
    </label>
  );
}

/** Kurzformen beim Hinzufügen, Löschen und Ändern von Coaching-Punkten mitführen */
function keepCaptions(before: string[], captions: string[] | undefined, after: string[]) {
  if (!captions) return undefined;
  return after.map((cp, i) => captions[before.indexOf(cp)] ?? (before.length === after.length ? captions[i] : undefined) ?? '');
}

function ListEdit({ label, items, onChange, min = 1, max = 10 }: { label: string; items: string[]; onChange: (v: string[]) => void; min?: number; max?: number }) {
  return (
    <div className="field">
      {label}
      {items.map((s, i) => (
        <div key={i} className="row">
          <input className="input" style={{ flex: 1 }} value={s} aria-label={`${label} ${i + 1}`} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))} />
          <button className="btn icon ghost small" aria-label="Entfernen" disabled={items.length <= min} onClick={() => onChange(items.filter((_, k) => k !== i))}>
            <Icon name="trash" size={16} />
          </button>
        </div>
      ))}
      {items.length < max && (
        <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => onChange([...items, ''])}>
          + hinzufügen
        </button>
      )}
    </div>
  );
}
