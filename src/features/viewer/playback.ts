/** Abspielsteuerung, gemeinsam für 3D- und 2D-Ansicht. Die Zeit wird vom Render-Loop vorangetrieben. */
import { useSyncExternalStore } from 'react';

export interface PlaybackSnapshot {
  t: number;
  playing: boolean;
  speed: number;
  duration: number;
}

export class Playback {
  t = 0;
  playing = true;
  speed = 1;
  duration = 1;
  loop = true;
  /** true, wenn sich die Zeit sprunghaft geändert hat (Haltungen ohne Glättung setzen) */
  jumped = true;
  private listeners = new Set<() => void>();
  private snap: PlaybackSnapshot = { t: 0, playing: true, speed: 1, duration: 1 };
  private lastEmit = 0;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.snap;

  private emit(force = false) {
    const now = performance.now();
    if (!force && now - this.lastEmit < 90) return;
    this.lastEmit = now;
    this.snap = { t: this.t, playing: this.playing, speed: this.speed, duration: this.duration };
    this.listeners.forEach((l) => l());
  }

  setDuration(d: number) {
    this.duration = Math.max(0.1, d);
    if (this.t > this.duration) this.t = 0;
    this.emit(true);
  }
  tick(dt: number) {
    if (!this.playing) return;
    this.t += Math.min(dt, 0.1) * this.speed;
    if (this.t >= this.duration) {
      if (this.loop) {
        this.t = 0;
        this.jumped = true;
      } else {
        this.t = this.duration;
        this.playing = false;
        this.emit(true);
      }
    }
    this.emit();
  }
  play() {
    if (this.t >= this.duration) this.t = 0;
    this.playing = true;
    this.emit(true);
  }
  pause() {
    this.playing = false;
    this.emit(true);
  }
  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }
  seek(t: number) {
    this.t = Math.max(0, Math.min(this.duration, t));
    this.jumped = true;
    this.emit(true);
  }
  step(dir: 1 | -1, size = 0.1) {
    this.playing = false;
    this.seek(this.t + dir * size);
  }
  setSpeed(s: number) {
    this.speed = s;
    this.emit(true);
  }
  restart() {
    this.seek(0);
    this.play();
  }
}

export function usePlaybackState(pb: Playback): PlaybackSnapshot {
  return useSyncExternalStore(pb.subscribe, pb.getSnapshot, pb.getSnapshot);
}
