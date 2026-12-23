/**
 * 2D-Keyframe-Editor für Animationen. Zeitleiste setzen, Spieler ziehen (= Laufweg ab diesem Zeitpunkt),
 * Ballkontakte per Antippen setzen, Ziel per Klick. Die 3D-Vorschau aktualisiert sich automatisch.
 */
import { useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { MOVE_STYLES, OBJECT_KINDS, POSES, TOUCH_ACTS, type MoveStyle, type PoseName, type Scene, type SceneActor, type SceneObject, type TouchAct, type Vec2 } from '../../domain/schema';
import { actorPaths, ballPath, compileScene, evaluate } from '../../engine/timeline';
import { validateScene } from '../../engine/validate';
import { DEFAULT_FLIGHT } from '../../engine/constants';
import { Court2D, PlayerMarker, toCourt } from '../court/Court2D';
import { AnimationPlayer } from '../viewer/AnimationPlayer';
import { t } from '../../i18n';
import { Icon } from '../../components/Icon';

type Tool = 'move' | 'touch' | 'target' | 'object';
const r1 = (n: number) => Math.round(n * 10) / 10;
const OBJ_COLOR: Record<string, string> = { cone: '#f97316', target: '#22c55e', mat: '#60a5fa', softmat: '#1d4ed8', hoop: '#eab308', box: '#a16207', ballcart: '#52525b', zone: '#facc15', line: '#f8fafc', ladder: '#f8fafc', bench: '#92400e', band: '#ef4444' };

export function AnimationEditor({ scene, onChange, coachingPoints, captions }: { scene: Scene; onChange: (s: Scene) => void; coachingPoints: string[]; captions?: string[] }) {
  const [time, setTime] = useState(0);
  const [tool, setTool] = useState<Tool>('move');
  const [act, setAct] = useState<TouchAct>('pass');
  const [style, setStyle] = useState<MoveStyle>('run');
  const [objKind, setObjKind] = useState<(typeof OBJECT_KINDS)[number]>('cone');
  const [initial, setInitial] = useState(true);
  const [drag, setDrag] = useState<{ id: string; pos: Vec2 } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [json, setJson] = useState<string | null>(null);
  const [jsonErr, setJsonErr] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const compiled = useMemo(() => {
    try {
      return compileScene(scene);
    } catch {
      return null;
    }
  }, [scene]);
  const frame = compiled ? evaluate(compiled, time) : null;
  const issues = useMemo(() => {
    try {
      return validateScene(scene);
    } catch (e) {
      return [{ level: 'error' as const, message: (e as Error).message }];
    }
  }, [scene]);
  const paths = compiled ? actorPaths(compiled) : [];
  const balls = compiled ? compiled.balls.map((b) => ballPath(compiled, b.id)) : [];
  const duration = compiled?.duration ?? 6;

  const set = (patch: Partial<Scene>) => onChange({ ...scene, ...patch });
  const pt = (e: RPE) => toCourt(svg.current!, e.clientX, e.clientY, 'vertical');
  const actorAt = (id: string): Vec2 => {
    const a = frame?.actors.find((x) => x.id === id);
    return a ? [r1(a.x), r1(a.y)] : scene.actors.find((x) => x.id === id)!.pos;
  };

  const commitMove = (id: string, to: Vec2) => {
    if (initial || time === 0) {
      set({ actors: scene.actors.map((a) => (a.id === id ? { ...a, pos: to } : a)) });
      return;
    }
    const tt = r1(time);
    const others = scene.moves.filter((m) => !(m.a === id && Math.abs(m.t - tt) < 0.05));
    set({ moves: [...others, { a: id, t: tt, to, style }].sort((a, b) => a.t - b.t) });
  };

  const onActorDown = (id: string) => (e: RPE<SVGGElement>) => {
    e.stopPropagation();
    setSelected(id);
    if (tool === 'touch') {
      const tt = r1(time);
      const touches = [...scene.touches.filter((x) => !(x.a === id && Math.abs(x.t - tt) < 0.05)), { t: tt, a: id, act }].sort((a, b) => a.t - b.t);
      set({ touches });
      setTime(Math.min(110, r1(tt + (DEFAULT_FLIGHT[act] ?? 1))));
      return;
    }
    if (tool !== 'move') return;
    svg.current?.setPointerCapture?.(e.pointerId);
    setDrag({ id, pos: actorAt(id) });
  };
  const onDown = (e: RPE<SVGSVGElement>) => {
    const p = pt(e);
    if (tool === 'target') {
      const before = scene.touches.filter((x) => x.t <= time + 0.05);
      const last = before[before.length - 1] ?? scene.touches[scene.touches.length - 1];
      if (!last) return;
      set({ touches: scene.touches.map((x) => (x === last ? { ...x, to: p } : x)) });
    } else if (tool === 'object') {
      const rectKinds = ['zone', 'mat', 'softmat', 'target', 'ladder'];
      const lineKinds = ['line', 'band'];
      const o: SceneObject = rectKinds.includes(objKind)
        ? { kind: objKind, rect: [r1(p[0] - 1), r1(p[1] - 1), r1(p[0] + 1), r1(p[1] + 1)], color: objKind === 'zone' ? 'yellow' : undefined }
        : lineKinds.includes(objKind)
          ? { kind: objKind, from: [r1(p[0] - 1.5), p[1]], to: [r1(p[0] + 1.5), p[1]] }
          : { kind: objKind, pos: p };
      set({ objects: [...scene.objects, o] });
    }
  };
  const onMove = (e: RPE<SVGSVGElement>) => {
    if (drag) setDrag({ ...drag, pos: pt(e) });
  };
  const onUp = () => {
    if (drag) commitMove(drag.id, drag.pos);
    setDrag(null);
  };

  const addActor = (team: SceneActor['team']) => {
    const n = scene.actors.filter((a) => a.team === team).length + 1;
    let id = `${team}${n}`;
    while (scene.actors.some((a) => a.id === id)) id += 'x';
    const pos: Vec2 = team === 'A' ? [0, 5] : team === 'B' ? [0, -5] : [5.5, 1];
    set({ actors: [...scene.actors, { id: id.slice(0, 8), team, g: team === 'C' ? 'x' : 'f', label: team === 'C' ? 'T' : String(n), pos }] });
  };
  const removeActor = (id: string) =>
    set({
      actors: scene.actors.filter((a) => a.id !== id),
      moves: scene.moves.filter((m) => m.a !== id),
      touches: scene.touches.filter((x) => x.a !== id),
      poses: scene.poses.filter((x) => x.a !== id),
    });
  const updActor = (id: string, patch: Partial<SceneActor>) => set({ actors: scene.actors.map((a) => (a.id === id ? { ...a, ...patch } : a)) });

  type Ev = { kind: 'move' | 'touch' | 'pose' | 'cue'; i: number; t: number; label: string };
  const events: Ev[] = [
    ...scene.moves.map((m, i) => ({ kind: 'move' as const, i, t: m.t, label: `${m.a} ${t.moveStyle[m.style ?? 'run']} → (${m.to.join(' / ')})${m.d ? `, ${m.d} s` : ''}` })),
    ...scene.touches.map((x, i) => ({ kind: 'touch' as const, i, t: x.t, label: `${x.a}: ${t.touchAct[x.act]}${x.to ? ` → (${x.to.join(' / ')})` : ''}` })),
    ...scene.poses.map((x, i) => ({ kind: 'pose' as const, i, t: x.t, label: `${x.a}: ${t.pose[x.pose]} ${x.d} s${x.reps ? ` × ${x.reps}` : ''}` })),
    ...scene.cues.map((x, i) => ({ kind: 'cue' as const, i, t: x.t, label: `Hinweis: ${x.text ?? (x.cp !== undefined ? coachingPoints[x.cp] ?? `CP ${x.cp + 1}` : '')}` })),
  ].sort((a, b) => a.t - b.t);
  const listKey = { move: 'moves', touch: 'touches', pose: 'poses', cue: 'cues' } as const;
  const setEvTime = (ev: Ev, v: number) => {
    const k = listKey[ev.kind];
    const arr = [...(scene[k] as { t: number }[])];
    arr[ev.i] = { ...arr[ev.i], t: Math.max(0, r1(v)) };
    set({ [k]: arr } as Partial<Scene>);
  };
  const delEv = (ev: Ev) => {
    const k = listKey[ev.kind];
    set({ [k]: (scene[k] as unknown[]).filter((_, i) => i !== ev.i) } as Partial<Scene>);
  };

  return (
    <div className="anim-editor">
      <div className="anim-edit-grid">
        <div className="stack">
          <div className="toolbar">
            <div className="segmented" role="group" aria-label="Werkzeug">
              {(
                [
                  ['move', 'Laufen'],
                  ['touch', 'Ballkontakt'],
                  ['target', 'Ballziel'],
                  ['object', 'Objekt'],
                ] as const
              ).map(([k, l]) => (
                <button key={k} aria-pressed={tool === k} onClick={() => setTool(k)}>
                  {l}
                </button>
              ))}
            </div>
            {tool === 'move' && (
              <>
                <label className="row small">
                  <input type="checkbox" checked={initial} onChange={(e) => setInitial(e.target.checked)} /> Startaufstellung
                </label>
                {!initial && (
                  <select className="input" style={{ width: 'auto' }} value={style} onChange={(e) => setStyle(e.target.value as MoveStyle)} aria-label="Laufstil">
                    {MOVE_STYLES.map((m) => (
                      <option key={m} value={m}>
                        {t.moveStyle[m]}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
            {tool === 'touch' && (
              <select className="input" style={{ width: 'auto' }} value={act} onChange={(e) => setAct(e.target.value as TouchAct)} aria-label="Ballaktion">
                {TOUCH_ACTS.map((a) => (
                  <option key={a} value={a}>
                    {t.touchAct[a]}
                  </option>
                ))}
              </select>
            )}
            {tool === 'object' && (
              <select className="input" style={{ width: 'auto' }} value={objKind} onChange={(e) => setObjKind(e.target.value as typeof objKind)} aria-label="Objekt">
                {OBJECT_KINDS.map((o) => (
                  <option key={o} value={o}>
                    {t.objectKind[o]}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="muted small">
            {tool === 'move' && (initial ? 'Spieler ziehen = Startposition festlegen.' : 'Zeitpunkt wählen, dann Spieler an das Ziel ziehen – er läuft ab diesem Zeitpunkt dorthin.')}
            {tool === 'touch' && 'Zeitpunkt wählen, dann Spieler antippen: er spielt den Ball. Der Ball fliegt automatisch zum nächsten Kontakt; die Zeitleiste springt um eine typische Flugzeit weiter.'}
            {tool === 'target' && 'Aufs Feld tippen: Landepunkt des letzten Kontakts vor dem aktuellen Zeitpunkt (nötig beim letzten Ballkontakt).'}
            {tool === 'object' && 'Aufs Feld tippen, um das Objekt zu platzieren.'}
          </p>
          <div className="anim-court">
            <Court2D ref={svg} orientation="vertical" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} title="Animations-Editor">
              {scene.objects.map((o, i) => (
                <g key={i} onDoubleClick={() => set({ objects: scene.objects.filter((_, k) => k !== i) })}>
                  {o.rect && <rect x={Math.min(o.rect[0], o.rect[2])} y={Math.min(o.rect[1], o.rect[3])} width={Math.abs(o.rect[2] - o.rect[0])} height={Math.abs(o.rect[3] - o.rect[1])} fill={OBJ_COLOR[o.kind]} opacity={0.35} />}
                  {o.pos && <circle cx={o.pos[0]} cy={o.pos[1]} r={o.kind === 'box' ? 0.45 : 0.22} fill={OBJ_COLOR[o.kind]} />}
                  {o.from && o.to && <line x1={o.from[0]} y1={o.from[1]} x2={o.to[0]} y2={o.to[1]} stroke={OBJ_COLOR[o.kind]} strokeWidth={0.08} />}
                </g>
              ))}
              {paths.map((p) => (
                <polyline key={p.id} points={p.points.map((q) => q.join(',')).join(' ')} fill="none" stroke="#111827" strokeOpacity={0.45} strokeWidth={0.06} strokeDasharray="0.25 0.15" />
              ))}
              {balls.map((b, i) => (
                <polyline key={i} points={b.map((q) => `${q[0]},${q[1]}`).join(' ')} fill="none" stroke="#ca8a04" strokeWidth={0.06} />
              ))}
              {scene.touches.filter((x) => x.to).map((x, i) => (
                <g key={i} transform={`translate(${x.to![0]} ${x.to![1]})`}>
                  <path d="M -0.25 -0.25 L 0.25 0.25 M -0.25 0.25 L 0.25 -0.25" stroke="#dc2626" strokeWidth={0.08} />
                </g>
              ))}
              {(frame?.actors ?? []).map((a) => {
                const pos: Vec2 = drag?.id === a.id ? drag.pos : [a.x, a.y];
                return <PlayerMarker key={a.id} p={{ id: a.id, team: a.team, g: a.g === 'x' ? 'm' : a.g, label: a.label ?? a.id, pos, highlight: selected === a.id }} heading={a.heading} dragging={drag?.id === a.id} onPointerDown={onActorDown(a.id)} />;
              })}
              {frame?.balls.filter((b) => b.visible).map((b) => (
                <circle key={b.id} cx={b.pos[0]} cy={b.pos[1] - b.pos[2] * 0.25} r={0.2} fill="#facc15" stroke="#1d4ed8" strokeWidth={0.06} />
              ))}
            </Court2D>
          </div>
          <div className="anim-timeline">
            <label className="sr-only" htmlFor="anim-t">
              Zeitpunkt
            </label>
            <input id="anim-t" type="range" min={0} max={Math.max(duration, time)} step={0.1} value={time} onChange={(e) => setTime(Number(e.target.value))} />
            <div className="anim-markers" aria-hidden>
              {events.map((ev, k) => (
                <span key={k} className={`m-${ev.kind}`} style={{ left: `${(ev.t / Math.max(duration, time, 0.1)) * 100}%` }} />
              ))}
            </div>
            <div className="row between small">
              <span className="num">t = {time.toFixed(1)} s</span>
              <span className="row" style={{ gap: 4 }}>
                <button className="btn small" onClick={() => setTime(Math.max(0, r1(time - 0.1)))} aria-label="0,1 s zurück">
                  −0,1
                </button>
                <button className="btn small" onClick={() => setTime(r1(time + 0.1))} aria-label="0,1 s vor">
                  +0,1
                </button>
                <button className="btn small" onClick={() => setTime(r1(time + 0.5))}>
                  +0,5
                </button>
              </span>
              <label className="row">
                Dauer
                <input className="input" style={{ width: 80 }} type="number" step={0.5} min={1} max={120} value={scene.duration ?? ''} placeholder={duration.toFixed(1)} onChange={(e) => set({ duration: e.target.value ? Number(e.target.value) : undefined })} />
              </label>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="anim-preview">
            <AnimationPlayer scene={scene} coachingPoints={coachingPoints} captions={captions} title="Vorschau" autoplay={false} />
          </div>
          <div className={`notice ${issues.some((i) => i.level === 'error') ? 'warn' : ''} small`} role="status">
            {issues.length === 0 ? (
              'Animation plausibel: keine Fehler gefunden.'
            ) : (
              <ul className="list-plain">
                {issues.map((i, k) => (
                  <li key={k}>
                    {i.level === 'error' ? '✖' : '⚠'} {i.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="grid cols-2">
        <section className="stack">
          <h4 className="h4">Personen</h4>
          <table className="table small">
            <tbody>
              {scene.actors.map((a) => (
                <tr key={a.id} className={selected === a.id ? 'sel' : ''}>
                  <td>{a.id}</td>
                  <td>
                    <input className="input" style={{ width: 60 }} maxLength={3} value={a.label ?? ''} aria-label="Beschriftung" onChange={(e) => updActor(a.id, { label: e.target.value || undefined })} />
                  </td>
                  <td>
                    <select className="input" value={a.team} aria-label="Team" onChange={(e) => updActor(a.id, { team: e.target.value as SceneActor['team'] })}>
                      <option value="A">Team A</option>
                      <option value="B">Team B</option>
                      <option value="C">Trainer</option>
                    </select>
                  </td>
                  <td>
                    <select className="input" value={a.g} aria-label="Geschlecht" onChange={(e) => updActor(a.id, { g: e.target.value as SceneActor['g'] })}>
                      <option value="f">Frau</option>
                      <option value="m">Mann</option>
                      <option value="x">neutral</option>
                    </select>
                  </td>
                  <td>
                    <button className="btn icon ghost small" aria-label={`${a.id} entfernen`} onClick={() => removeActor(a.id)} disabled={scene.actors.length <= 1}>
                      <Icon name="trash" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row">
            <button className="btn small" onClick={() => addActor('A')}>
              + Team A
            </button>
            <button className="btn small" onClick={() => addActor('B')}>
              + Team B
            </button>
            <button className="btn small" onClick={() => addActor('C')}>
              + Trainer
            </button>
          </div>
          <h4 className="h4">Szene</h4>
          <div className="row">
            <select className="input" style={{ width: 'auto' }} value={scene.view} onChange={(e) => set({ view: e.target.value as Scene['view'] })} aria-label="Kameraausschnitt">
              <option value="full">Ganzes Feld</option>
              <option value="half">Eigene Hälfte</option>
              <option value="hall">Ganze Halle</option>
            </select>
            <label className="row small">
              <input type="checkbox" checked={!!scene.noNet} onChange={(e) => set({ noNet: e.target.checked || undefined })} /> ohne Netz
            </label>
            {scene.objects.length > 0 && (
              <button className="btn small ghost" onClick={() => set({ objects: scene.objects.slice(0, -1) })}>
                Letztes Objekt entfernen
              </button>
            )}
          </div>
          <PoseCueAdder scene={scene} time={time} selected={selected} coachingPoints={coachingPoints} onChange={onChange} />
        </section>
        <section className="stack">
          <h4 className="h4">Ereignisse ({events.length})</h4>
          <ul className="list-plain anim-events">
            {events.map((ev, k) => (
              <li key={k} className="row">
                <span className={`ev-dot m-${ev.kind}`} />
                <input className="input num" style={{ width: 78 }} type="number" step={0.1} min={0} value={ev.t} aria-label="Zeitpunkt (s)" onChange={(e) => setEvTime(ev, Number(e.target.value))} />
                <button className="btn ghost small ev-label" onClick={() => setTime(ev.t)}>
                  {ev.label}
                </button>
                <button className="btn icon ghost small" aria-label="Ereignis löschen" onClick={() => delEv(ev)}>
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
            {!events.length && <li className="muted">Noch keine Ereignisse.</li>}
          </ul>
          <details onToggle={(e) => (e.currentTarget.open ? setJson(JSON.stringify(scene, null, 1)) : setJson(null))}>
            <summary>Szene als JSON bearbeiten (für Fortgeschrittene)</summary>
            {json !== null && (
              <>
                <textarea className="input mono" rows={14} value={json} onChange={(e) => setJson(e.target.value)} spellCheck={false} />
                {jsonErr && <p className="notice warn small">{jsonErr}</p>}
                <button className="btn small" onClick={async () => {
                  try {
                    const { Scene: S } = await import('../../domain/schema');
                    onChange(S.parse(JSON.parse(json)));
                    setJsonErr(null);
                  } catch (e) {
                    setJsonErr((e as Error).message.slice(0, 400));
                  }
                }}>
                  JSON übernehmen
                </button>
              </>
            )}
          </details>
        </section>
      </div>
    </div>
  );
}

function PoseCueAdder({ scene, time, selected, coachingPoints, onChange }: { scene: Scene; time: number; selected: string | null; coachingPoints: string[]; onChange: (s: Scene) => void }) {
  const [pose, setPose] = useState<PoseName>('squat');
  const [d, setD] = useState(3);
  const [reps, setReps] = useState(3);
  const [cue, setCue] = useState<string>('0');
  const [text, setText] = useState('');
  const tt = Math.round(time * 10) / 10;
  return (
    <div className="stack">
      <div className="row small">
        <strong>Haltung bei t = {tt} s</strong>
        <select className="input" style={{ width: 'auto' }} value={pose} onChange={(e) => setPose(e.target.value as PoseName)} aria-label="Haltung">
          {POSES.map((p) => (
            <option key={p} value={p}>
              {t.pose[p]}
            </option>
          ))}
        </select>
        <label className="row">
          s <input className="input" style={{ width: 64 }} type="number" min={0.5} step={0.5} value={d} onChange={(e) => setD(Number(e.target.value))} aria-label="Dauer" />
        </label>
        <label className="row">
          × <input className="input" style={{ width: 60 }} type="number" min={1} max={30} value={reps} onChange={(e) => setReps(Number(e.target.value))} aria-label="Wiederholungen" />
        </label>
        <button className="btn small" disabled={!selected} title={selected ? '' : 'Erst eine Person im Feld antippen'} onClick={() => selected && onChange({ ...scene, poses: [...scene.poses, { t: tt, a: selected, pose, d, reps }] })}>
          Für {selected ?? '…'} hinzufügen
        </button>
      </div>
      <div className="row small">
        <strong>Hinweis bei t = {tt} s</strong>
        <select className="input" style={{ width: 'auto', maxWidth: 220 }} value={cue} onChange={(e) => setCue(e.target.value)} aria-label="Hinweis">
          {coachingPoints.map((c, i) => (
            <option key={i} value={String(i)}>
              CP {i + 1}: {c.slice(0, 40)}
            </option>
          ))}
          <option value="text">Eigener Text …</option>
        </select>
        {cue === 'text' && <input className="input" style={{ flex: 1, minWidth: 140 }} maxLength={140} value={text} onChange={(e) => setText(e.target.value)} aria-label="Hinweistext" />}
        <button className="btn small" disabled={cue === 'text' && !text.trim()} onClick={() => onChange({ ...scene, cues: [...scene.cues, cue === 'text' ? { t: tt, d: 2.5, text: text.trim(), a: selected ?? undefined } : { t: tt, d: 2.5, cp: Number(cue), a: selected ?? undefined }] })}>
          Hinzufügen
        </button>
      </div>
    </div>
  );
}
