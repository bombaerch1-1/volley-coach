/**
 * Musik-Player für lokale Audiodateien (IndexedDB). Ein globales <audio>-Element,
 * damit Musik beim Wechsel zwischen Ansichten weiterläuft. Ansagen/Signale ducken die Lautstärke.
 */
import { create } from 'zustand';
import { repo, type Playlist, type Track } from '../../data/db';
import { onDuck } from '../../lib/audio';
import { useSettings } from '../../stores/settings';
import { uid } from '../../lib/id';
import { useBeat } from '../../lib/beat';

export type MusicPhase = Playlist['phase'];
export const PHASE_LABEL: Record<MusicPhase, string> = {
  aufwaermen: 'Aufwärmen',
  zwischen: 'Zwischenübungen / Athletik',
  hit: 'HIT / Power Jumping',
  cooldown: 'Cool-down',
  frei: 'Freie Playlist',
};

interface MusicState {
  tracks: Omit<Track, 'blob'>[];
  playlists: Playlist[];
  playing: boolean;
  queue: string[];
  index: number;
  currentName: string | null;
  activePlaylist: string | null;
  loaded: boolean;
  load: () => Promise<void>;
  importFiles: (files: FileList | File[]) => Promise<number>;
  removeTrack: (id: string) => Promise<void>;
  savePlaylist: (p: Playlist) => Promise<void>;
  createPlaylist: (name: string, phase: MusicPhase) => Promise<Playlist>;
  deletePlaylist: (id: string) => Promise<void>;
  playPlaylist: (id: string) => Promise<void>;
  playPhase: (phase: MusicPhase) => Promise<boolean>;
  playTrack: (id: string) => Promise<void>;
  toggle: () => void;
  next: () => Promise<void>;
  stop: () => void;
}

let audio: HTMLAudioElement | null = null;
let objectUrl: string | null = null;
let ducked = false;

function el(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('ended', () => void useMusic.getState().next());
    onDuck((d) => {
      ducked = d;
      applyVolume();
    });
    useSettings.subscribe(applyVolume);
  }
  return audio;
}

function applyVolume() {
  if (!audio) return;
  const v = useSettings.getState().musicVolume;
  audio.volume = Math.max(0, Math.min(1, ducked ? v * 0.2 : v));
}

async function loadInto(id: string): Promise<string | null> {
  const t = await repo('tracks').get(id);
  if (!t) return null;
  useBeat.getState().stop(); // nie zwei Musikquellen gleichzeitig
  const a = el();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(t.blob);
  a.src = objectUrl;
  applyVolume();
  return t.name;
}

export const useMusic = create<MusicState>()((set, get) => ({
  tracks: [],
  playlists: [],
  playing: false,
  queue: [],
  index: 0,
  currentName: null,
  activePlaylist: null,
  loaded: false,
  async load() {
    const [tracks, playlists] = await Promise.all([repo('tracks').list(), repo('playlists').list()]);
    set({
      tracks: tracks.map(({ blob: _b, ...rest }) => rest).sort((a, b) => a.name.localeCompare(b.name, 'de')),
      playlists: playlists.sort((a, b) => a.name.localeCompare(b.name, 'de')),
      loaded: true,
    });
  },
  async importFiles(files) {
    let n = 0;
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('audio/') && !/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(f.name)) continue;
      await repo('tracks').put({ id: uid('trk'), updatedAt: Date.now(), name: f.name.replace(/\.[^.]+$/, ''), blob: f, type: f.type || 'audio/mpeg' });
      n++;
    }
    await get().load();
    return n;
  },
  async removeTrack(id) {
    await repo('tracks').remove(id);
    for (const p of get().playlists) {
      if (p.trackIds.includes(id)) await repo('playlists').put({ ...p, trackIds: p.trackIds.filter((t) => t !== id) });
    }
    await get().load();
  },
  async savePlaylist(p) {
    await repo('playlists').put(p);
    await get().load();
  },
  async createPlaylist(name, phase) {
    const p: Playlist = { id: uid('pl'), updatedAt: Date.now(), name, phase, trackIds: [] };
    await repo('playlists').put(p);
    await get().load();
    return p;
  },
  async deletePlaylist(id) {
    await repo('playlists').remove(id);
    await get().load();
  },
  async playPlaylist(id) {
    const p = get().playlists.find((x) => x.id === id);
    if (!p || !p.trackIds.length) return;
    set({ queue: p.trackIds, index: 0, activePlaylist: id });
    const name = await loadInto(p.trackIds[0]);
    set({ currentName: name });
    await el().play().catch(() => undefined);
    set({ playing: !el().paused });
  },
  async playPhase(phase) {
    if (!get().loaded) await get().load();
    const p = get().playlists.find((x) => x.phase === phase && x.trackIds.length);
    if (!p) return false;
    if (get().activePlaylist === p.id && get().playing) return true;
    await get().playPlaylist(p.id);
    return true;
  },
  async playTrack(id) {
    set({ queue: [id], index: 0, activePlaylist: null });
    const name = await loadInto(id);
    set({ currentName: name });
    await el().play().catch(() => undefined);
    set({ playing: !el().paused });
  },
  toggle() {
    const a = el();
    if (!a.src) return;
    useBeat.getState().stop();
    if (a.paused) void a.play().then(() => set({ playing: true }));
    else {
      a.pause();
      set({ playing: false });
    }
  },
  async next() {
    const { queue, index } = get();
    if (!queue.length) return;
    const i = (index + 1) % queue.length;
    set({ index: i });
    const name = await loadInto(queue[i]);
    set({ currentName: name });
    await el().play().catch(() => undefined);
    set({ playing: !el().paused });
  },
  stop() {
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    set({ playing: false });
  },
}));
