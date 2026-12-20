/** Bildschirm wach halten (Screen Wake Lock, iPadOS ≥ 16.4) und Vollbild. */
let lock: WakeLockSentinel | null = null;
let wanted = false;

async function acquire() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
  } catch {
    lock = null;
  }
}

function onVisible() {
  if (wanted && document.visibilityState === 'visible') void acquire();
}

export async function keepAwake(on: boolean) {
  wanted = on;
  if (on) {
    document.addEventListener('visibilitychange', onVisible);
    await acquire();
  } else {
    document.removeEventListener('visibilitychange', onVisible);
    await lock?.release().catch(() => undefined);
    lock = null;
  }
}

export const wakeLockSupported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

export async function enterFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
  try {
    if (el.requestFullscreen) await el.requestFullscreen();
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
  } catch {
    /* iPad-Safari im Browser: als Home-Bildschirm-App läuft die App ohnehin randlos */
  }
}

export async function exitFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
}

export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
