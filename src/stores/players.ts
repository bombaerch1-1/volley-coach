/** Optionale Spielerverwaltung (Name, Geschlecht, optionale Spielstärke 1–5). Daten bleiben lokal. */
import { create } from 'zustand';
import { repo, type Player } from '../data/db';
import { uid } from '../lib/id';

interface PlayersState {
  loaded: boolean;
  players: Player[];
  load: () => Promise<void>;
  add: (p: Omit<Player, 'id' | 'updatedAt'>) => Promise<void>;
  update: (p: Player) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const usePlayers = create<PlayersState>()((set, get) => ({
  loaded: false,
  players: [],
  load: async () => {
    const players = await repo('players').list();
    set({ loaded: true, players: players.sort((a, b) => a.name.localeCompare(b.name, 'de')) });
  },
  add: async (p) => {
    const saved = await repo('players').put({ ...p, id: uid('p'), updatedAt: Date.now() });
    set({ players: [...get().players, saved].sort((a, b) => a.name.localeCompare(b.name, 'de')) });
  },
  update: async (p) => {
    const saved = await repo('players').put(p);
    set({ players: get().players.map((x) => (x.id === p.id ? saved : x)) });
  },
  remove: async (id) => {
    await repo('players').remove(id);
    set({ players: get().players.filter((x) => x.id !== id) });
  },
}));
