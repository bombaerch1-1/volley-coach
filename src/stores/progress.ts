/** Lernfortschritt (Taktik-Quiz, Regelkarten) – lokal im Browser. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ProgressState {
  scenarios: Record<string, { correct: number; total: number; at: number }>;
  rules: Record<string, { ok: boolean; at: number }>;
  setScenario: (id: string, correct: number, total: number) => void;
  setRule: (id: string, ok: boolean) => void;
  reset: () => void;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      scenarios: {},
      rules: {},
      setScenario: (id, correct, total) => set((s) => ({ scenarios: { ...s.scenarios, [id]: { correct, total, at: Date.now() } } })),
      setRule: (id, ok) => set((s) => ({ rules: { ...s.rules, [id]: { ok, at: Date.now() } } })),
      reset: () => set({ scenarios: {}, rules: {} }),
    }),
    { name: 'vc-progress', version: 1 },
  ),
);
