/** Taktiktafel: Spieler-Marker ziehen, Lauf- und Ballwege zeichnen, Szenen speichern und laden. */
import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react';
import type { BoardFrame, BoardPlayer, Vec2 } from '../../domain/schema';
import { Court2D, PlayerMarker, toCourt, type Orientation } from '../court/Court2D';
import { repo, type BoardDrawing, type BoardScene } from '../../data/db';
import { uid } from '../../lib/id';
import { Icon } from '../../components/Icon';
import { toast } from '../../components/Toast';

const SIX_A: Vec2[] = [
  [3, 7],
  [3, 1.5],
  [0, 1.5],
  [-3, 1.5],
  [-3, 7],
  [0, 7],
];
const mirror = (v: Vec2): Vec2 => [-v[0], -v[1]];

function preset(kind: '6:6' | '4:4' | '3:3' | 'leer'): BoardPlayer[] {
  if (kind === 'leer') return [];
  const g = (i: number) => (i % 2 === 0 ? 'f' : 'm') as 'f' | 'm';
  if (kind === '6:6')
    return [
      ...SIX_A.map((p, i) => ({ id: `A${i + 1}`, team: 'A' as const, g: g(i), label: String(i + 1), pos: p })),
      ...SIX_A.map((p, i) => ({ id: `B${i + 1}`, team: 'B' as const, g: g(i + 1), label: String(i + 1), pos: mirror(p) })),
    ];
  const pos: Vec2[] = kind === '4:4' ? [[-2.5, 2], [2.5, 2], [-2, 6.5], [2, 6.5]] : [[-2.5, 2.5], [2.5, 2.5], [0, 6.5]];
  return [
    ...pos.map((p, i) => ({ id: `A${i + 1}`, team: 'A' as const, g: g(i), label: String(i + 1), pos: p })),
    ...pos.map((p, i) => ({ id: `B${i + 1}`, team: 'B' as const, g: g(i + 1), label: String(i + 1), pos: mirror(p) })),
  ];
}

type Tool = 'move' | 'run' | 'ball';

export function TacticBoard({ initial }: { initial?: BoardFrame }) {
  const [players, setPlayers] = useState<BoardPlayer[]>(initial?.players ?? preset('6:6'));
  const [ball, setBall] = useState<Vec2 | undefined>(initial?.ball ?? [-2, -10]);
  const [drawings, setDrawings] = useState<BoardDrawing[]>([]);
  const [tool, setTool] = useState<Tool>('move');
  const [drag, setDrag] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [current, setCurrent] = useState<Vec2[] | null>(null);
  const [saved, setSaved] = useState<BoardScene[]>([]);
  const [name, setName] = useState('');
  const [orientation, setOrientation] = useState<Orientation>(() => (window.innerWidth > window.innerHeight ? 'horizontal' : 'vertical'));
  const svg = useRef<SVGSVGElement>(null);
  const history = useRef<{ players: BoardPlayer[]; drawings: BoardDrawing[]; ball?: Vec2 }[]>([]);

  useEffect(() => {
    void repo('boards').list().then((l) => setSaved(l.sort((a, b) => b.updatedAt - a.updatedAt)));
    const onResize = () => setOrientation(window.innerWidth > window.innerHeight ? 'horizontal' : 'vertical');
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const snapshot = () => {
    history.current = [...history.current.slice(-30), { players, drawings, ball }];
  };
  const pt = (e: RPE) => toCourt(svg.current!, e.clientX, e.clientY, orientation);

  const onDown = (e: RPE<SVGSVGElement>) => {
    if (tool === 'move') return;
    snapshot();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setCurrent([pt(e)]);
  };
  const onMove = (e: RPE<SVGSVGElement>) => {
    if (drag) {
      const p = pt(e);
      if (drag === 'ball') setBall(p);
      else setPlayers((ps) => ps.map((x) => (x.id === drag ? { ...x, pos: p } : x)));
    } else if (current) {
      const p = pt(e);
      const last = current[current.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.2) setCurrent([...current, p]);
    }
  };
  const onUp = () => {
    if (drag) setDrag(null);
    if (current && current.length > 1 && tool !== 'move') setDrawings((d) => [...d, { kind: tool, points: current }]);
    setCurrent(null);
  };

  const startDrag = (id: string) => (e: RPE<SVGGElement>) => {
    if (tool !== 'move') return;
    e.stopPropagation();
    snapshot();
    svg.current?.setPointerCapture?.(e.pointerId);
    setDrag(id);
    setSelected(id === 'ball' ? null : id);
  };

  const sel = players.find((p) => p.id === selected);
  const updateSel = (patch: Partial<BoardPlayer>) => setPlayers((ps) => ps.map((p) => (p.id === selected ? { ...p, ...patch } : p)));
  const addPlayer = (team: 'A' | 'B') => {
    snapshot();
    const n = players.filter((p) => p.team === team).length + 1;
    setPlayers([...players, { id: `${team}${uid().slice(0, 4)}`, team, g: 'f', label: String(n), pos: team === 'A' ? [0, 4.5] : [0, -4.5] }]);
  };

  const save = async () => {
    const scene: BoardScene = { id: uid('board'), updatedAt: Date.now(), name: name.trim() || `Szene ${new Date().toLocaleString('de-DE')}`, frame: { players, ball, arrows: [], zones: [] }, drawings };
    const s = await repo('boards').put(scene);
    setSaved([s, ...saved]);
    setName('');
    toast('Szene gespeichert');
  };
  const loadScene = (s: BoardScene) => {
    snapshot();
    setPlayers(s.frame.players);
    setBall(s.frame.ball);
    setDrawings(s.drawings);
  };

  const rot = orientation === 'horizontal';
  return (
    <div className="board">
      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Werkzeug">
          <button aria-pressed={tool === 'move'} onClick={() => setTool('move')}>
            ✥ Verschieben
          </button>
          <button aria-pressed={tool === 'run'} onClick={() => setTool('run')}>
            ┄ Laufweg
          </button>
          <button aria-pressed={tool === 'ball'} onClick={() => setTool('ball')}>
            ● Ballweg
          </button>
        </div>
        <button className="btn" onClick={() => {
          const h = history.current.pop();
          if (h) {
            setPlayers(h.players);
            setDrawings(h.drawings);
            setBall(h.ball);
          }
        }}>
          <Icon name="undo" /> Rückgängig
        </button>
        <button className="btn" onClick={() => { snapshot(); setDrawings([]); }}>
          <Icon name="eraser" /> Linien löschen
        </button>
        <select className="input" style={{ width: 'auto' }} aria-label="Aufstellung laden" value="" onChange={(e) => { snapshot(); setPlayers(preset(e.target.value as '6:6')); setDrawings([]); }}>
          <option value="" disabled>
            Aufstellung …
          </option>
          <option value="6:6">6:6 Grundaufstellung</option>
          <option value="4:4">4:4</option>
          <option value="3:3">3:3</option>
          <option value="leer">Leeres Feld</option>
        </select>
        <button className="btn" onClick={() => addPlayer('A')}>
          + Team A
        </button>
        <button className="btn" onClick={() => addPlayer('B')}>
          + Team B
        </button>
        <button className="btn" onClick={() => setOrientation(rot ? 'vertical' : 'horizontal')} aria-label="Feld drehen">
          ⟲
        </button>
      </div>
      {sel && (
        <div className="row board-sel">
          <span>Spieler {sel.label ?? sel.id}:</span>
          <div className="segmented" role="group" aria-label="Geschlecht">
            <button aria-pressed={sel.g === 'f'} onClick={() => updateSel({ g: 'f' })}>
              Frau ●
            </button>
            <button aria-pressed={sel.g === 'm'} onClick={() => updateSel({ g: 'm' })}>
              Mann ■
            </button>
          </div>
          <input className="input" style={{ width: 90 }} aria-label="Beschriftung" maxLength={3} value={sel.label ?? ''} onChange={(e) => updateSel({ label: e.target.value })} />
          <button className="btn small" onClick={() => updateSel({ highlight: !sel.highlight })}>
            Hervorheben
          </button>
          <button className="btn small danger" onClick={() => { snapshot(); setPlayers(players.filter((p) => p.id !== sel.id)); setSelected(null); }}>
            Entfernen
          </button>
        </div>
      )}
      <div className={`board-court ${rot ? 'h' : 'v'}`}>
        <Court2D ref={svg} orientation={orientation} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} title="Taktiktafel">
          {drawings.map((d, i) => (
            <polyline key={i} points={d.points.map((p) => p.join(',')).join(' ')} fill="none" stroke={d.kind === 'ball' ? '#ca8a04' : '#111827'} strokeWidth={0.09} strokeDasharray={d.kind === 'run' ? '0.3 0.18' : undefined} strokeLinecap="round" strokeLinejoin="round" markerEnd={d.kind === 'ball' ? 'url(#arr-ball)' : 'url(#arr-run)'} style={{ color: '#111827' }} />
          ))}
          {current && <polyline points={current.map((p) => p.join(',')).join(' ')} fill="none" stroke={tool === 'ball' ? '#ca8a04' : '#111827'} strokeWidth={0.09} strokeDasharray="0.3 0.18" />}
          {players.map((p) => (
            <PlayerMarker key={p.id} p={p} rotateText={rot} dragging={drag === p.id || selected === p.id} onPointerDown={startDrag(p.id)} />
          ))}
          {ball && (
            <g transform={`translate(${ball[0]} ${ball[1]})`} onPointerDown={startDrag('ball')} style={{ cursor: 'grab' }} aria-label="Ball">
              <circle r={0.8} fill="transparent" />
              <circle r={0.24} fill="#facc15" stroke="#1d4ed8" strokeWidth={0.07} />
            </g>
          )}
        </Court2D>
      </div>
      <div className="row">
        <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder="Name der Szene" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name der Szene" />
        <button className="btn primary" onClick={save}>
          Szene speichern
        </button>
      </div>
      {saved.length > 0 && (
        <div className="row">
          <span className="muted small">Gespeichert:</span>
          {saved.map((s) => (
            <span key={s.id} className="row" style={{ gap: 2 }}>
              <button className="chip" onClick={() => loadScene(s)}>
                {s.name}
              </button>
              <button className="btn icon ghost small" aria-label={`${s.name} löschen`} onClick={async () => {
                await repo('boards').remove(s.id);
                setSaved(saved.filter((x) => x.id !== s.id));
              }}>
                <Icon name="close" size={16} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
