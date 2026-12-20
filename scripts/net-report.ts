/** Diagnose: Ballflüge, die die Netzebene zu tief überqueren (Akt, Kontakthöhe, Flugzeit). */
import { loadAll } from './load-content';
import { applyAlt, compileScene, flyAt } from '../src/engine/timeline';
import { BALL_RADIUS } from '../src/engine/constants';

const { exercises } = loadAll();
for (const ex of exercises) {
  for (const v of ex.variants) {
    for (const [label, scene] of [['', v.animation], ['/falsch', v.animation.wrong ? applyAlt(v.animation, v.animation.wrong) : undefined]] as const) {
      if (!scene || scene.noNet) continue;
      const cs = compileScene(scene);
      for (const b of cs.balls) {
        for (const s of b.segs) {
          if (s.kind !== 'fly') continue;
          const p1 = flyAt(s, s.t1);
          if (!((s.p0[1] > 0 && p1[1] < 0) || (s.p0[1] < 0 && p1[1] > 0))) continue;
          const u = s.p0[1] / (s.p0[1] - p1[1]);
          const pc = flyAt(s, s.t0 + u * (s.t1 - s.t0));
          if (Math.abs(pc[0]) > 4.5 || pc[2] >= cs.netHeight + BALL_RADIUS) continue;
          const tc = cs.touches.find((t) => Math.abs(t.t - s.t0) < 1e-6 && t.ball === b.id);
          console.log(`${ex.id}/${v.level}${label} t=${s.t0.toFixed(2)} ${tc?.act ?? 'anwurf'} von ${tc?.actor ?? '?'} y=${s.p0[1].toFixed(2)} h=${s.p0[2].toFixed(2)} T=${(s.t1 - s.t0).toFixed(2)} → Netz ${pc[2].toFixed(2)}`);
        }
      }
    }
  }
}
