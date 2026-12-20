import { useCallback, useEffect, useRef, useState } from 'react';
import { events, snapshot, type TimerConfig } from '../../lib/timer';
import { beep, unlockAudio } from '../../lib/audio';
import { say } from '../../lib/speech';

/** Timer-Hook mit Ansagen. Läuft über Date.now(), damit Hintergrund-Drosselung die Zeit nicht verfälscht. */
export function useTimer(initial: TimerConfig, opts: { announce?: boolean; onDone?: () => void } = {}) {
  const [config, setConfig] = useState(initial);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);
  const baseRef = useRef(0);
  const prevRef = useRef(0);
  const cfgRef = useRef(config);
  cfgRef.current = config;
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let stopped = false;
    const step = () => {
      if (stopped) return;
      const e = baseRef.current + (Date.now() - startRef.current) / 1000;
      if (optsRef.current.announce !== false) {
        for (const ev of events(cfgRef.current, prevRef.current, e)) {
          if (ev.kind === 'beep') beep(ev.beep);
          else say(ev.text);
        }
      }
      prevRef.current = e;
      setElapsed(e);
      if (snapshot(cfgRef.current, e).phase === 'done') {
        setRunning(false);
        baseRef.current = e;
        stopped = true;
        optsRef.current.onDone?.();
      }
    };
    const loop = () => {
      step();
      if (!stopped) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const iv = setInterval(step, 250); // falls rAF gedrosselt wird (Hintergrund)
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearInterval(iv);
    };
  }, [running]);

  const start = useCallback(() => {
    unlockAudio();
    startRef.current = Date.now();
    setRunning(true);
  }, []);
  const pause = useCallback(() => {
    baseRef.current += (Date.now() - startRef.current) / 1000;
    setRunning(false);
  }, []);
  const reset = useCallback((cfg?: TimerConfig) => {
    setRunning(false);
    baseRef.current = 0;
    prevRef.current = 0;
    setElapsed(0);
    if (cfg) setConfig(cfg);
  }, []);
  /** auf eine bestimmte verstrichene Zeit springen (Fortsetzen nach Neuladen) */
  const seek = useCallback((sec: number) => {
    baseRef.current = sec;
    prevRef.current = sec;
    startRef.current = Date.now();
    setElapsed(sec);
  }, []);
  /** Zeit verlängern (+) bzw. verkürzen (−) in Sekunden */
  const adjust = useCallback((sec: number) => {
    setConfig((c) => (c.mode === 'countdown' ? { ...c, duration: Math.max(5, c.duration + sec) } : c));
  }, []);

  return { config, setConfig, running, elapsed, snap: snapshot(config, elapsed), start, pause, reset, adjust, seek, toggle: running ? pause : start };
}
