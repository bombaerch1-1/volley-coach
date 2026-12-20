import { describe, expect, it } from 'vitest';
import { applyAlt, compileScene, evaluate, parseScene, actorPaths, ballPath } from './timeline';
import { validateScene } from './validate';
import { joints } from './body';
import { contactPhase, touchPose } from './poses';
import { BALL_RADIUS } from './constants';

const rally = parseScene({
  actors: [
    { id: 'S', team: 'B', g: 'm', pos: [-2, -10] },
    { id: 'R', team: 'A', g: 'f', pos: [1, 6.5] },
    { id: 'Z', team: 'A', g: 'm', pos: [1.5, 1] },
    { id: 'H', team: 'A', g: 'f', pos: [-3.5, 3.5] },
  ],
  moves: [{ a: 'H', t: 2.6, to: [-3.3, 0.8], style: 'approach' }],
  touches: [
    { t: 1, a: 'S', act: 'serve' },
    { t: 2.4, a: 'R', act: 'pass' },
    { t: 4, a: 'Z', act: 'set' },
    { t: 5.4, a: 'H', act: 'attack', to: [1, -6] },
  ],
  cues: [{ t: 4, cp: 0, a: 'Z' }],
});

describe('Animations-Engine', () => {
  it('berechnet Ballkontakte exakt an den Kontaktpunkten', () => {
    const cs = compileScene(rally);
    for (const tc of cs.touches) {
      const f = evaluate(cs, tc.t);
      const b = f.balls[0];
      expect(b.visible).toBe(true);
      expect(b.pos[0]).toBeCloseTo(tc.point[0], 5);
      expect(b.pos[1]).toBeCloseTo(tc.point[1], 5);
      expect(b.pos[2]).toBeCloseTo(tc.point[2], 5);
    }
  });

  it('erzeugt eine Wurfparabel mit Erdbeschleunigung', () => {
    const cs = compileScene(rally);
    const a = evaluate(cs, 2.9).balls[0].pos[2];
    const b = evaluate(cs, 3.2).balls[0].pos[2];
    const c = evaluate(cs, 3.5).balls[0].pos[2];
    // zweite Differenz = -g * dt²
    expect(a - 2 * b + c).toBeCloseTo(-9.81 * 0.09, 4);
  });

  it('lässt Spieler beim Angriff abspringen und Richtung Ziel blicken', () => {
    const cs = compileScene(rally);
    const f = evaluate(cs, 5.4);
    const h = f.actors.find((a) => a.id === 'H')!;
    expect(h.motion).toBe('attack');
    expect(h.z).toBeGreaterThan(0.3);
  });

  it('bewegt Spieler entlang der Laufwege', () => {
    const cs = compileScene(rally);
    const before = evaluate(cs, 2.5).actors.find((a) => a.id === 'H')!;
    const after = evaluate(cs, 4.5).actors.find((a) => a.id === 'H')!;
    expect(before.y).toBeCloseTo(3.5);
    expect(after.y).toBeCloseTo(0.8);
    expect(actorPaths(cs)[0].points).toHaveLength(2);
  });

  it('zeigt Coaching-Hinweise im relevanten Moment', () => {
    const cs = compileScene(rally);
    expect(evaluate(cs, 4.5).cues).toHaveLength(1);
    expect(evaluate(cs, 1).cues).toHaveLength(0);
  });

  it('leitet die Schleifendauer aus den Ereignissen ab', () => {
    const cs = compileScene(rally);
    expect(cs.duration).toBeGreaterThan(6);
    expect(cs.duration).toBeLessThan(9);
  });

  it('akzeptiert eine plausible Szene ohne Fehler', () => {
    expect(validateScene(rally).filter((i) => i.level === 'error')).toEqual([]);
  });

  it('erkennt einen Ball, der durchs Netz geht', () => {
    const bad = parseScene({
      actors: [
        { id: 'A', team: 'A', pos: [0, 2] },
        { id: 'B', team: 'B', pos: [0, -2] },
      ],
      touches: [
        { t: 0.5, a: 'A', act: 'pass' },
        { t: 0.9, a: 'B', act: 'pass', to: [0, -5] },
      ],
    });
    expect(validateScene(bad).some((i) => i.message.includes('durchs Netz'))).toBe(true);
  });

  it('erkennt unbekannte Akteure und zu schnelle Laufwege', () => {
    const bad = parseScene({
      actors: [{ id: 'A', team: 'A', pos: [0, 2] }],
      moves: [{ a: 'A', t: 0, to: [0, 8], d: 0.3 }],
      touches: [{ t: 1, a: 'X', act: 'pass' }],
    });
    expect(validateScene(bad).some((i) => i.message.includes('unbekannter Akteur'))).toBe(true);
    const fast = parseScene({ actors: [{ id: 'A', team: 'A', pos: [0, 2] }], moves: [{ a: 'A', t: 0, to: [0, 8], d: 0.3 }] });
    expect(validateScene(fast).some((i) => i.message.includes('zu schnell'))).toBe(true);
  });

  it('wendet die Falsch-Variante zum Vergleich an', () => {
    const scene = parseScene({
      actors: [{ id: 'A', team: 'A', pos: [0, 2] }],
      poses: [{ t: 0, a: 'A', pose: 'squat', d: 2 }],
      wrong: { label: 'Knie nach innen', poses: [{ t: 0, a: 'A', pose: 'lunge', d: 2 }] },
    });
    const alt = applyAlt(scene, scene.wrong);
    expect(alt.poses[0].pose).toBe('lunge');
  });

  it('führt Bälle nach dem Fangen beim Spieler mit', () => {
    const scene = parseScene({
      actors: [
        { id: 'T', team: 'C', pos: [0, 0.5] },
        { id: 'A', team: 'A', pos: [0, 5] },
      ],
      moves: [{ a: 'A', t: 2.5, to: [2, 5], style: 'shuffle' }],
      touches: [
        { t: 0.5, a: 'T', act: 'toss' },
        { t: 1.6, a: 'A', act: 'catch' },
      ],
    });
    const cs = compileScene(scene);
    const f = evaluate(cs, 3.5);
    const a = f.actors.find((x) => x.id === 'A')!;
    expect(f.balls[0].pos[0]).toBeCloseTo(a.x, 5);
    expect(ballPath(cs).length).toBeGreaterThan(5);
  });

  it('legt den Ball beim Kontakt an Hand bzw. Unterarme der Figur', () => {
    const cs = compileScene(rally);
    for (const tc of cs.touches) {
      const a = evaluate(cs, tc.t).actors.find((x) => x.id === tc.actor)!;
      const j = joints(touchPose(tc.act, contactPhase(tc.act)), { x: a.x, y: a.y, z: a.z, heading: a.heading, g: a.g });
      const hand = tc.act === 'attack' || tc.act === 'serve' ? j.handR : j.handL.map((v, i) => (v + j.handR[i]) / 2);
      // three.js-Koordinaten (x, Höhe, y) → Feld (x, y, Höhe)
      const d = Math.hypot(hand[0] - tc.point[0], hand[2] - tc.point[1], hand[1] - tc.point[2]);
      expect(d, `${tc.act} von ${tc.actor}`).toBeLessThan(0.3);
    }
  });

  it('trifft den Angriff über der Netzkante und erhöht dafür den Sprung', () => {
    const cs = compileScene(rally);
    const atk = cs.touches.find((t) => t.act === 'attack')!;
    expect(atk.point[2]).toBeGreaterThan(cs.netHeight + BALL_RADIUS);
    expect(atk.jump).toBeGreaterThan(0.3);
  });

  it('wirft den Ball beim Aufschlag aus der Hand an und trifft ihn darüber', () => {
    const cs = compileScene(rally);
    const serve = cs.touches[0];
    const before = evaluate(cs, serve.t - 1.0).balls[0];
    expect(before.holder).toBe('S');
    const toss = evaluate(cs, serve.t - 0.4).balls[0];
    expect(toss.holder).toBeUndefined();
    expect(toss.pos[2]).toBeGreaterThan(serve.point[2]);
  });
});

