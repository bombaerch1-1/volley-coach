/** Eingebaute und eigene Inhalte, Favoriten. */
import { create } from 'zustand';
import type { Exercise, RuleCard, TacticScenario, TrainingPlan } from '../domain/schema';
import { loadBuiltinExercises, loadRules, loadTactics, loadTemplates } from '../content/load';
import { kvGet, kvSet, repo } from '../data/db';

interface ContentState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  builtin: Exercise[];
  custom: Exercise[];
  all: Exercise[];
  byId: Map<string, Exercise>;
  tactics: TacticScenario[];
  rules: RuleCard[];
  templates: TrainingPlan[];
  favorites: Set<string>;
  load: () => Promise<void>;
  saveCustom: (ex: Exercise) => Promise<void>;
  deleteCustom: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
}

function index(builtin: Exercise[], custom: Exercise[]) {
  const all = [...builtin, ...custom];
  return { all, byId: new Map(all.map((e) => [e.id, e])) };
}

let loading: Promise<void> | null = null;

export const useContent = create<ContentState>()((set, get) => ({
  status: 'idle',
  builtin: [],
  custom: [],
  all: [],
  byId: new Map(),
  tactics: [],
  rules: [],
  templates: [],
  favorites: new Set(),
  load: () => {
    if (loading) return loading;
    set({ status: 'loading' });
    loading = (async () => {
      try {
        const [builtin, tactics, rules, templates, customRecs, favs] = await Promise.all([
          loadBuiltinExercises(),
          loadTactics(),
          loadRules(),
          loadTemplates(),
          repo('exercises').list(),
          kvGet<string[]>('favorites', []),
        ]);
        const custom = customRecs.map((r) => ({ ...r.exercise, source: 'custom' as const }));
        set({ status: 'ready', builtin, custom, tactics, rules, templates, favorites: new Set(favs), ...index(builtin, custom) });
      } catch (e) {
        console.error(e);
        set({ status: 'error' });
        loading = null;
      }
    })();
    return loading;
  },
  saveCustom: async (ex) => {
    const exercise: Exercise = { ...ex, source: 'custom', updatedAt: Date.now() };
    await repo('exercises').put({ id: ex.id, updatedAt: Date.now(), exercise });
    const custom = [...get().custom.filter((e) => e.id !== ex.id), exercise];
    set({ custom, ...index(get().builtin, custom) });
  },
  deleteCustom: async (id) => {
    await repo('exercises').remove(id);
    const custom = get().custom.filter((e) => e.id !== id);
    set({ custom, ...index(get().builtin, custom) });
  },
  toggleFavorite: async (id) => {
    const favorites = new Set(get().favorites);
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    set({ favorites });
    await kvSet('favorites', [...favorites]);
  },
}));
