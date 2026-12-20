/**
 * Signaltöne (Web Audio, synthetisch – keine Audiodateien) und Musik-Absenkung (Ducking).
 * Laute, gut hörbare Töne für die Halle.
 */
import { useSettings } from '../stores/settings';

let ctx: AudioContext | null = null;
const duckListeners = new Set<(duck: boolean) => void>();
let duckCount = 0;

export function audioCtx(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Muss einmal durch eine Nutzeraktion ausgelöst werden (iOS). */
export function unlockAudio() {
  try {
    const c = audioCtx();
    const b = c.createBuffer(1, 1, 22050);
    const s = c.createBufferSource();
    s.buffer = b;
    s.connect(c.destination);
    s.start(0);
  } catch {
    /* ohne Audio weiter */
  }
}

export function onDuck(fn: (duck: boolean) => void) {
  duckListeners.add(fn);
  return () => duckListeners.delete(fn);
}

export function duck(ms: number) {
  duckCount++;
  duckListeners.forEach((l) => l(true));
  setTimeout(() => {
    duckCount = Math.max(0, duckCount - 1);
    if (!duckCount) duckListeners.forEach((l) => l(false));
  }, ms);
}

export type BeepKind = 'tick' | 'go' | 'end' | 'switch' | 'warn';

const PATTERNS: Record<BeepKind, [number, number][]> = {
  tick: [[880, 0.12]],
  warn: [[660, 0.18], [660, 0.18]],
  go: [[1046, 0.35]],
  switch: [[784, 0.18], [1046, 0.3]],
  end: [[1046, 0.25], [784, 0.25], [523, 0.6]],
};

export function beep(kind: BeepKind) {
  const s = useSettings.getState();
  if (!s.beeps) return;
  try {
    const c = audioCtx();
    let t = c.currentTime + 0.02;
    let total = 0;
    for (const [f, d] of PATTERNS[kind]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * s.volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d + 0.06;
      total += d + 0.06;
    }
    duck(total * 1000 + 300);
  } catch {
    /* kein Audio verfügbar */
  }
}
