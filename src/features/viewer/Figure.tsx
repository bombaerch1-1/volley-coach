/**
 * Stilisierte, prozedural erzeugte Spielfigur (keine externen Modelldateien).
 * Frauen: hellerer Trikotton + Zopf; Männer: dunklerer Trikotton. Team C (Trainer): grau mit Kappe.
 */
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { ActorState } from '../../engine/timeline';
import { genderScale } from '../../engine/constants';
import { lerpPose, poseFor, ZERO, type Pose } from '../../engine/poses';
import { ballPoint, BODY, type BallGrip } from '../../engine/body';
import { labelTexture } from './textures';

export const TEAM_COLORS = {
  A: { m: '#15803d', f: '#4ade80', x: '#22a355' },
  B: { m: '#1d4ed8', f: '#60a5fa', x: '#3b82f6' },
  C: { m: '#52525b', f: '#71717a', x: '#52525b' },
} as const;
const SKIN = ['#f1c7a5', '#c99168', '#8d5a3b'];

// Gemeinsame Geometrien (einmal je App)
const G = {
  torso: new THREE.CapsuleGeometry(0.16, 0.3, 4, 10),
  hipsBox: new THREE.CapsuleGeometry(0.15, 0.08, 4, 10),
  head: new THREE.SphereGeometry(0.115, 16, 12),
  upper: new THREE.CapsuleGeometry(0.05, BODY.upper - 0.08, 3, 8),
  lower: new THREE.CapsuleGeometry(0.045, BODY.fore - 0.12, 3, 8),
  hand: new THREE.SphereGeometry(0.052, 10, 8),
  thigh: new THREE.CapsuleGeometry(0.075, 0.32, 3, 8),
  shin: new THREE.CapsuleGeometry(0.06, 0.34, 3, 8),
  foot: new THREE.BoxGeometry(0.1, 0.06, 0.22),
  ponytail: new THREE.CapsuleGeometry(0.045, 0.16, 3, 8),
  cap: new THREE.SphereGeometry(0.125, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  visor: new THREE.BoxGeometry(0.16, 0.015, 0.1),
  shadow: new THREE.CircleGeometry(0.32, 20),
  ring: new THREE.RingGeometry(0.42, 0.52, 32),
  view: new THREE.ConeGeometry(0.16, 0.5, 3),
};
const matCache = new Map<string, THREE.MeshLambertMaterial>();
function mat(color: string) {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    matCache.set(color, m);
  }
  return m;
}
const shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false });
const ringMat = new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
const viewMat = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.55, depthWrite: false });

export interface FigureHandle {
  update(a: ActorState, dt: number, smooth: boolean, highlight: boolean, showView: boolean): void;
  /** Ballposition (Feldkoordinaten) für einen gehaltenen Ball – an den Händen der aktuell gezeigten Haltung */
  ballAt(grip: BallGrip): [number, number, number];
}

/** Dauer der Überblendung, wenn eine neue Bewegung beginnt (s) */
const BLEND = 0.12;

interface Props {
  id: string;
  team: 'A' | 'B' | 'C';
  g: 'f' | 'm' | 'x';
  label?: string;
}

const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const tmpD = new THREE.Vector3();
const tmpX = new THREE.Vector3();
const tmpY = new THREE.Vector3();
const tmpZ = new THREE.Vector3();
const tmpM = new THREE.Matrix4();

/** Richtet ein Glied (Ruhelage nach unten) aus: Beugung nach vorn (theta) und seitlich (phi) */
function aimLimb(obj: THREE.Object3D, theta: number, phi: number, side: number) {
  const cp = Math.cos(phi);
  tmpD.set(side * Math.sin(phi), -Math.cos(theta) * cp, -Math.sin(theta) * cp).normalize();
  tmpX.copy(X).addScaledVector(tmpD, -X.dot(tmpD));
  if (tmpX.lengthSq() < 1e-4) tmpX.copy(Z).addScaledVector(tmpD, -Z.dot(tmpD));
  tmpX.normalize();
  tmpY.copy(tmpD).negate();
  tmpZ.crossVectors(tmpX, tmpY);
  tmpM.makeBasis(tmpX, tmpY, tmpZ);
  obj.quaternion.setFromRotationMatrix(tmpM);
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const Figure = forwardRef<FigureHandle, Props>(function Figure({ id, team, g, label }, ref) {
  const s = genderScale(g);
  const root = useRef<THREE.Group>(null!);
  const pivot = useRef<THREE.Group>(null!);
  const torso = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const shL = useRef<THREE.Group>(null!);
  const shR = useRef<THREE.Group>(null!);
  const elL = useRef<THREE.Group>(null!);
  const elR = useRef<THREE.Group>(null!);
  const hipL = useRef<THREE.Group>(null!);
  const hipR = useRef<THREE.Group>(null!);
  const knL = useRef<THREE.Group>(null!);
  const knR = useRef<THREE.Group>(null!);
  const shadow = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const view = useRef<THREE.Mesh>(null!);
  const state = useRef({ pose: { ...ZERO } as Pose, from: { ...ZERO } as Pose, motion: '', blend: 1, heading: 0, cycle: 0, init: false, pulse: 0, x: 0, y: 0, z: 0 });

  const colors = useMemo(() => {
    const shirt = TEAM_COLORS[team][g];
    const skin = SKIN[hash(id) % SKIN.length];
    return { shirt: mat(shirt), skin: mat(skin), shorts: mat(team === 'C' ? '#27272a' : '#111827'), shoe: mat('#f8fafc'), hair: mat(hash(id) % 2 ? '#3b2416' : '#1c1917'), cap: mat('#18181b') };
  }, [id, team, g]);
  const labelTex = useMemo(() => (label ? labelTexture(label, team) : null), [label, team]);

  useImperativeHandle(ref, () => ({
    update(a, dt, smooth, highlight, showView) {
      const st = state.current;
      // Schrittzyklus aus Geschwindigkeit
      st.cycle += dt * (a.speed * 2.6 + (a.moveStyle === 'shuffle' ? 2 : 0));
      const target = poseFor(a, st.cycle);
      // Haltung exakt aus der Engine; nur beim Wechsel der Bewegung kurz überblenden
      if (!smooth || !st.init) {
        st.blend = 1;
      } else if (a.motion !== st.motion) {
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
      st.heading += dh * (!smooth || !st.init ? 1 : 1 - Math.exp(-dt * 18));
      st.init = true;
      st.x = a.x;
      st.y = a.y;
      st.z = a.z;
      const p = st.pose;

      root.current.position.set(a.x, a.z + p.lift * s, a.y);
      root.current.rotation.y = -st.heading;
      const bodyAmt = Math.min(1, Math.abs(p.body) / 1.5);
      pivot.current.position.y = (BODY.pivot * s - p.crouch * s) * (1 - bodyAmt) + BODY.pivotLow * bodyAmt;
      pivot.current.rotation.x = p.body;
      torso.current.rotation.set(-p.lean, 0, p.side);
      head.current.rotation.x = p.head;
      aimLimb(shL.current, p.shL, p.abL, -1);
      aimLimb(shR.current, p.shR, p.abR, 1);
      elL.current.rotation.x = p.elL;
      elR.current.rotation.x = p.elR;
      aimLimb(hipL.current, p.hipL, p.hipAbL, -1);
      aimLimb(hipR.current, p.hipR, p.hipAbR, 1);
      knL.current.rotation.x = -p.knL;
      knR.current.rotation.x = -p.knR;

      const air = Math.max(0, a.z);
      shadow.current.position.set(a.x, 0.012, a.y);
      shadow.current.scale.setScalar(1 - Math.min(0.5, air * 0.6));
      st.pulse += dt;
      ring.current.visible = highlight;
      if (highlight) {
        ring.current.position.set(a.x, 0.02, a.y);
        ring.current.scale.setScalar(1 + 0.12 * Math.sin(st.pulse * 6));
      }
      view.current.visible = showView && a.team !== 'C';
      if (showView) {
        const hx = Math.sin(st.heading);
        const hy = -Math.cos(st.heading);
        view.current.position.set(a.x + hx * 0.75, 0.03, a.y + hy * 0.75);
        view.current.rotation.set(-Math.PI / 2, 0, -st.heading + Math.PI);
      }
    },
    ballAt(grip) {
      const st = state.current;
      return ballPoint(st.pose, { x: st.x, y: st.y, z: st.z, heading: st.heading, g }, grip);
    },
  }));

  const C = colors;
  return (
    <>
      <mesh ref={shadow} geometry={G.shadow} material={shadowMat} rotation-x={-Math.PI / 2} renderOrder={1} />
      <mesh ref={ring} geometry={G.ring} material={ringMat} rotation-x={-Math.PI / 2} visible={false} renderOrder={2} />
      <mesh ref={view} geometry={G.view} material={viewMat} visible={false} renderOrder={2} />
      <group ref={root}>
        <group ref={pivot}>
          {/* Becken */}
          <mesh geometry={G.hipsBox} material={C.shorts} rotation-z={Math.PI / 2} scale={s} position-y={0.02 * s} />
          <group ref={torso} scale={s}>
            <mesh geometry={G.torso} material={C.shirt} position-y={0.32} />
            <group ref={head} position-y={0.66}>
              <mesh geometry={G.head} material={C.skin} position-y={0.1} />
              {g === 'f' && <mesh geometry={G.ponytail} material={C.hair} position={[0, 0.12, 0.13]} rotation-x={0.6} />}
              {g === 'f' && <mesh geometry={G.cap} material={C.hair} position-y={0.12} scale={[1.02, 0.9, 1.02]} />}
              {team === 'C' && (
                <>
                  <mesh geometry={G.cap} material={C.cap} position-y={0.13} />
                  <mesh geometry={G.visor} material={C.cap} position={[0, 0.13, -0.11]} />
                </>
              )}
              {g !== 'f' && team !== 'C' && <mesh geometry={G.cap} material={C.hair} position-y={0.14} scale={[1.01, 0.55, 1.01]} />}
            </group>
            {labelTex && (
              <sprite position-y={1.15} scale={[0.42, 0.42, 1]}>
                <spriteMaterial map={labelTex} depthTest={false} transparent />
              </sprite>
            )}
            {([-1, 1] as const).map((side) => (
              <group key={side} ref={side < 0 ? shL : shR} position={[side * BODY.shoulderX, BODY.shoulderY, 0]}>
                <mesh geometry={G.upper} material={C.shirt} position-y={-BODY.upper / 2} />
                <group ref={side < 0 ? elL : elR} position-y={-BODY.upper}>
                  <mesh geometry={G.lower} material={C.skin} position-y={-(BODY.fore - 0.04) / 2} />
                  <mesh geometry={G.hand} material={C.skin} position-y={-BODY.fore} />
                </group>
              </group>
            ))}
          </group>
          <group ref={hipL} position={[-0.1 * s, 0, 0]} scale={s}>
            <mesh geometry={G.thigh} material={C.shorts} position-y={-0.22} />
            <group ref={knL} position-y={-0.45}>
              <mesh geometry={G.shin} material={C.skin} position-y={-0.22} />
              <mesh geometry={G.foot} material={C.shoe} position={[0, -0.47, -0.05]} />
            </group>
          </group>
          <group ref={hipR} position={[0.1 * s, 0, 0]} scale={s}>
            <mesh geometry={G.thigh} material={C.shorts} position-y={-0.22} />
            <group ref={knR} position-y={-0.45}>
              <mesh geometry={G.shin} material={C.skin} position-y={-0.22} />
              <mesh geometry={G.foot} material={C.shoe} position={[0, -0.47, -0.05]} />
            </group>
          </group>
        </group>
      </group>
    </>
  );
});
