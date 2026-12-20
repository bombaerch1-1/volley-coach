/**
 * Plan-Editor: Eckdaten + Schwerpunkt-Regler → Generator; danach Abschnitte per Drag & Drop
 * umsortieren, tauschen, Variante/Dauer ändern. Zeitbudget und Belastungskurve live.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DIFFICULTIES, LEVELS, MATERIALS, SEASON_PHASES, type Exercise, type PlanInput, type PlanItem, type TrainingPlan } from '../../domain/schema';
import { t } from '../../i18n';
import { useContent } from '../../stores/content';
import { usePlans } from '../../stores/plans';
import { useSettings } from '../../stores/settings';
import {
  BASIC_MATERIAL,
  PLAN_FOCI,
  alternatives,
  blankInput,
  fits,
  focusMinutes,
  generatePlan,
  itemIntensity,
  loadCurve,
  loadSummary,
  neglectedFoci,
  newPlan,
  totalMinutes,
  variantForLevel,
} from '../../planner/generator';
import { normalize100, setFocusShare } from '../../planner/focus';
import { Icon } from '../../components/Icon';
import { Dialog } from '../../components/Dialog';
import { toast } from '../../components/Toast';
import { uid } from '../../lib/id';
import { matches } from '../../lib/search';
import { searchText, FOCUS_COLORS, formatMin } from '../library/exerciseText';
import { download, makeShare } from '../../data/backup';
import { copyPlan } from './PlannerPage';

export const BLOCK_COLORS: Record<NonNullable<PlanItem['block']>, string> = {
  aufwaermen: '#f59e0b',
  technik: '#15803d',
  spielform: '#2563eb',
  abschluss: '#7c3aed',
  zwischen: '#dc2626',
  cooldown: '#0891b2',
  athletik: '#be185d',
};

const BLOCK_FOR_CATEGORY: Record<Exercise['category'], NonNullable<PlanItem['block']>> = {
  aufwaermen: 'aufwaermen',
  technik: 'technik',
  komplex: 'technik',
  spielform: 'spielform',
  athletik: 'athletik',
  zwischenuebung: 'zwischen',
  cooldown: 'cooldown',
};

const DURATIONS = [60, 75, 90, 105, 120];

export default function PlanEditor() {
  const { id } = useParams<{ id: string }>();
  const [, go] = useLocation();
  const { plans, loaded, savePlan, sessions } = usePlans();
  const { all, byId, templates, status } = useContent();
  const level = useSettings((s) => s.defaultLevel);
  const [plan, setPlan] = useState<TrainingPlan | null>(null);
  const [showInput, setShowInput] = useState(false);
  const [swap, setSwap] = useState<PlanItem | null>(null);
  const [adding, setAdding] = useState(false);
  const seed = useRef(Date.now() % 100000);
  const dirty = useRef(false);
  const loadedFor = useRef<string | null>(null);

  const neglected = useMemo(() => neglectedFoci(sessions.slice(0, 4).map((s) => s.plan), byId), [sessions, byId]);

  // Plan laden bzw. anlegen
  useEffect(() => {
    if (!loaded) return;
    if (loadedFor.current === id || (plan && plan.id === id)) return;
    loadedFor.current = id;
    if (id === 'neu') {
      const p = newPlan(blankInput(level), []);
      setPlan(p);
      setShowInput(true);
      return;
    }
    const found = plans.find((p) => p.id === id);
    if (found) {
      setPlan(structuredClone(found));
      setShowInput(found.items.length === 0);
      return;
    }
    const tpl = templates.find((p) => p.id === id);
    if (!tpl && status !== 'ready') loadedFor.current = null; // Vorlagen noch nicht geladen
    if (tpl) {
      void savePlan(copyPlan(tpl)).then((c) => go(`/planer/${c.id}`, { replace: true }));
    }
  }, [id, loaded, plans, templates, status, level, plan, savePlan, go]);

  // automatisch speichern
  useEffect(() => {
    if (!plan || !dirty.current) return;
    const h = setTimeout(async () => {
      dirty.current = false;
      await savePlan(plan);
      if (id === 'neu') go(`/planer/${plan.id}`, { replace: true });
    }, 400);
    return () => clearTimeout(h);
  }, [plan, savePlan, id, go]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (!plan) return <div className="empty">{loaded && status === 'ready' && id !== 'neu' ? 'Plan nicht gefunden.' : 'Lädt …'}</div>;

  const update = (patch: Partial<TrainingPlan>) => {
    dirty.current = true;
    setPlan((p) => (p ? { ...p, ...patch } : p));
  };
  const setInput = (patch: Partial<PlanInput>) => update({ input: { ...plan.input, ...patch } });
  const setItems = (items: PlanItem[]) => update({ items });
  const setItem = (uidv: string, patch: Partial<PlanItem>) => setItems(plan.items.map((i) => (i.uid === uidv ? { ...i, ...patch } : i)));

  const generate = () => {
    seed.current = (seed.current * 7919 + 13) % 1000003;
    const items = generatePlan(plan.input, all, { seed: seed.current, neglected });
    if (!items.length) {
      toast('Keine passenden Übungen gefunden – Material oder Personenzahl prüfen.');
      return;
    }
    update({ items });
    setShowInput(false);
    toast(`Plan mit ${items.length} Abschnitten erstellt`);
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = plan.items.findIndex((i) => i.uid === e.active.id);
    const to = plan.items.findIndex((i) => i.uid === e.over!.id);
    setItems(arrayMove(plan.items, from, to));
  };

  const total = totalMinutes(plan.items);
  const diff = Math.round((total - plan.input.durationMin) * 10) / 10;
  const curve = loadCurve(plan.items, byId);
  const summary = loadSummary(curve);
  const usedCustom = plan.items.map((i) => byId.get(i.exerciseId)).filter((e): e is Exercise => !!e && e.source === 'custom');

  let clock = 0;
  return (
    <div className="page-inner stack">
      <div className="page-head">
        <Link href="/planer" className="btn icon ghost" aria-label="Zurück zur Übersicht">
          <Icon name="prev" />
        </Link>
        <h1>
          <label className="sr-only" htmlFor="plan-title">
            Titel
          </label>
          <input id="plan-title" className="input title-input" value={plan.title} onChange={(e) => update({ title: e.target.value })} />
        </h1>
        {plan.isTemplate && <span className="chip green">Vorlage</span>}
      </div>

      <div className="row">
        <Link href={`/training/${plan.id}`} className={`btn primary${plan.items.length ? '' : ' disabled'}`} aria-disabled={!plan.items.length} onClick={(e) => !plan.items.length && e.preventDefault()}>
          <Icon name="play" /> Training starten
        </Link>
        <button className="btn" onClick={() => setShowInput((v) => !v)} aria-expanded={showInput}>
          <Icon name="wand" /> {showInput ? 'Eckdaten ausblenden' : 'Eckdaten & Generator'}
        </button>
        <Link href={`/planer/${plan.id}/druck`} className="btn">
          <Icon name="print" /> Drucken / PDF
        </Link>
        <button className="btn" onClick={async () => {
          const c = await savePlan(copyPlan(plan, { title: `${plan.title} (Kopie)` }));
          go(`/planer/${c.id}`);
          toast('Plan dupliziert');
        }}>
          <Icon name="copy" /> Duplizieren
        </button>
        <button className="btn" aria-pressed={plan.isTemplate} onClick={() => {
          update({ isTemplate: !plan.isTemplate });
          toast(plan.isTemplate ? 'Keine Vorlage mehr' : 'Als Vorlage gespeichert');
        }}>
          <Icon name="star" /> Als Vorlage
        </button>
        <button className="btn" onClick={() => download(`${plan.title.replace(/[^\wäöüß-]+/gi, '_')}.volleyplan.json`, makeShare([plan], usedCustom))}>
          <Icon name="download" /> Teilen (Datei)
        </button>
      </div>

      {showInput && <InputPanel input={plan.input} setInput={setInput} onGenerate={generate} hasItems={plan.items.length > 0} neglected={neglected} />}

      <div className="plan-layout">
        <section className="stack">
          <div className={`budget ${Math.abs(diff) > 0.01 ? 'off' : 'ok'}`} role="status" aria-live="polite">
            <div className="budget-bar">
              {plan.items.map((it) => (
                <span key={it.uid} style={{ flex: it.durationMin, background: BLOCK_COLORS[it.block ?? 'technik'] }} title={`${byId.get(it.exerciseId)?.title ?? it.exerciseId}: ${formatMin(it.durationMin)}`} />
              ))}
              {diff < 0 && <span style={{ flex: -diff }} className="budget-free" />}
            </div>
            <div className="row between">
              <strong>
                {formatMin(total).replace(" min", "")} von {plan.input.durationMin} min
              </strong>
              <span>{diff === 0 ? 'Zeitbudget passt' : diff > 0 ? `${formatMin(diff)} zu viel` : `${formatMin(-diff)} frei`}</span>
              {diff !== 0 && plan.items.length > 0 && (
                <button className="btn small" onClick={() => setItems(stretchTo(plan.items, plan.input.durationMin))}>
                  Zeiten anpassen
                </button>
              )}
            </div>
          </div>

          {plan.items.length === 0 && (
            <div className="empty">
              Noch keine Abschnitte. Eckdaten eingeben und <strong>„Plan erstellen“</strong> drücken – oder Übungen einzeln hinzufügen.
            </div>
          )}

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={plan.items.map((i) => i.uid)} strategy={verticalListSortingStrategy}>
              <ol className="plan-items">
                {plan.items.map((it, idx) => {
                  const start = clock;
                  clock += it.durationMin;
                  return (
                    <ItemRow
                      key={it.uid}
                      item={it}
                      index={idx}
                      count={plan.items.length}
                      start={start}
                      ex={byId.get(it.exerciseId)}
                      onChange={(patch) => setItem(it.uid, patch)}
                      onRemove={() => setItems(plan.items.filter((x) => x.uid !== it.uid))}
                      onSwap={() => setSwap(it)}
                      onMove={(dir) => setItems(arrayMove(plan.items, idx, idx + dir))}
                    />
                  );
                })}
              </ol>
            </SortableContext>
          </DndContext>
          <button className="btn" onClick={() => setAdding(true)}>
            <Icon name="plus" /> Übung hinzufügen
          </button>
          <label className="field">
            Ziel / Notiz für die Einheit
            <textarea className="input" rows={2} value={plan.input.goal ?? ''} onChange={(e) => setInput({ goal: e.target.value })} placeholder="z. B. Annahme Richtung Position 2/3 stabilisieren" />
          </label>
        </section>

        <aside className="stack">
          <div className="card stack">
            <h2 className="h3">Belastungskurve</h2>
            <LoadChart items={plan.items} byId={byId} />
            <div className="kpi-grid small">
              <div className="kpi">
                <span className="muted">Ø RPE</span>
                <strong>{summary.avg}</strong>
              </div>
              <div className="kpi">
                <span className="muted">Spitze</span>
                <strong>{summary.peak}</strong>
              </div>
              <div className="kpi">
                <span className="muted">Last (min×RPE)</span>
                <strong>{summary.load}</strong>
              </div>
            </div>
            <p className="muted small">Geplante Intensität je Abschnitt (RPE 1–10, Variante berücksichtigt). Nach dem Training wird die Team-RPE in der Historie gespeichert.</p>
          </div>
          <FocusCompare items={plan.items} byId={byId} target={plan.input.focus} />
        </aside>
      </div>

      {swap && (
        <ExercisePicker
          title="Übung tauschen"
          suggestions={alternatives(swap, plan.input, all)}
          input={plan.input}
          onClose={() => setSwap(null)}
          onPick={(ex) => {
            setItem(swap.uid, { exerciseId: ex.id, variant: variantForLevel(ex, plan.input.level), reason: undefined });
            setSwap(null);
          }}
        />
      )}
      {adding && (
        <ExercisePicker
          title="Übung hinzufügen"
          input={plan.input}
          onClose={() => setAdding(false)}
          onPick={(ex) => {
            const variant = variantForLevel(ex, plan.input.level);
            const item: PlanItem = { uid: uid('i'), exerciseId: ex.id, variant, durationMin: ex.variants.find((v) => v.level === variant)?.durationMin ?? ex.durationMin, block: BLOCK_FOR_CATEGORY[ex.category] };
            const items = [...plan.items];
            const cd = items.findIndex((i) => i.block === 'cooldown');
            if (cd >= 0 && item.block !== 'cooldown') items.splice(cd, 0, item);
            else items.push(item);
            setItems(items);
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

/** Zeiten proportional strecken/stauchen (Zwischenübungen bleiben), auf 0,5 min runden */
function stretchTo(items: PlanItem[], total: number): PlanItem[] {
  const fixed = items.filter((i) => i.block === 'zwischen').reduce((a, b) => a + b.durationMin, 0);
  const flex = items.filter((i) => i.block !== 'zwischen');
  const flexSum = flex.reduce((a, b) => a + b.durationMin, 0) || 1;
  const f = (total - fixed) / flexSum;
  const out = items.map((i) => (i.block === 'zwischen' ? i : { ...i, durationMin: Math.max(1, Math.round(i.durationMin * f)) }));
  const rest = Math.round((total - totalMinutes(out)) * 2) / 2;
  const longest = out.reduce((best, i, k) => (i.block !== 'zwischen' && i.durationMin > out[best].durationMin ? k : best), out.findIndex((i) => i.block !== 'zwischen'));
  if (longest >= 0 && rest) out[longest] = { ...out[longest], durationMin: Math.max(1, out[longest].durationMin + rest) };
  return out;
}

function InputPanel({ input, setInput, onGenerate, hasItems, neglected }: { input: PlanInput; setInput: (p: Partial<PlanInput>) => void; onGenerate: () => void; hasItems: boolean; neglected: string[] }) {
  const focus = normalizeIfNeeded(input.focus);
  const toggleMat = (m: (typeof MATERIALS)[number]) => setInput({ material: input.material.includes(m) ? input.material.filter((x) => x !== m) : [...input.material, m] });
  return (
    <section className="card stack input-panel" aria-label="Eckdaten">
      <div className="input-grid">
        <label className="field">
          Datum
          <input type="date" className="input" value={input.date} onChange={(e) => setInput({ date: e.target.value })} />
        </label>
        <label className="field">
          Dauer (min)
          <select className="input" value={input.durationMin} onChange={(e) => setInput({ durationMin: Number(e.target.value) })}>
            {[...new Set([...DURATIONS, input.durationMin])].sort((a, b) => a - b).map((d) => (
              <option key={d} value={d}>
                {d} min
              </option>
            ))}
          </select>
        </label>
        <Stepper label="Frauen" value={input.women} min={0} max={30} onChange={(v) => setInput({ women: v })} />
        <Stepper label="Männer" value={input.men} min={0} max={30} onChange={(v) => setInput({ men: v })} />
        <div className="field">
          Felder
          <div className="segmented" role="group" aria-label="Felder">
            {[1, 2].map((c) => (
              <button key={c} aria-pressed={input.courts === c} onClick={() => setInput({ courts: c })}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          Saisonphase
          <select className="input" value={input.seasonPhase ?? ''} onChange={(e) => setInput({ seasonPhase: (e.target.value || undefined) as PlanInput['seasonPhase'] })}>
            <option value="">–</option>
            {SEASON_PHASES.map((s) => (
              <option key={s} value={s}>
                {t.season[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="field">
        Niveau
        <div className="segmented" role="group" aria-label="Niveau">
          {LEVELS.map((l) => (
            <button key={l} aria-pressed={input.level === l} onClick={() => setInput({ level: l })}>
              {t.level[l]}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        Vorhandenes Material <span className="muted small">(Bälle, Netz, Hütchen, Leibchen, Stoppuhr werden immer vorausgesetzt; Zielfelder lassen sich mit Hütchen markieren)</span>
        <div className="chips">
          {MATERIALS.filter((m) => !BASIC_MATERIAL.includes(m)).map((m) => (
            <button key={m} className="chip" aria-pressed={input.material.includes(m)} onClick={() => toggleMat(m)}>
              {t.material[m]}
            </button>
          ))}
        </div>
      </div>
      <fieldset className="focus-sliders">
        <legend>
          Schwerpunkte <span className="muted small">(Summe immer 100 %)</span>
        </legend>
        {PLAN_FOCI.map((f) => (
          <label key={f} className="focus-slider">
            <span className="focus-name">
              <span className="dot" style={{ background: FOCUS_COLORS[f] }} /> {t.focus[f]}
              {neglected.includes(f) && <span className="chip warn">zuletzt zu kurz</span>}
            </span>
            <input type="range" min={0} max={100} step={5} value={focus[f] ?? 0} onChange={(e) => setInput({ focus: setFocusShare(focus, f, Number(e.target.value), PLAN_FOCI) })} />
            <output>{focus[f] ?? 0} %</output>
          </label>
        ))}
        <div className="row">
          <button className="btn small" onClick={() => setInput({ focus: blankInput().focus })}>
            Ausgewogen
          </button>
          {neglected.length > 0 && (
            <button className="btn small" onClick={() => {
              let f2 = focus;
              for (const n of neglected) f2 = setFocusShare(f2, n, (f2[n] ?? 0) + 10, PLAN_FOCI);
              setInput({ focus: f2 });
            }}>
              Vernachlässigte stärker gewichten
            </button>
          )}
        </div>
      </fieldset>
      <label className="row toggle">
        <input type="checkbox" checked={input.playPracticePlay} onChange={(e) => setInput({ playPracticePlay: e.target.checked })} />
        <span>
          Play–Practice–Play <span className="muted small">(mit einer Spielform beginnen, dann gezielt üben, dann wieder spielen)</span>
        </span>
      </label>
      <div className="row">
        <button className="btn primary large" onClick={() => {
          if (hasItems && !confirm('Vorhandene Abschnitte ersetzen?')) return;
          onGenerate();
        }}>
          <Icon name="wand" /> {hasItems ? 'Neu erstellen' : 'Plan erstellen'}
        </button>
        <span className="muted small">Aufbau: Aufwärmen (RAMP) → Technik/Komplex → Spielformen mit steigender Komplexität → Abschlussspiel → Cool-down. Kreislauf-Zwischenübungen werden bei langen ruhigen Phasen automatisch eingefügt.</span>
      </div>
    </section>
  );
}

function normalizeIfNeeded(f: Record<string, number>) {
  const sum = PLAN_FOCI.reduce((a, k) => a + (f[k] ?? 0), 0);
  return sum === 100 ? f : normalize100(f, PLAN_FOCI);
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="field">
      {label}
      <div className="stepper">
        <button className="btn icon" aria-label={`${label} weniger`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>
          <Icon name="minus" />
        </button>
        <output aria-live="polite" aria-label={label}>
          {value}
        </output>
        <button className="btn icon" aria-label={`${label} mehr`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}

function ItemRow({
  item,
  index,
  count,
  start,
  ex,
  onChange,
  onRemove,
  onSwap,
  onMove,
}: {
  item: PlanItem;
  index: number;
  count: number;
  start: number;
  ex?: Exercise;
  onChange: (p: Partial<PlanItem>) => void;
  onRemove: () => void;
  onSwap: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.uid });
  const [noteOpen, setNoteOpen] = useState(!!item.note);
  const step = item.block === 'zwischen' ? 0.5 : 1;
  const block = item.block ?? 'technik';
  const variant = ex?.variants.find((v) => v.level === item.variant);
  return (
    <li ref={setNodeRef} className={`plan-item${isDragging ? ' dragging' : ''}`} style={{ transform: CSS.Transform.toString(transform), transition, borderLeftColor: BLOCK_COLORS[block] }}>
      <button className="drag-handle" aria-label={`${ex?.title ?? 'Abschnitt'} verschieben (Leertaste, dann Pfeiltasten)`} {...attributes} {...listeners}>
        <Icon name="drag" />
      </button>
      <div className="plan-item-main">
        <div className="row between">
          <span className="muted small num">
            {formatClock(start)} · {t.block[block]}
          </span>
          <span className="row" style={{ gap: 2 }}>
            <button className="btn icon ghost small" aria-label="Nach oben" disabled={index === 0} onClick={() => onMove(-1)}>
              ↑
            </button>
            <button className="btn icon ghost small" aria-label="Nach unten" disabled={index === count - 1} onClick={() => onMove(1)}>
              ↓
            </button>
          </span>
        </div>
        {ex ? (
          <Link href={`/uebungen/${ex.id}`} className="plan-item-title">
            {ex.title}
          </Link>
        ) : (
          <span className="plan-item-title">Unbekannte Übung ({item.exerciseId})</span>
        )}
        {variant && <div className="small muted">{variant.name} · RPE {ex ? itemIntensity(ex, item.variant) : '–'}</div>}
        {item.reason && (
          <div className="reason small">
            <Icon name="info" size={16} /> {item.reason}
          </div>
        )}
        <div className="row plan-item-controls">
          <div className="segmented small" role="group" aria-label="Variante">
            {DIFFICULTIES.map((d) => (
              <button key={d} aria-pressed={item.variant === d} onClick={() => onChange({ variant: d })}>
                {t.difficulty[d]}
              </button>
            ))}
          </div>
          <div className="stepper small">
            <button className="btn icon" aria-label="Kürzer" onClick={() => onChange({ durationMin: Math.max(step, item.durationMin - step) })}>
              <Icon name="minus" />
            </button>
            <output aria-label="Dauer">{formatMin(item.durationMin)}</output>
            <button className="btn icon" aria-label="Länger" onClick={() => onChange({ durationMin: item.durationMin + step })}>
              <Icon name="plus" />
            </button>
          </div>
          <button className="btn small" onClick={onSwap}>
            <Icon name="swap" /> Tauschen
          </button>
          <button className="btn small ghost" onClick={() => setNoteOpen((v) => !v)} aria-expanded={noteOpen}>
            <Icon name="note" /> Notiz
          </button>
          <button className="btn icon ghost small" aria-label="Entfernen" onClick={onRemove}>
            <Icon name="trash" />
          </button>
        </div>
        {noteOpen && <input className="input" placeholder="Notiz zu diesem Abschnitt" value={item.note ?? ''} onChange={(e) => onChange({ note: e.target.value || undefined })} aria-label="Notiz" />}
      </div>
    </li>
  );
}

const formatClock = (min: number) => `${Math.floor(min)}:${String(Math.round((min % 1) * 60)).padStart(2, '0')}`;

export function LoadChart({ items, byId, height = 110 }: { items: PlanItem[]; byId: Map<string, Exercise>; height?: number }) {
  const pts = loadCurve(items, byId);
  const total = Math.max(1, pts.length ? pts[pts.length - 1].t1 : 1);
  const W = 300;
  const H = 100;
  const x = (m: number) => (m / total) * W;
  const y = (r: number) => H - r * 10;
  const line = pts.map((p) => `M ${x(p.t0)} ${y(p.rpe)} L ${x(p.t1)} ${y(p.rpe)}`).join(' ');
  return (
    <svg viewBox={`0 -4 ${W} ${H + 18}`} style={{ width: '100%', height }} role="img" aria-label={`Belastungskurve: ${pts.map((p) => `RPE ${p.rpe}`).join(', ')}`}>
      {[2, 4, 6, 8].map((r) => (
        <g key={r}>
          <line x1={0} x2={W} y1={y(r)} y2={y(r)} stroke="currentColor" strokeOpacity={0.12} />
          <text x={2} y={y(r) - 2} fontSize={7} fill="currentColor" opacity={0.5}>
            {r}
          </text>
        </g>
      ))}
      {pts.map((p, i) => (
        <rect key={p.uid} x={x(p.t0) + 0.5} width={Math.max(0.5, x(p.t1) - x(p.t0) - 1)} y={y(p.rpe)} height={p.rpe * 10} fill={BLOCK_COLORS[items[i].block ?? 'technik']} opacity={0.35} />
      ))}
      <path d={line} stroke="currentColor" strokeWidth={2} fill="none" />
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <text key={f} x={Math.min(W - 12, x(f * total))} y={H + 12} fontSize={8} fill="currentColor" opacity={0.7}>
          {Math.round(f * total)}′
        </text>
      ))}
    </svg>
  );
}

function FocusCompare({ items, byId, target }: { items: PlanItem[]; byId: Map<string, Exercise>; target: Record<string, number> }) {
  const mins = focusMinutes(items, byId);
  const total = Object.values(mins).reduce((a, b) => a + b, 0) || 1;
  const tgt = normalizeIfNeeded(target);
  return (
    <div className="card stack">
      <h2 className="h3">Schwerpunkte: Ziel vs. Plan</h2>
      <ul className="list-plain focus-compare">
        {PLAN_FOCI.map((f) => {
          const pct = Math.round(((mins[f] ?? 0) / total) * 100);
          return (
            <li key={f}>
              <span className="small">{t.focus[f]}</span>
              <span className="fc-bars" role="img" aria-label={`Ziel ${tgt[f] ?? 0} %, Plan ${pct} %`}>
                <span className="fc-target" style={{ width: `${tgt[f] ?? 0}%` }} />
                <span className="fc-actual" style={{ width: `${pct}%`, background: FOCUS_COLORS[f] }} />
              </span>
              <span className="small num">{pct} %</span>
            </li>
          );
        })}
      </ul>
      <p className="muted small">Grauer Balken = Ziel, farbiger Balken = Anteil im Plan (Minuten gewichtet nach Schwerpunkt der Übungen; Aufwärmen und Cool-down zählen mit).</p>
    </div>
  );
}

export function ExercisePicker({
  title,
  suggestions,
  input,
  onPick,
  onClose,
}: {
  title: string;
  suggestions?: Exercise[];
  input: PlanInput;
  onPick: (ex: Exercise) => void;
  onClose: () => void;
}) {
  const all = useContent((s) => s.all);
  const [q, setQ] = useState('');
  const [onlyFit, setOnlyFit] = useState(true);
  const list = useMemo(
    () =>
      all
        .filter((e) => !onlyFit || fits(e, input))
        .filter((e) => !q || matches(searchText(e), q))
        .slice(0, 60),
    [all, q, onlyFit, input],
  );
  const Row = ({ e }: { e: Exercise }) => (
    <li>
      <button className="pick-row" onClick={() => onPick(e)}>
        <span className="pick-title">{e.title}</span>
        <span className="muted small">
          {t.category[e.category]} · {formatMin(e.durationMin)} · {e.players.min}–{e.players.max} P. · RPE {e.intensity}
        </span>
      </button>
    </li>
  );
  return (
    <Dialog title={title} onClose={onClose} wide>
      <div className="stack">
        {suggestions && suggestions.length > 0 && !q && (
          <>
            <h3 className="h4">Passende Alternativen</h3>
            <ul className="list-plain pick-list">
              {suggestions.map((e) => (
                <Row key={e.id} e={e} />
              ))}
            </ul>
            <h3 className="h4">Oder suchen</h3>
          </>
        )}
        <div className="row">
          <input className="input" style={{ flex: 1 }} type="search" placeholder="Titel, Schwerpunkt, Stichwort …" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Übung suchen" autoFocus />
          <label className="row small">
            <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> nur passende
          </label>
        </div>
        <ul className="list-plain pick-list">
          {list.map((e) => (
            <Row key={e.id} e={e} />
          ))}
          {!list.length && <li className="muted">Keine Treffer.</li>}
        </ul>
      </div>
    </Dialog>
  );
}
