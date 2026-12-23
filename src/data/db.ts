/**
 * Lokale Datenhaltung (IndexedDB). Alle Zugriffe laufen über Repositories mit einheitlicher
 * Schnittstelle; jeder Datensatz trägt `id`, `updatedAt` und optional `deleted` (Löschmarker).
 * Damit kann später eine Synchronisation (z. B. Last-Write-Wins je Datensatz) ergänzt werden,
 * ohne die Module zu ändern: Ein Sync-Adapter liest `changedSince(ts)` und schreibt per `merge`.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Exercise, TrainingPlan, BoardFrame, Gender } from '../domain/schema';

export interface Entity {
  id: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Player extends Entity {
  name: string;
  g: Exclude<Gender, 'x'>;
  /** optionale Spielstärke 1–5 */
  strength?: number;
  active: boolean;
}

export interface SessionNote {
  t: number;
  text: string;
  itemUid?: string;
}

export interface TrainingSession extends Entity {
  planId: string;
  plan: TrainingPlan;
  date: string;
  startedAt: number;
  endedAt?: number;
  /** anwesende Spieler-IDs (wenn Spielerverwaltung genutzt wird) */
  attendance: string[];
  /** Anzahl ohne Spielerverwaltung */
  attendanceCount?: { women: number; men: number };
  notes: SessionNote[];
  doneItems: string[];
  teamRpe?: number;
  good?: string;
  bad?: string;
}

export interface BoardDrawing {
  kind: 'run' | 'ball';
  points: [number, number][];
}

export interface BoardScene extends Entity {
  name: string;
  frame: BoardFrame;
  drawings: BoardDrawing[];
}

export interface Track extends Entity {
  name: string;
  blob: Blob;
  type: string;
}

export interface Playlist extends Entity {
  name: string;
  phase: 'aufwaermen' | 'zwischen' | 'hit' | 'cooldown' | 'frei';
  trackIds: string[];
}

export interface CustomExercise extends Entity {
  exercise: Exercise;
}

export interface PlanRecord extends Entity {
  plan: TrainingPlan;
}

interface VCDB extends DBSchema {
  exercises: { key: string; value: CustomExercise };
  plans: { key: string; value: PlanRecord };
  sessions: { key: string; value: TrainingSession };
  players: { key: string; value: Player };
  boards: { key: string; value: BoardScene };
  tracks: { key: string; value: Track };
  playlists: { key: string; value: Playlist };
  kv: { key: string; value: { id: string; updatedAt: number; deleted?: boolean; value: unknown } };
}

export type StoreName = 'exercises' | 'plans' | 'sessions' | 'players' | 'boards' | 'tracks' | 'playlists' | 'kv';
export const STORES: StoreName[] = ['exercises', 'plans', 'sessions', 'players', 'boards', 'tracks', 'playlists', 'kv'];

let dbPromise: Promise<IDBPDatabase<VCDB>> | null = null;

export function db(): Promise<IDBPDatabase<VCDB>> {
  if (!dbPromise) {
    dbPromise = openDB<VCDB>('volley-coach', 1, {
      upgrade(d) {
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

/** Nur für Tests: Verbindung zurücksetzen */
export async function _resetDb() {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}

type ValueOf<S extends StoreName> = VCDB[S]['value'];

export interface Repo<S extends StoreName> {
  list(includeDeleted?: boolean): Promise<ValueOf<S>[]>;
  get(id: string): Promise<ValueOf<S> | undefined>;
  put(item: ValueOf<S>): Promise<ValueOf<S>>;
  remove(id: string): Promise<void>;
  changedSince(ts: number): Promise<ValueOf<S>[]>;
  /** Übernimmt Datensätze, wenn sie neuer sind (Last-Write-Wins) */
  merge(items: ValueOf<S>[]): Promise<number>;
  clear(): Promise<void>;
}

export function repo<S extends StoreName>(store: S): Repo<S> {
  return {
    async list(includeDeleted = false) {
      const all = (await (await db()).getAll(store)) as ValueOf<S>[];
      return includeDeleted ? all : all.filter((x) => !x.deleted);
    },
    async get(id) {
      const v = (await (await db()).get(store, id)) as ValueOf<S> | undefined;
      return v && !v.deleted ? v : undefined;
    },
    async put(item) {
      const next = { ...item, updatedAt: Date.now() } as ValueOf<S>;
      await (await db()).put(store, next as never);
      return next;
    },
    async remove(id) {
      const d = await db();
      const cur = (await d.get(store, id)) as ValueOf<S> | undefined;
      if (!cur) return;
      // Binärdaten sofort freigeben, Löschmarker behalten (für Sync)
      const marker = store === 'tracks' ? { id, updatedAt: Date.now(), deleted: true, name: '', blob: new Blob(), type: '' } : { ...cur, deleted: true, updatedAt: Date.now() };
      await d.put(store, marker as never);
    },
    async changedSince(ts) {
      const all = (await (await db()).getAll(store)) as ValueOf<S>[];
      return all.filter((x) => x.updatedAt > ts);
    },
    async merge(items) {
      const d = await db();
      let n = 0;
      for (const it of items) {
        const cur = (await d.get(store, it.id)) as ValueOf<S> | undefined;
        if (!cur || cur.updatedAt < it.updatedAt) {
          await d.put(store, it as never);
          n++;
        }
      }
      return n;
    },
    async clear() {
      await (await db()).clear(store);
    },
  };
}

export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const v = await (await db()).get('kv', key);
  return v ? (v.value as T) : fallback;
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  await (await db()).put('kv', { id: key, updatedAt: Date.now(), value });
}
