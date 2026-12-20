import { useEffect, useMemo, useState } from 'react';
import { usePlayers } from '../../stores/players';
import { useSettings } from '../../stores/settings';
import { anonymousPlayers, divideTeams, teamStrength, type TeamPlayer } from '../../lib/teams';
import { Icon } from '../../components/Icon';

interface Props {
  /** anwesende Spieler-IDs (Trainingsmodus); ohne Angabe alle aktiven Spieler */
  present?: string[];
  counts?: { women: number; men: number };
}

const TEAM_BG = ['#15803d', '#1d4ed8', '#b45309', '#7c3aed'];

export function TeamsTool({ present, counts }: Props) {
  const { players, loaded, load } = usePlayers();
  const { usePlayers: managed, minWomen, set } = useSettings();
  const [nTeams, setNTeams] = useState(2);
  const [women, setWomen] = useState(counts?.women ?? 6);
  const [men, setMen] = useState(counts?.men ?? 6);
  const [teams, setTeams] = useState<TeamPlayer[][]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  const pool: TeamPlayer[] = useMemo(() => {
    if (managed && players.length) {
      const list = players.filter((p) => p.active && (!present || present.includes(p.id)));
      return list.map((p) => ({ id: p.id, name: p.name, g: p.g, strength: p.strength }));
    }
    return anonymousPlayers(women, men);
  }, [managed, players, present, women, men]);

  const run = () => {
    const r = divideTeams(pool, nTeams, minWomen);
    setTeams(r.teams);
    setWarnings(r.warnings);
    setSelected(null);
  };

  const moveTo = (ti: number) => {
    if (!selected) return;
    const next = teams.map((t) => t.filter((p) => p.id !== selected));
    const p = teams.flat().find((x) => x.id === selected)!;
    next[ti].push(p);
    setTeams(next);
    setSelected(null);
  };

  return (
    <div className="stack">
      <div className="row">
        <label className="field">
          Teams
          <div className="segmented" role="group" aria-label="Anzahl Teams">
            {[2, 3, 4].map((n) => (
              <button key={n} aria-pressed={nTeams === n} onClick={() => setNTeams(n)}>
                {n}
              </button>
            ))}
          </div>
        </label>
        <label className="field" style={{ width: 170 }}>
          Mind. Frauen je Team
          <input className="input" type="number" min={0} max={6} value={minWomen} onChange={(e) => set({ minWomen: Number(e.target.value) })} />
        </label>
        {!(managed && players.length) && (
          <>
            <label className="field" style={{ width: 120 }}>
              Frauen
              <input className="input" type="number" min={0} max={30} value={women} onChange={(e) => setWomen(Number(e.target.value))} />
            </label>
            <label className="field" style={{ width: 120 }}>
              Männer
              <input className="input" type="number" min={0} max={30} value={men} onChange={(e) => setMen(Number(e.target.value))} />
            </label>
          </>
        )}
        <button className="btn primary" onClick={run} style={{ alignSelf: 'flex-end' }}>
          <Icon name="shuffle" /> {teams.length ? 'Neu einteilen' : 'Einteilen'}
        </button>
      </div>
      {managed && players.length > 0 && <p className="small muted">{pool.length} anwesende Spieler aus der Spielerliste (Spielstärke berücksichtigt).</p>}
      {!managed && <p className="small muted">Ohne Spielerliste wird nach Anzahl Frauen/Männer eingeteilt. Die Spielerliste lässt sich unter „Mehr“ aktivieren.</p>}
      {warnings.map((w) => (
        <p key={w} className="notice warn">
          {w}
        </p>
      ))}
      {teams.length > 0 && (
        <>
          <p className="small muted">{selected ? 'Jetzt das Zielteam antippen.' : 'Zum Verschieben: Spieler antippen, dann Zielteam.'}</p>
          <div className="teams-grid">
            {teams.map((t, i) => (
              <section key={i} className="card team-card" style={{ borderTop: `6px solid ${TEAM_BG[i]}` }} aria-label={`Team ${i + 1}`}>
                <button className="btn small" style={{ width: '100%' }} onClick={() => moveTo(i)} disabled={!selected}>
                  Team {i + 1} · {t.filter((p) => p.g === 'f').length} F / {t.filter((p) => p.g === 'm').length} M{managed ? ` · Stärke ${teamStrength(t)}` : ''}
                </button>
                <ul className="list-plain team-list">
                  {t.map((p) => (
                    <li key={p.id}>
                      <button className={`team-player ${p.g}`} aria-pressed={selected === p.id} onClick={() => setSelected(selected === p.id ? null : p.id)}>
                        <span className={`dot ${p.g}`} aria-hidden /> {p.name}
                        {p.strength && <span className="muted small"> · {p.strength}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
