/**
 * Eingebauter EDM-Beat für HIT und Power Jumping.
 * Vollständig im Code erzeugt (Web Audio), also offline, ohne Dateien und ohne fremde Musikrechte.
 * Spannungsbogen: `calm` in der Pause, `build` kurz vor dem Start, `drop` in der Belastung.
 */
import { create } from 'zustand';
import { useSettings } from '../stores/settings';
import { audioCtx, onDuck } from './audio';

export type BeatLevel = 'calm' | 'build' | 'drop';
export const BPM_MIN = 80;
export const BPM_MAX = 180;
export const clampBpm = (b: number) => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(b)));

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** a-Moll, je zwei Takte ein Akkord: Am – Em – F – G; Variation in den zweiten 8 Takten */
const CHORDS = [
  [57, 60, 64],
  [52, 59, 64],
  [53, 60, 65],
  [55, 59, 62],
  [57, 60, 64],
  [53, 57, 60],
  [50, 57, 65],
  [52, 56, 59],
];
/** Rhythmus der Akkordstöße und der Melodie in Sechzehnteln eines Takts */
const STABS = [0, 3, 6, 10, 13];
const LEAD: Record<number, number> = { 0: 2, 2: 1, 3: 2, 6: 0, 8: 2, 10: 1, 11: 0, 14: 1 };

export interface BeatRig {
  ctx: BaseAudioContext;
  out: GainNode;
  /** Melodie, Akkorde, Bass – werden im Takt der Bassdrum abgesenkt */
  music: GainNode;
  filter: BiquadFilterNode;
  noise: AudioBuffer;
}

export function createRig(ctx: BaseAudioContext, dest: AudioNode): BeatRig {
  const out = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.12;
  // Reserve, damit Bassdrum-Spitzen nicht übersteuern
  const post = ctx.createGain();
  post.gain.value = 0.85;
  out.connect(comp).connect(post).connect(dest);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 9000;
  filter.Q.value = 0.8;
  const music = ctx.createGain();
  music.connect(filter).connect(out);
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const d = noise.getChannelData(0);
  let r = 1234567;
  for (let i = 0; i < d.length; i++) {
    r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff;
    d[i] = r / 0x3fffffff - 1;
  }
  return { ctx, out, music, filter, noise };
}

function env(g: AudioParam, t: number, peak: number, dur: number, attack = 0.003) {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(peak, t + attack);
  g.exponentialRampToValueAtTime(0.0001, t + dur);
}

function kick(r: BeatRig, t: number, vol: number) {
  const o = r.ctx.createOscillator();
  const g = r.ctx.createGain();
  o.frequency.setValueAtTime(170, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
  env(g.gain, t, vol, 0.3, 0.002);
  o.connect(g).connect(r.out);
  o.start(t);
  o.stop(t + 0.32);
}

function hiss(r: BeatRig, t: number, vol: number, dur: number, type: BiquadFilterType, freq: number) {
  const s = r.ctx.createBufferSource();
  s.buffer = r.noise;
  const f = r.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = r.ctx.createGain();
  env(g.gain, t, vol, dur, 0.001);
  s.connect(f).connect(g).connect(r.out);
  s.start(t);
  s.stop(t + dur + 0.02);
}

function tone(r: BeatRig, t: number, freq: number, vol: number, dur: number, type: OscillatorType, cutoff: number, detune = 0) {
  const g = r.ctx.createGain();
  const f = r.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoff, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.3), t + dur);
  env(g.gain, t, vol, dur, 0.006);
  f.connect(g).connect(r.music);
  for (const d of detune ? [-detune, detune] : [0]) {
    const o = r.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = d;
    o.connect(f);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

/** Eine Sechzehntel erzeugen; `step` zählt seit dem Start, `build` = Fortschritt des Aufbaus (0…1) */
export function playStep(r: BeatRig, step: number, t: number, bpm: number, level: BeatLevel, build = 0) {
  const s16 = 60 / bpm / 4;
  const pos = step % 16;
  const bar = Math.floor(step / 16);
  const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  const beat = pos % 4 === 0;

  if (level === 'drop') {
    if (beat) {
      kick(r, t, 0.95);
      // Sidechain: Musik weicht der Bassdrum
      r.music.gain.setValueAtTime(0.25, t);
      r.music.gain.linearRampToValueAtTime(1, t + s16 * 3);
    }
    if (pos === 4 || pos === 12) hiss(r, t, 0.42, 0.16, 'bandpass', 1900);
    if (pos % 4 === 2) hiss(r, t, 0.2, 0.09, 'highpass', 8000);
    else if (pos % 2 === 1) hiss(r, t, 0.06, 0.03, 'highpass', 9500);
    if (!beat) tone(r, t, midi(chord[0] - 24), 0.34, s16 * 0.95, 'sawtooth', 620);
    if (STABS.includes(pos)) for (const n of chord) tone(r, t, midi(n + 12), 0.085, s16 * 1.8, 'sawtooth', 4200, 9);
    // Melodie nur in jeder zweiten Achttaktgruppe – sonst wird es eintönig
    if (Math.floor(bar / 8) % 2 === 1 && LEAD[pos] !== undefined) tone(r, t, midi(chord[LEAD[pos]] + 24), 0.09, s16 * 1.5, 'square', 5200, 6);
    if (pos === 0 && bar % 8 === 0) hiss(r, t, 0.3, 0.48, 'highpass', 5000);
    if (bar % 8 === 7 && pos >= 12) hiss(r, t, 0.3, 0.07, 'bandpass', 1500);
    return;
  }
  if (beat) r.music.gain.setValueAtTime(level === 'calm' ? 0.75 : 0.9, t);
  if (pos % 8 === 0) for (const n of chord) tone(r, t, midi(n), 0.06, s16 * 7.5, 'sawtooth', 1100 + 2500 * build, 7);
  if (level === 'calm') {
    if (pos === 0 || pos === 8) kick(r, t, 0.35);
    if (pos % 4 === 2) hiss(r, t, 0.05, 0.05, 'highpass', 9000);
    if (pos % 4 === 0) tone(r, t, midi(chord[(pos / 4) % 3] + 12), 0.06, s16 * 2, 'triangle', 2400);
    return;
  }
  // build: Wirbel verdichtet sich und wird lauter
  const every = build < 0.5 ? 4 : build < 0.8 ? 2 : 1;
  if (pos % every === 0) hiss(r, t, 0.12 + 0.26 * build, 0.09, 'bandpass', 1500 + 1800 * build);
  if (beat) kick(r, t, 0.5);
}

interface BeatState {
  playing: boolean;
  bpm: number;
  level: BeatLevel;
  start: (bpm: number, level?: BeatLevel) => void;
  setLevel: (level: BeatLevel) => void;
  setBpm: (bpm: number) => void;
  stop: () => void;
}

/** Dauer des Aufbaus vor der nächsten Belastung in s */
export const BUILD_SEC = 4;

let rig: BeatRig | null = null;
let timer = 0;
let step = 0;
let nextT = 0;
let ducked = false;
let buildFrom = 0;

function volume() {
  if (!rig) return;
  const v = useSettings.getState().musicVolume * (ducked ? 0.25 : 1);
  rig.out.gain.setTargetAtTime(v, rig.ctx.currentTime, 0.05);
}

function pump() {
  if (!rig) return;
  const { bpm, level } = useBeat.getState();
  const s16 = 60 / bpm / 4;
  const now = rig.ctx.currentTime;
  // nach einer Unterbrechung (gesperrter Bildschirm) nicht alles nachholen
  if (nextT < now - 0.05) nextT = now + 0.05;
  // im Hintergrund laufen Zeitgeber nur etwa einmal pro Sekunde
  const ahead = document.hidden ? 1.3 : 0.18;
  while (nextT < now + ahead) {
    playStep(rig, step, nextT, bpm, level, Math.max(0, Math.min(1, (nextT - buildFrom) / BUILD_SEC)));
    step++;
    nextT += s16;
  }
}

export const useBeat = create<BeatState>()((set, get) => ({
  playing: false,
  bpm: 128,
  level: 'drop',
  start(bpm, level = 'drop') {
    try {
      const ctx = audioCtx();
      if (!rig) {
        rig = createRig(ctx, ctx.destination);
        onDuck((d) => {
          ducked = d;
          volume();
        });
        useSettings.subscribe(volume);
      }
      set({ bpm: clampBpm(bpm) });
      if (!get().playing) {
        step = 0;
        nextT = ctx.currentTime + 0.06;
        rig.out.gain.cancelScheduledValues(ctx.currentTime);
        rig.out.gain.setValueAtTime(0.0001, ctx.currentTime);
        set({ playing: true });
        timer = window.setInterval(pump, 50);
      }
      volume();
      get().setLevel(level);
    } catch {
      /* ohne Audio weiter */
    }
  },
  setLevel(level) {
    if (!rig) return;
    if (get().level !== level) {
      if (level === 'build') buildFrom = rig.ctx.currentTime;
      // Belastung beginnt immer auf der Eins eines neuen Akkordbogens
      if (level === 'drop') {
        step = 0;
        nextT = Math.max(rig.ctx.currentTime + 0.03, Math.min(nextT, rig.ctx.currentTime + 0.2));
      }
      set({ level });
    }
    const t = rig.ctx.currentTime;
    rig.filter.frequency.setTargetAtTime(level === 'calm' ? 900 : 9000, t, level === 'build' ? BUILD_SEC / 3 : 0.08);
  },
  setBpm(bpm) {
    set({ bpm: clampBpm(bpm) });
  },
  stop() {
    clearInterval(timer);
    if (rig) rig.out.gain.setTargetAtTime(0.0001, rig.ctx.currentTime, 0.06);
    set({ playing: false });
  },
}));

/** Musikabschnitt passend zum Intervalltimer */
export function beatLevel(phase: 'work' | 'rest' | 'done' | 'running', remaining: number): BeatLevel {
  if (phase !== 'rest') return 'drop';
  return remaining <= BUILD_SEC ? 'build' : 'calm';
}
