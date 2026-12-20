import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useState } from 'react';
import { addBonus, addPoint, initialScore, MIXED_CONFIG, resetSet, undo, washRally, type ScoreConfig, type ScoreMode, type ScoreState } from '../../lib/score';
import { Icon } from '../../components/Icon';
import { beep } from '../../lib/audio';

interface Board {
  id: number;
  config: ScoreConfig;
  state: ScoreState;
  flash?: string;
}

interface BoardsState {
  boards: Board[];
  set: (b: Board[]) => void;
}

const newBoard = (id: number, mode: ScoreMode = 'rally', target?: number): Board => ({
  id,
  config: { ...MIXED_CONFIG, mode, targets: target ? [target] : MIXED_CONFIG.targets, setsToWin: target ? 99 : 2, names: [`Team ${id * 2 - 1}`, `Team ${id * 2}`] },
  state: initialScore(),
});

export const useBoards = create<BoardsState>()(
  persist((set) => ({ boards: [newBoard(1)], set: (boards) => set({ boards }) }), { name: 'vc-score', version: 1 }),
);

/** Von außen (z. B. Spielform im Trainingsmodus) Zählweise vorbelegen */
export function presetBoards(mode: ScoreMode, target?: number) {
  const boards = useBoards.getState().boards;
  useBoards.getState().set(boards.map((b) => ({ ...newBoard(b.id, mode, target), config: { ...newBoard(b.id, mode, target).config, names: b.config.names } })));
}

const MODE_LABEL: Record<ScoreMode, string> = { rally: 'Rallye', bonus: 'Bonuspunkte', wash: 'Wash', action: 'Punkt nach Aktion', time: 'Auf Zeit' };
const TARGETS = [
  { label: 'Mixed 25/25/15', t: [25, 25, 15], sets: 2 },
  { label: 'Bis 25', t: [25], sets: 99 },
  { label: 'Bis 15', t: [15], sets: 99 },
  { label: 'Bis 11', t: [11], sets: 99 },
  { label: 'Ohne Satzende', t: [], sets: 99 },
];

function BoardView({ b, update, compact }: { b: Board; update: (b: Board) => void; compact: boolean }) {
  const { config: c, state: s } = b;
  const [edit, setEdit] = useState(false);
  const apply = (state: ScoreState, flash?: string) => {
    if (state.sets[0] + state.sets[1] > s.sets[0] + s.sets[1]) beep('end');
    update({ ...b, state, flash });
  };
  const tap = (team: 0 | 1) => {
    if (c.mode === 'wash') {
      const r = washRally(s, c, team);
      apply(r.state, r.result === 'wash' ? 'Wash – kein Punkt' : r.result === 'first' ? `${c.names[team]}: 1. Ballwechsel` : `Punkt ${c.names[team]}`);
    } else apply(addPoint(s, c, team));
  };
  return (
    <section className="card score-board" aria-label={`Feld ${b.id}`}>
      <div className="row between">
        <b>Feld {b.id}</b>
        <span className="chip">{MODE_LABEL[c.mode]}</span>
        <span className="muted small">Sätze {s.sets[0]}:{s.sets[1]}{s.setLog.length > 0 && ` (${s.setLog.map((x) => x.join(':')).join(', ')})`}</span>
        <button className="btn small ghost" onClick={() => setEdit((v) => !v)} aria-expanded={edit} aria-label={`Feld ${b.id}: Zählweise und Namen einstellen`}>
          <Icon name="settings" />
        </button>
      </div>
      {edit && (
        <div className="stack score-edit">
          <div className="row">
            {c.names.map((n, i) => (
              <input key={i} className="input" style={{ flex: 1 }} aria-label={`Name Team ${i + 1}`} value={n} onChange={(e) => {
                const names = [...c.names] as [string, string];
                names[i] = e.target.value;
                update({ ...b, config: { ...c, names } });
              }} />
            ))}
          </div>
          <div className="row" role="group" aria-label="Zählweise">
            {(Object.keys(MODE_LABEL) as ScoreMode[]).filter((m) => m !== 'time').map((m) => (
              <button key={m} className="chip" aria-pressed={c.mode === m} onClick={() => update({ ...b, config: { ...c, mode: m }, state: { ...s, washPending: null } })}>
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>
          <div className="row" role="group" aria-label="Satzende">
            {TARGETS.map((tg) => (
              <button key={tg.label} className="chip" aria-pressed={JSON.stringify(c.targets) === JSON.stringify(tg.t)} onClick={() => update({ ...b, config: { ...c, targets: tg.t, setsToWin: tg.sets } })}>
                {tg.label}
              </button>
            ))}
          </div>
          {c.mode === 'bonus' && (
            <label className="field" style={{ maxWidth: 200 }}>
              Wert Bonuspunkt
              <input className="input" type="number" min={1} max={5} value={c.bonusValue} onChange={(e) => update({ ...b, config: { ...c, bonusValue: Number(e.target.value) } })} />
            </label>
          )}
        </div>
      )}
      <div className="score-row">
        {([0, 1] as const).map((team) => (
          <button key={team} className={`score-tap team-${team} ${s.washPending === team ? 'pending' : ''}`} onClick={() => tap(team)} title={`${c.mode === 'wash' ? 'Ballwechsel' : 'Punkt'} für ${c.names[team]}`}>
            <span className="score-name">{c.names[team]}</span>
            <span className={`score-num badge-num ${compact ? 'compact' : ''}`}>{s.points[team]}</span>
            {s.washPending === team && <span className="chip">1. Ballwechsel</span>}
          </button>
        ))}
      </div>
      {b.flash && <p className="score-flash" role="status">{b.flash}</p>}
      {s.done && <p className="notice">Spiel beendet: {c.names[s.sets[0] > s.sets[1] ? 0 : 1]} gewinnt {Math.max(...s.sets)}:{Math.min(...s.sets)}.</p>}
      <div className="row" style={{ justifyContent: 'center' }}>
        {(c.mode === 'bonus' || c.mode === 'action') &&
          ([0, 1] as const).map((team) => (
            <button key={team} className="btn" onClick={() => apply(c.mode === 'bonus' ? addBonus(s, c, team) : addPoint(s, c, team), c.mode === 'bonus' ? `Bonus ${c.names[team]}` : undefined)}>
              {c.mode === 'bonus' ? `+${c.bonusValue} Bonus` : '+1 Aktion'} {c.names[team]}
            </button>
          ))}
        <button className="btn" onClick={() => update({ ...b, state: undo(s), flash: 'Rückgängig' })} disabled={!s.history.length}>
          <Icon name="undo" /> Rückgängig
        </button>
        <button className="btn" onClick={() => update({ ...b, state: resetSet(s), flash: undefined })}>
          Satz 0:0
        </button>
        <button className="btn danger" onClick={() => update({ ...b, state: initialScore(), flash: undefined })}>
          Neu
        </button>
      </div>
    </section>
  );
}

export function ScoreTool({ compact = false }: { compact?: boolean }) {
  const { boards, set } = useBoards();
  const update = (nb: Board) => set(boards.map((b) => (b.id === nb.id ? nb : b)));
  return (
    <div className="stack">
      <div className="row">
        <span className="muted">Felder parallel:</span>
        <div className="segmented" role="group" aria-label="Anzahl Felder">
          {[1, 2, 3].map((n) => (
            <button key={n} aria-pressed={boards.length === n} onClick={() => set(Array.from({ length: n }, (_, i) => boards[i] ?? newBoard(i + 1, boards[0]?.config.mode)))}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className={`score-grid n${boards.length}`}>
        {boards.map((b) => (
          <BoardView key={b.id} b={b} update={update} compact={compact || boards.length > 1} />
        ))}
      </div>
    </div>
  );
}
