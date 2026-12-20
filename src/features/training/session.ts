/** Laufende Trainingseinheit: Zeiger auf Session-ID + aktuellen Abschnitt (überlebt Neuladen). */
export interface ActiveRef {
  sessionId: string;
  index: number;
  /** bereits verstrichene Sekunden im aktuellen Abschnitt */
  elapsed: number;
}

const key = (planId: string) => `vc-active-${planId}`;

export function activeSession(planId: string): ActiveRef | null {
  try {
    const raw = localStorage.getItem(key(planId));
    return raw ? (JSON.parse(raw) as ActiveRef) : null;
  } catch {
    return null;
  }
}

export function setActiveSession(planId: string, ref: ActiveRef | null) {
  if (ref) localStorage.setItem(key(planId), JSON.stringify(ref));
  else localStorage.removeItem(key(planId));
}
