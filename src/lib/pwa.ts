/** Service Worker registrieren (offline-first). Neue Versionen werden nach Bestätigung aktiviert. */
import { create } from 'zustand';

interface UpdateState {
  needRefresh: boolean;
  offlineReady: boolean;
  update: (() => Promise<void>) | null;
}
export const useUpdate = create<UpdateState>()(() => ({ needRefresh: false, offlineReady: false, update: null }));

export function registerSW() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  import('virtual:pwa-register')
    .then(({ registerSW: reg }) => {
      const update = reg({
        immediate: true,
        onNeedRefresh: () => useUpdate.setState({ needRefresh: true }),
        onOfflineReady: () => useUpdate.setState({ offlineReady: true }),
      });
      useUpdate.setState({ update: () => update(true) });
    })
    .catch(() => undefined);
  // Persistenten Speicher anfragen, damit iPadOS/Browser lokale Daten nicht aufräumen
  navigator.storage?.persist?.().catch(() => undefined);
}
