/** Trainingspläne (inkl. eigener Vorlagen) und durchgeführte Einheiten (Historie). */
import { create } from 'zustand';
import type { TrainingPlan } from '../domain/schema';
import { repo, type TrainingSession } from '../data/db';

interface PlansState {
  loaded: boolean;
  plans: TrainingPlan[];
  sessions: TrainingSession[];
  load: () => Promise<void>;
  savePlan: (p: TrainingPlan) => Promise<TrainingPlan>;
  deletePlan: (id: string) => Promise<void>;
  saveSession: (s: TrainingSession) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
}

export const usePlans = create<PlansState>()((set, get) => ({
  loaded: false,
  plans: [],
  sessions: [],
  load: async () => {
    const [plans, sessions] = await Promise.all([repo('plans').list(), repo('sessions').list()]);
    set({
      loaded: true,
      plans: plans.map((r) => r.plan).sort((a, b) => b.updatedAt - a.updatedAt),
      sessions: sessions.sort((a, b) => b.startedAt - a.startedAt),
    });
  },
  savePlan: async (p) => {
    const plan = { ...p, updatedAt: Date.now() };
    await repo('plans').put({ id: plan.id, updatedAt: plan.updatedAt, plan });
    set({ plans: [plan, ...get().plans.filter((x) => x.id !== plan.id)] });
    return plan;
  },
  deletePlan: async (id) => {
    await repo('plans').remove(id);
    set({ plans: get().plans.filter((x) => x.id !== id) });
  },
  saveSession: async (s) => {
    const saved = await repo('sessions').put(s);
    set({ sessions: [saved, ...get().sessions.filter((x) => x.id !== s.id)].sort((a, b) => b.startedAt - a.startedAt) });
  },
  deleteSession: async (id) => {
    await repo('sessions').remove(id);
    set({ sessions: get().sessions.filter((x) => x.id !== id) });
  },
}));
