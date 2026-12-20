import type { Exercise } from '../../domain/schema';
import { t } from '../../i18n';

export function searchText(e: Exercise): string {
  return [e.title, e.summary, e.goal, e.tags.join(' '), t.category[e.category], ...e.focus.map((f) => t.focus[f.focus]), ...e.variants.map((v) => v.name)].join(' ');
}

export const FOCUS_COLORS: Record<string, string> = {
  aufschlag: '#7c3aed',
  annahme: '#0891b2',
  zuspiel: '#ca8a04',
  angriff: '#dc2626',
  block: '#1d4ed8',
  feldabwehr: '#ea580c',
  stellungsspiel: '#0d9488',
  kommunikation: '#14b8a6',
  spielverstaendnis: '#4f46e5',
  athletik: '#16a34a',
  mobilitaet: '#65a30d',
};

export function formatMin(m: number): string {
  if (m < 1) return `${Math.round(m * 60)} s`;
  if (!Number.isInteger(m)) {
    const s = Math.round((m % 1) * 60);
    return `${Math.floor(m)}:${String(s).padStart(2, '0')} min`;
  }
  return `${m} min`;
}
