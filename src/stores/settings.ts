import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Level } from '../domain/schema';

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  netHeight: number;
  voice: boolean;
  voiceURI?: string;
  beeps: boolean;
  volume: number;
  musicVolume: number;
  defaultLevel: Level;
  minWomen: number;
  usePlayers: boolean;
  /** Schriftgröße im Trainingsmodus (1 = Standard) */
  trainingScale: number;
  set: (patch: Partial<Omit<Settings, 'set'>>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      theme: 'system',
      netHeight: 2.35,
      voice: true,
      beeps: true,
      volume: 1,
      musicVolume: 0.6,
      defaultLevel: 'freizeit',
      minWomen: 3,
      usePlayers: false,
      trainingScale: 1,
      set: (patch) => set(patch),
    }),
    { name: 'vc-settings', version: 1 },
  ),
);

export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#070a08' : '#14532d');
}
