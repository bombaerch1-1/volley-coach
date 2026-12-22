import { describe, expect, it } from 'vitest';
import { poseFeet, skeleton } from './body';
import { BOX_HEIGHT, MAT_HEIGHT } from './constants';
import { cameraAt, direct, project } from './director';
import { gaitAt, FootPlanter } from './gait';
import { poseFor } from './poses';
import { heightAt } from './surface';
import { compileScene, evaluate, groundFeet, parseScene, type CompiledScene } from './timeline';

interface RawExercise { id: string; variants: { level: string; animation: Parameters<typeof parseScene>[0] }[] }
const files = import.meta.glob<RawExercise[] | { exercises: RawExercise[] }>('@content/exercises/*.json', { eager: true, import: 'default' });
const scenes = Object.values(files)
  .flatMap((f) => (Array.isArray(f) ? f : f.exercises))
  .flatMap((e) => e.variants.map((v) => ({ id: `${e.id}/${v.level}`, cs: compileScene(parseScene(v.animation)) })));

function bodies(cs: CompiledScene, t: number) {
  return evaluate(cs, t).actors.map((a) => {
    const pose = poseFor(a);
    const at = { x: a.x, y: a.y, z: a.z, heading: a.heading, g: a.g };
    const feet = a.gait?.feet ?? groundFeet(cs, a, poseFeet(pose, at));
    return { a, feet, k: skeleton(pose, at, feet) };
  });
}

describe('Körperbewegung', () => {
  it('prüft alle Übungsszenen', () => expect(scenes.length).toBeGreaterThan(300));

  it('lässt in keiner Szene Füße, Knie oder Hände in Boden, Matte oder Kasten versinken', () => {
    const bad: string[] = [];
    for (const { id, cs } of scenes)
      for (let t = 0; t <= cs.duration; t += 0.31)
        for (const { a, feet, k } of bodies(cs, t)) {
          [k.legL, k.legR].forEach((l, i) => {
            const floor = heightAt(cs.surfaces, feet[i].x, feet[i].y);
            // auf dem Kasten bleiben die Füße auf der Standfläche
            const h = a.ground >= BOX_HEIGHT && !a.gait && a.z - a.ground < 0.005 ? a.ground : Math.min(floor, a.ground);
            if (l.ball[1] < h - 0.02 || l.b[1] < h) bad.push(`${id} ${a.id} t=${t.toFixed(2)} ${a.motion}`);
          });
          for (const m of [k.armL, k.armR]) if (m.c[1] < a.ground - 0.02) bad.push(`${id} ${a.id} Hand t=${t.toFixed(2)} ${a.motion}`);
        }
    expect(bad).toEqual([]);
  });

  it('stellt Figuren auf Matte und Kasten, auch wenn sie dorthin laufen', () => {
    const cs = compileScene(
      parseScene({
        actors: [
          { id: 'M', team: 'A', pos: [0, 6] },
          { id: 'K', team: 'C', pos: [3, 2] },
        ],
        objects: [
          { kind: 'mat', rect: [-1, 2, 1, 4] },
          { kind: 'box', pos: [3, 2] },
        ],
        moves: [{ a: 'M', t: 0, to: [0, 3], style: 'walk' }],
      }),
    );
    const start = bodies(cs, 0);
    const end = bodies(cs, cs.duration);
    expect(start[0].a.ground).toBe(0);
    expect(end[0].a.ground).toBeCloseTo(MAT_HEIGHT);
    expect(end[0].feet[0].h).toBeCloseTo(MAT_HEIGHT);
    for (const f of end[1].feet) {
      expect(f.h).toBeCloseTo(BOX_HEIGHT);
      expect(Math.abs(f.y - 2)).toBeLessThan(0.3);
    }
  });

  it('lässt den Standfuß beim Laufen nicht rutschen', () => {
    for (const style of ['walk', 'run', 'back', 'shuffle'] as const) {
      const heading = style === 'back' ? Math.PI : style === 'shuffle' ? Math.PI / 2 : 0;
      let planted = 0;
      let prev = gaitAt([0, 0], [0, -5], 0, style, heading, () => 0).feet;
      for (let s = 0.005; s <= 1; s += 0.005) {
        const { feet } = gaitAt([0, 0], [0, -5], s, style, heading, () => 0);
        feet.forEach((f, i) => {
          const d = Math.hypot(f.x - prev[i].x, f.y - prev[i].y);
          if (f.h < 1e-6 && prev[i].h < 1e-6) {
            planted++;
            expect(d).toBeLessThan(1e-6);
          }
        });
        prev = feet;
      }
      expect(planted, style).toBeGreaterThan(100);
    }
  });

  it('setzt beim Drehen im Stand einen Schritt, statt die Füße zu verschieben', () => {
    const p = new FootPlanter();
    const foot = (x: number, yaw: number) => ({ x, y: 0, h: 0, yaw, pitch: 0 });
    p.update([foot(-0.2, 0), foot(0.2, 0)], false, 0.016);
    let lifted = 0;
    let last = p.update([foot(-0.2, 0), foot(0.2, 0)], false, 0.016);
    for (let i = 0; i < 60; i++) {
      const f = p.update([foot(-0.5, 1), foot(-0.1, 1)], false, 0.016);
      lifted = Math.max(lifted, f[0].h, f[1].h);
      last = f;
    }
    expect(lifted).toBeGreaterThan(0.03);
    expect(last[0].x).toBeCloseTo(-0.5, 2);
    expect(last[1].h).toBeCloseTo(0, 2);
  });
});

describe('Kamera- und Temporegie', () => {
  it('zeigt bei jedem verfolgten Ballkontakt Spieler und Ball vollständig und groß', () => {
    const bad: string[] = [];
    for (const { id, cs } of scenes) {
      const d = direct(cs);
      for (const h of d.hero) {
        if (h.t > cs.duration) continue;
        const a = evaluate(cs, h.t).actors.find((x) => x.id === h.actor)!;
        const cam = cameraAt(d, h.t, 1.6);
        const top = project(cam, [a.x, a.y, a.z + 1.8], 1.6);
        const feet = project(cam, [a.x, a.y, a.z], 1.6);
        const ball = project(cam, h.point, 1.6);
        const inside = [top, feet, ball].every((p) => Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1);
        const size = (top[1] - feet[1]) / 2;
        if (!inside || size < (h.act.includes('serve') ? 0.36 : 0.2)) bad.push(`${id} ${h.act} t=${h.t} ${size.toFixed(2)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('verlangsamt am Ballkontakt und verlängert Szenen nur begrenzt', () => {
    for (const { id, cs } of scenes) {
      const d = direct(cs);
      const first = d.hero.find((h) => h.act === 'attack' || h.act === 'serve');
      if (first) expect(d.rate(first.t), id).toBeLessThan(0.65);
      expect(d.realDuration, id).toBeLessThan(cs.duration * 2.1);
    }
  });
});
