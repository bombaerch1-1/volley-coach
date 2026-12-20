import { useState } from 'react';
import { fmt, fmtStopwatch, type TimerConfig, type TimerMode } from '../../lib/timer';
import { Icon } from '../../components/Icon';
import { useTimer } from './useTimer';

const PRESETS: { label: string; cfg: TimerConfig }[] = [
  { label: '30 s', cfg: { mode: 'countdown', duration: 30, work: 0, rest: 0, rounds: 1 } },
  { label: '1 min', cfg: { mode: 'countdown', duration: 60, work: 0, rest: 0, rounds: 1 } },
  { label: '5 min', cfg: { mode: 'countdown', duration: 300, work: 0, rest: 0, rounds: 1 } },
  { label: '10 min', cfg: { mode: 'countdown', duration: 600, work: 0, rest: 0, rounds: 1 } },
  { label: '40/20 × 4', cfg: { mode: 'interval', duration: 0, work: 40, rest: 20, rounds: 4 } },
  { label: '20/10 × 8', cfg: { mode: 'interval', duration: 0, work: 20, rest: 10, rounds: 8 } },
];

export function TimerTool({ initial, large }: { initial?: TimerConfig; large?: boolean }) {
  const tm = useTimer(initial ?? PRESETS[2].cfg);
  const [custom, setCustom] = useState(tm.config);
  const { snap, config } = tm;
  const setMode = (mode: TimerMode) => {
    const cfg = { ...config, mode };
    setCustom(cfg);
    tm.reset(cfg);
  };
  const phaseLabel = config.mode === 'interval' ? (snap.phase === 'rest' ? 'Pause' : snap.phase === 'done' ? 'Fertig' : 'Belastung') : snap.phase === 'done' ? 'Zeit ist um' : '';
  return (
    <div className={`timer ${large ? 'timer-large' : ''} phase-${snap.phase}`}>
      <div className="segmented" role="group" aria-label="Timer-Art">
        {(
          [
            ['countdown', 'Countdown'],
            ['interval', 'Intervall'],
            ['stopwatch', 'Stoppuhr'],
          ] as const
        ).map(([m, l]) => (
          <button key={m} aria-pressed={config.mode === m} onClick={() => setMode(m)}>
            {l}
          </button>
        ))}
      </div>
      <div className="timer-face" role="timer" aria-live="off">
        {phaseLabel && <div className="timer-phase">{phaseLabel}</div>}
        <div className="timer-digits badge-num">{config.mode === 'stopwatch' ? fmtStopwatch(snap.remaining) : fmt(snap.remaining)}</div>
        {config.mode === 'interval' && (
          <div className="timer-round">
            Runde {snap.round} / {config.rounds}
          </div>
        )}
        {config.mode !== 'stopwatch' && (
          <div className="timer-bar">
            <span style={{ width: `${snap.progress * 100}%` }} />
          </div>
        )}
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        {config.mode === 'countdown' && (
          <button className="btn" onClick={() => tm.adjust(-30)} aria-label="30 Sekunden weniger">
            −30 s
          </button>
        )}
        <button className="btn primary timer-main" onClick={tm.toggle} aria-label={tm.running ? 'Pause' : 'Start'}>
          <Icon name={tm.running ? 'pause' : 'play'} /> {tm.running ? 'Pause' : 'Start'}
        </button>
        <button className="btn" onClick={() => tm.reset()} aria-label="Zurücksetzen">
          <Icon name="replay" />
        </button>
        {config.mode === 'countdown' && (
          <button className="btn" onClick={() => tm.adjust(30)} aria-label="30 Sekunden mehr">
            +30 s
          </button>
        )}
      </div>
      {!tm.running && (
        <div className="stack" style={{ marginTop: 8 }}>
          <div className="row" style={{ justifyContent: 'center' }}>
            {PRESETS.filter((p) => config.mode === 'stopwatch' || p.cfg.mode === config.mode).map((p) => (
              <button key={p.label} className="chip" onClick={() => tm.reset(p.cfg)}>
                {p.label}
              </button>
            ))}
          </div>
          {config.mode === 'countdown' && (
            <label className="field" style={{ maxWidth: 260, margin: '0 auto' }}>
              Dauer (min)
              <input className="input" type="number" min={0.5} step={0.5} value={custom.duration / 60} onChange={(e) => {
                const cfg = { ...config, duration: Math.max(5, Number(e.target.value) * 60) };
                setCustom(cfg);
                tm.reset(cfg);
              }} />
            </label>
          )}
          {config.mode === 'interval' && (
            <div className="row" style={{ justifyContent: 'center' }}>
              {(['work', 'rest', 'rounds'] as const).map((k) => (
                <label key={k} className="field" style={{ width: 120 }}>
                  {k === 'work' ? 'Belastung (s)' : k === 'rest' ? 'Pause (s)' : 'Runden'}
                  <input className="input" type="number" min={k === 'rest' ? 0 : 1} value={config[k]} onChange={(e) => {
                    const cfg = { ...config, [k]: Math.max(k === 'rest' ? 0 : 1, Number(e.target.value)) };
                    setCustom(cfg);
                    tm.reset(cfg);
                  }} />
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
