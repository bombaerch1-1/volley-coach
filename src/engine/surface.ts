/** Standflächen: Matten, Kästen und Bänke, auf denen Figuren stehen, statt darin zu versinken. */
import type { SceneObject } from '../domain/schema';
import { BENCH_HEIGHT, BENCH_SIZE, BOX_HEIGHT, BOX_SIZE, MAT_HEIGHT, SOFTMAT_HEIGHT, SOFTMAT_SINK } from './constants';

export interface Surface {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  h: number;
  /** schmale, hohe Standfläche: Füße bleiben innerhalb der Kante */
  raised: boolean;
}

const fromRect = (x1: number, y1: number, x2: number, y2: number, h: number, raised: boolean): Surface => ({
  x0: Math.min(x1, x2),
  x1: Math.max(x1, x2),
  y0: Math.min(y1, y2),
  y1: Math.max(y1, y2),
  h,
  raised,
});

export function surfacesOf(objects: SceneObject[]): Surface[] {
  const out: Surface[] = [];
  for (const o of objects) {
    const size = o.kind === 'box' ? BOX_SIZE : o.kind === 'bench' ? BENCH_SIZE : undefined;
    const h = o.kind === 'box' ? BOX_HEIGHT : o.kind === 'bench' ? BENCH_HEIGHT : o.kind === 'mat' ? MAT_HEIGHT : o.kind === 'softmat' ? SOFTMAT_HEIGHT - SOFTMAT_SINK : 0;
    if (!h) continue;
    if (o.rect) out.push(fromRect(...o.rect, h, o.kind !== 'mat' && o.kind !== 'softmat'));
    else if (o.pos && size) out.push(fromRect(o.pos[0] - size[0] / 2, o.pos[1] - size[1] / 2, o.pos[0] + size[0] / 2, o.pos[1] + size[1] / 2, h, true));
  }
  return out;
}

/** höchste Standfläche an einer Stelle (`margin` vergrößert die Flächen) */
export function surfaceAt(list: Surface[], x: number, y: number, margin = 0): Surface | undefined {
  let best: Surface | undefined;
  for (const s of list) if (x >= s.x0 - margin && x <= s.x1 + margin && y >= s.y0 - margin && y <= s.y1 + margin && (!best || s.h > best.h)) best = s;
  return best;
}
export const heightAt = (list: Surface[], x: number, y: number, margin = 0) => surfaceAt(list, x, y, margin)?.h ?? 0;
