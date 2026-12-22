/**
 * Spielfigur: setzt den Zustand der Engine in ein Skelett um und zeigt das Figurenmodell.
 * Frauen: hellerer Trikotton und Zopf; Männer: dunklerer Trikotton. Team C (Trainer): grau mit Kappe.
 */
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ActorState, CompiledScene } from '../../engine/timeline';
import { groundFeet } from '../../engine/timeline';
import { genderScale } from '../../engine/constants';
import { lerpPose, poseFor, ZERO, type Pose } from '../../engine/poses';
import { ballPoint, poseFeet, skeleton, type BallGrip } from '../../engine/body';
import { FootPlanter } from '../../engine/gait';
import { applySkeleton, bodyMaterial, createRig, figureGeometry, outlineMaterial } from './figureModel';
import { labelTexture } from './textures';

export const TEAM_COLORS = {
  A: { m: '#15803d', f: '#3fcf74', x: '#22a355' },
  B: { m: '#1d4ed8', f: '#60a5fa', x: '#3b82f6' },
  C: { m: '#52525b', f: '#71717a', x: '#52525b' },
} as const;
const SKIN = ['#f1c7a5', '#d9a47a', '#a06a45'];
const HAIR = ['#3b2416', '#1c1917', '#8a5a2b', '#5b3a1e'];

const G = {
  shadow: new THREE.CircleGeometry(0.34, 24),
  ring: new THREE.RingGeometry(0.46, 0.54, 40),
  view: new THREE.ConeGeometry(0.16, 0.5, 3),
};
const shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false });
const ringMat = new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
const viewMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.55, depthWrite: false });

export interface FigureHandle {
  /** @param dt vergangene Szenenzeit (in Zeitlupe entsprechend kürzer) */
  update(a: ActorState, dt: number, smooth: boolean, highlight: boolean, showView: boolean, camera: THREE.Vector3, ghost: boolean): void;
  /** Ballposition (Feldkoordinaten) für einen gehaltenen Ball – an den Händen der aktuell gezeigten Haltung */
  ballAt(grip: BallGrip): [number, number, number];
}

/** Dauer der Überblendung, wenn eine neue Bewegung beginnt (s) */
const BLEND = 0.2;

interface Props {
  cs: CompiledScene;
  id: string;
  team: 'A' | 'B' | 'C';
  g: 'f' | 'm' | 'x';
  label?: string;
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const Figure = forwardRef<FigureHandle, Props>(function Figure({ cs, id, team, g, label }, ref) {
  const s = genderScale(g);
  const shadow = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const view = useRef<THREE.Mesh>(null!);
  const tag = useRef<THREE.Sprite>(null);
  const state = useRef({ pose: { ...ZERO } as Pose, from: { ...ZERO } as Pose, motion: '', alpha: 1, blend: 1, heading: 0, init: false, pulse: 0, x: 0, y: 0, z: 0, look: null as [number, number, number] | null });
  const planter = useRef(new FootPlanter());

  const rig = useMemo(() => {
    const h = hash(id);
    const geometry = figureGeometry({
      shirt: TEAM_COLORS[team][g],
      trim: team === 'C' ? '#d4d4d8' : '#ffffff',
      shorts: team === 'C' ? '#27272a' : '#1f2937',
      skin: SKIN[h % SKIN.length],
      hair: HAIR[h % HAIR.length],
      shoe: team === 'A' ? '#dcfce7' : team === 'B' ? '#dbeafe' : '#e4e4e7',
      ponytail: g === 'f',
      cap: team === 'C',
    });
    const sk = createRig();
    const make = (m: THREE.Material, cast: boolean) => {
      const mesh = new THREE.SkinnedMesh(geometry, m);
      mesh.bind(sk, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = cast;
      return mesh;
    };
    // eigenes Material je Figur, damit sie einzeln durchscheinend werden kann
    return { sk, body: make(bodyMaterial.clone(), true), outline: make(outlineMaterial, false) };
  }, [id, team, g]);
  const labelTex = useMemo(() => (label ? labelTexture(label, team) : null), [label, team]);

  useImperativeHandle(ref, () => ({
    update(a, dt, smooth, highlight, showView, camera, ghost) {
      const st = state.current;
      const live = smooth && st.init;
      const target = poseFor(a);
      // Haltung exakt aus der Engine; nur beim Wechsel der Bewegung kurz überblenden
      if (!live) st.blend = 1;
      else if (a.motion !== st.motion) {
        st.from = { ...st.pose };
        st.blend = 0;
      }
      st.motion = a.motion;
      st.blend = Math.min(1, st.blend + dt / BLEND);
      const w = st.blend * st.blend * (3 - 2 * st.blend);
      st.pose = w >= 1 ? target : lerpPose(st.from, target, w);
      // Blickrichtung über den kürzesten Winkel glätten
      let dh = a.heading - st.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      st.heading += dh * (live ? 1 - Math.exp(-dt * 16) : 1);
      const lk = live ? 1 - Math.exp(-dt * 12) : 1;
      const want = a.look ?? ([a.x + Math.sin(st.heading) * 4, a.y - Math.cos(st.heading) * 4, a.ground + 1.6] as [number, number, number]);
      st.look = st.look ? [st.look[0] + (want[0] - st.look[0]) * lk, st.look[1] + (want[1] - st.look[1]) * lk, st.look[2] + (want[2] - st.look[2]) * lk] : want;
      st.init = true;
      st.x = a.x;
      st.y = a.y;
      st.z = a.z;

      const at = { x: a.x, y: a.y, z: a.z, heading: st.heading, g };
      const wish = a.gait ? a.gait.feet : groundFeet(cs, a, poseFeet(a.drive ? st.pose : target, at));
      if (!live) planter.current.reset();
      const feet = planter.current.update(wish, a.drive, dt);
      const k = skeleton(st.pose, at, feet, st.look);
      applySkeleton(rig.sk, k);
      st.alpha += ((ghost ? 0.16 : 1) - st.alpha) * (live ? 1 - Math.exp(-dt * 9) : 1);
      const m = rig.body.material as THREE.MeshLambertMaterial;
      const solid = st.alpha > 0.97;
      if (m.transparent === solid) {
        m.transparent = !solid;
        m.needsUpdate = true;
      }
      m.opacity = solid ? 1 : st.alpha;
      rig.outline.visible = solid;
      if (tag.current) tag.current.material.opacity = solid ? 1 : st.alpha * 2;

      const air = Math.max(0, a.z - a.ground);
      const px = k.pelvis.p[0];
      const py = k.pelvis.p[2];
      shadow.current.position.set(px, a.ground + 0.012, py);
      shadow.current.scale.setScalar(1 - Math.min(0.5, air * 0.6));
      st.pulse += dt;
      ring.current.visible = highlight;
      if (highlight) {
        ring.current.position.set(px, a.ground + 0.02, py);
        ring.current.scale.setScalar(1 + 0.08 * Math.sin(st.pulse * 6));
      }
      if (tag.current) {
        // Kürzel über Kopf bzw. Händen, damit es Arme und Ball nicht verdeckt
        const top = Math.max(k.head.p[1] + 0.27 * s, k.armL.c[1] + 0.2, k.armR.c[1] + 0.2);
        const size = Math.max(0.22, Math.min(0.42, camera.distanceTo(tag.current.position) * 0.03));
        tag.current.position.set(k.head.p[0], top + size * 0.75, k.head.p[2]);
        tag.current.scale.set(size, size, 1);
      }
      view.current.visible = showView && a.team !== 'C';
      if (showView) {
        const hx = Math.sin(st.heading);
        const hy = -Math.cos(st.heading);
        view.current.position.set(a.x + hx * 0.85, a.ground + 0.03, a.y + hy * 0.85);
        view.current.rotation.set(-Math.PI / 2, 0, -st.heading + Math.PI);
      }
    },
    ballAt(grip) {
      const st = state.current;
      return ballPoint(st.pose, { x: st.x, y: st.y, z: st.z, heading: st.heading, g }, grip);
    },
  }));

  return (
    <>
      <mesh ref={shadow} geometry={G.shadow} material={shadowMat} rotation-x={-Math.PI / 2} renderOrder={1} />
      <mesh ref={ring} geometry={G.ring} material={ringMat} rotation-x={-Math.PI / 2} visible={false} renderOrder={2} />
      <mesh ref={view} geometry={G.view} material={viewMat} visible={false} renderOrder={2} />
      <primitive object={rig.body} />
      <primitive object={rig.outline} />
      {labelTex && (
        <sprite ref={tag}>
          <spriteMaterial map={labelTex} depthTest={false} transparent />
        </sprite>
      )}
    </>
  );
});
