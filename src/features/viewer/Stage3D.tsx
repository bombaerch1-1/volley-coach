/**
 * 3D-Bühne: maßstabsgetreues Feld (9 × 18 m), Netz mit einstellbarer Höhe, Antennen, Figuren, Ball,
 * Objekte und didaktische Ebenen. Wird per Code-Splitting erst bei Bedarf geladen.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Scene, SceneObject } from '../../domain/schema';
import { actorPaths, ballPath, compileScene, evaluate, type CompiledScene } from '../../engine/timeline';
import { BALL_RADIUS } from '../../engine/constants';
import { Figure, type FigureHandle } from './Figure';
import type { Playback } from './playback';
import { antennaTexture, ballTexture, floorTexture, netTexture, textTexture } from './textures';

export type CameraPreset = 'trainer' | 'bird' | 'player' | 'free';

export interface Layers {
  paths: boolean;
  ball: boolean;
  zones: boolean;
  view: boolean;
  timing: boolean;
  cues: boolean;
}

export const DEFAULT_LAYERS: Layers = { paths: true, ball: false, zones: true, view: false, timing: true, cues: true };

interface StageProps {
  scene: Scene;
  playback: Playback;
  netHeight: number;
  camera: CameraPreset;
  layers: Layers;
  /** aktive Cues (Akteur-IDs) werden hervorgehoben */
  onFrame?: (activeCueActors: string[]) => void;
  dark?: boolean;
}

const line = (pts: THREE.Vector3[], color: string, opacity = 1, dashed = false) => {
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const m = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.35, gapSize: 0.2, transparent: true, opacity })
    : new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
  const l = new THREE.Line(geo, m);
  if (dashed) l.computeLineDistances();
  return l;
};

function Court({ netHeight, showNet }: { netHeight: number; showNet: boolean }) {
  const group = useMemo(() => {
    const g = new THREE.Group();
    const lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const addLine = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.006, z);
      g.add(m);
    };
    const W = 0.05;
    addLine(-4.5 + W / 2, 0, W, 18);
    addLine(4.5 - W / 2, 0, W, 18);
    addLine(0, -9 + W / 2, 9, W);
    addLine(0, 9 - W / 2, 9, W);
    addLine(0, 0, 9, W);
    addLine(0, -3, 9, W);
    addLine(0, 3, 9, W);
    // gestrichelte Verlängerung der Angriffslinien
    for (const z of [-3, 3]) for (const side of [-1, 1]) for (let i = 0; i < 5; i++) addLine(side * (4.5 + 0.25 + i * 0.35), z, 0.15, W);
    return g;
  }, []);
  const netTex = useMemo(() => netTexture(), []);
  const antTex = useMemo(() => antennaTexture(), []);
  const floor = useMemo(() => floorTexture(), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow>
        <planeGeometry args={[40, 50]} />
        <meshLambertMaterial color="#4b5563" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
        <planeGeometry args={[15, 24]} />
        <meshLambertMaterial map={floor} color="#d6b88d" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.003}>
        <planeGeometry args={[9, 18]} />
        <meshLambertMaterial color="#e6914a" />
      </mesh>
      <primitive object={group} />
      {showNet && (
        <group>
          {[-5.1, 5.1].map((x) => (
            <mesh key={x} position={[x, 1.25, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 2.5, 10]} />
              <meshLambertMaterial color="#cbd5e1" />
            </mesh>
          ))}
          <mesh position={[0, netHeight - 0.5, 0]}>
            <planeGeometry args={[9.6, 1]} />
            <meshBasicMaterial map={netTex} transparent side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh position={[0, netHeight - 0.035, 0]}>
            <boxGeometry args={[9.6, 0.07, 0.02]} />
            <meshLambertMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, netHeight - 1, 0]}>
            <boxGeometry args={[9.6, 0.04, 0.02]} />
            <meshLambertMaterial color="#f8fafc" />
          </mesh>
          {[-4.5, 4.5].map((x) => (
            <mesh key={x} position={[x, netHeight + 0.3, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 1.8, 6]} />
              <meshBasicMaterial map={antTex} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

const ZONE_COLORS: Record<string, string> = { green: '#22c55e', red: '#ef4444', yellow: '#facc15', blue: '#3b82f6', white: '#f8fafc' };

function Label3D({ text, position }: { text: string; position: [number, number, number] }) {
  const { tex, aspect } = useMemo(() => textTexture(text), [text]);
  return (
    <sprite position={position} scale={[0.36 * aspect, 0.36, 1]}>
      <spriteMaterial map={tex} depthTest={false} transparent />
    </sprite>
  );
}

function SceneObjects({ objects, showZones }: { objects: SceneObject[]; showZones: boolean }) {
  return (
    <group>
      {objects.map((o, i) => {
        const c = ZONE_COLORS[o.color ?? 'yellow'];
        if ((o.kind === 'zone' || o.kind === 'target' || o.kind === 'mat' || o.kind === 'ladder') && o.rect) {
          const [x1, y1, x2, y2] = o.rect;
          const w = Math.abs(x2 - x1);
          const d = Math.abs(y2 - y1);
          const cx = (x1 + x2) / 2;
          const cz = (y1 + y2) / 2;
          if (o.kind === 'zone' && !showZones) return null;
          if (o.kind === 'mat')
            return (
              <mesh key={i} position={[cx, 0.03, cz]}>
                <boxGeometry args={[w, 0.06, d]} />
                <meshLambertMaterial color="#2563eb" />
              </mesh>
            );
          if (o.kind === 'ladder')
            return (
              <group key={i}>
                {Array.from({ length: Math.max(2, Math.round(Math.max(w, d) / 0.45) + 1) }).map((_, k, arr) => {
                  const u = k / (arr.length - 1);
                  const along = d >= w;
                  return (
                    <mesh key={k} rotation-x={-Math.PI / 2} position={[along ? cx : x1 + (x2 - x1) * u, 0.01, along ? y1 + (y2 - y1) * u : cz]}>
                      <planeGeometry args={[along ? w : 0.04, along ? 0.04 : d]} />
                      <meshBasicMaterial color="#facc15" />
                    </mesh>
                  );
                })}
              </group>
            );
          return (
            <group key={i}>
              <mesh rotation-x={-Math.PI / 2} position={[cx, 0.012, cz]}>
                <planeGeometry args={[w, d]} />
                <meshBasicMaterial color={c} transparent opacity={o.kind === 'target' ? 0.55 : 0.3} depthWrite={false} />
              </mesh>
              {o.label && <Label3D text={o.label} position={[cx, 0.35, cz]} />}
            </group>
          );
        }
        if ((o.kind === 'line' || o.kind === 'band') && o.from && o.to) {
          const pts = [new THREE.Vector3(o.from[0], o.kind === 'band' ? 1.2 : 0.015, o.from[1]), new THREE.Vector3(o.to[0], o.kind === 'band' ? 1.2 : 0.015, o.to[1])];
          return <primitive key={i} object={line(pts, o.kind === 'band' ? '#facc15' : c, 1, o.kind === 'line')} />;
        }
        const p = o.pos ?? [0, 0];
        switch (o.kind) {
          case 'cone':
            return (
              <mesh key={i} position={[p[0], 0.15, p[1]]}>
                <coneGeometry args={[0.12, 0.3, 14]} />
                <meshLambertMaterial color={o.color ? c : '#f97316'} />
              </mesh>
            );
          case 'hoop':
            return (
              <mesh key={i} position={[p[0], 0.02, p[1]]} rotation-x={-Math.PI / 2}>
                <torusGeometry args={[0.38, 0.02, 6, 28]} />
                <meshLambertMaterial color={o.color ? c : '#ef4444'} />
              </mesh>
            );
          case 'box':
            return (
              <mesh key={i} position={[p[0], 0.4, p[1]]}>
                <boxGeometry args={[1, 0.8, 0.6]} />
                <meshLambertMaterial color="#a16207" />
              </mesh>
            );
          case 'bench':
            return (
              <mesh key={i} position={[p[0], 0.2, p[1]]}>
                <boxGeometry args={[3, 0.1, 0.3]} />
                <meshLambertMaterial color="#b45309" />
              </mesh>
            );
          case 'ballcart':
            return (
              <group key={i} position={[p[0], 0, p[1]]}>
                <mesh position-y={0.5}>
                  <boxGeometry args={[0.8, 0.8, 0.5]} />
                  <meshLambertMaterial color="#374151" wireframe />
                </mesh>
                {[-0.2, 0, 0.2].map((x) => (
                  <mesh key={x} position={[x, 0.75, 0]}>
                    <sphereGeometry args={[BALL_RADIUS, 12, 8]} />
                    <meshLambertMaterial color="#facc15" />
                  </mesh>
                ))}
              </group>
            );
          case 'target':
            return (
              <mesh key={i} position={[p[0], 0.012, p[1]]} rotation-x={-Math.PI / 2}>
                <ringGeometry args={[0.3, 0.6, 24]} />
                <meshBasicMaterial color={c} transparent opacity={0.7} />
              </mesh>
            );
          default:
            return null;
        }
      })}
    </group>
  );
}

function Paths({ cs, showPaths, showBall }: { cs: CompiledScene; showPaths: boolean; showBall: boolean }) {
  const objs = useMemo(() => {
    const out: THREE.Object3D[] = [];
    if (showPaths) {
      for (const p of actorPaths(cs)) {
        const color = p.team === 'A' ? '#16a34a' : p.team === 'B' ? '#2563eb' : '#52525b';
        const pts = p.points.map((q) => new THREE.Vector3(q[0], 0.02, q[1]));
        out.push(line(pts, color, 0.95, true));
        // Pfeilspitze
        const a = p.points[p.points.length - 2];
        const b = p.points[p.points.length - 1];
        const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 3), new THREE.MeshBasicMaterial({ color }));
        cone.position.set(b[0], 0.03, b[1]);
        cone.rotation.set(Math.PI / 2, ang, 0, 'YXZ');
        out.push(cone);
      }
    }
    if (showBall) {
      const pts = ballPath(cs, undefined, 0.04).map((q) => new THREE.Vector3(q[0], q[2], q[1]));
      if (pts.length > 1) out.push(line(pts, '#facc15', 0.85));
    }
    return out;
  }, [cs, showPaths, showBall]);
  return (
    <group>
      {objs.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
    </group>
  );
}

const CAMS: Record<Exclude<CameraPreset, 'free'>, Record<'full' | 'half' | 'hall', { pos: [number, number, number]; target: [number, number, number]; fov: number }>> = {
  trainer: {
    full: { pos: [17.5, 11.5, 4.5], target: [0, 0.4, 0.6], fov: 46 },
    half: { pos: [12.5, 8, 9.5], target: [0, 0.6, 4.2], fov: 44 },
    hall: { pos: [18, 12.5, 5], target: [0, 0.3, 0.8], fov: 48 },
  },
  bird: {
    full: { pos: [0, 30, 0.01], target: [0, 0, 0], fov: 40 },
    half: { pos: [0, 18, 4.51], target: [0, 0, 4.5], fov: 40 },
    hall: { pos: [0, 30, 0.01], target: [0, 0, 0], fov: 44 },
  },
  player: {
    full: { pos: [0.5, 1.9, 12.5], target: [0, 1.6, 0], fov: 60 },
    half: { pos: [0.5, 1.9, 11], target: [0, 1.4, 2], fov: 62 },
    hall: { pos: [0.5, 1.9, 12.5], target: [0, 1.3, 0], fov: 60 },
  },
};

function CameraRig({ preset, view }: { preset: CameraPreset; view: 'full' | 'half' | 'hall' }) {
  const { camera, size } = useThree();
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const anim = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; fovFrom: number; fovTo: number; u: number } | null>(null);
  useEffect(() => {
    if (preset === 'free') return;
    const c = CAMS[preset][view];
    const cam = camera as THREE.PerspectiveCamera;
    // schmale Hochformat-Ansichten etwas weiter zurück
    const portrait = size.width < size.height * 0.9 ? 1.35 : 1;
    const to = new THREE.Vector3(...c.pos);
    const tTo = new THREE.Vector3(...c.target);
    to.sub(tTo).multiplyScalar(portrait).add(tTo);
    const tFrom = controls.current ? controls.current.target.clone() : tTo.clone();
    anim.current = { from: cam.position.clone(), to, tFrom, tTo, fovFrom: cam.fov, fovTo: c.fov, u: 0 };
  }, [preset, view, camera, size.width, size.height]);
  useFrame((_, dt) => {
    const a = anim.current;
    if (!a) return;
    a.u = Math.min(1, a.u + dt / 0.6);
    const e = 1 - (1 - a.u) ** 3;
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.lerpVectors(a.from, a.to, e);
    cam.fov = a.fovFrom + (a.fovTo - a.fovFrom) * e;
    cam.updateProjectionMatrix();
    const target = new THREE.Vector3().lerpVectors(a.tFrom, a.tTo, e);
    if (controls.current) {
      controls.current.target.copy(target);
      controls.current.update();
    } else cam.lookAt(target);
    if (a.u >= 1) anim.current = null;
  });
  return <OrbitControls ref={controls} enabled={preset === 'free'} enableDamping maxPolarAngle={Math.PI / 2.05} minDistance={3} maxDistance={45} />;
}

function Actors({ cs, playback, layers, onFrame }: { cs: CompiledScene; playback: Playback; layers: Layers; onFrame?: (ids: string[]) => void }) {
  const refs = useRef(new Map<string, FigureHandle>());
  const ballRefs = useRef(new Map<string, THREE.Group>());
  const shadowRefs = useRef(new Map<string, THREE.Mesh>());
  const lastCue = useRef('');
  const ballTex = useMemo(() => ballTexture(), []);
  const actors = useMemo(() => [...cs.actors.values()], [cs]);

  useFrame((_, dt) => {
    playback.tick(dt);
    const f = evaluate(cs, playback.t);
    const smooth = playback.playing && !playback.jumped;
    playback.jumped = false;
    const cueActors = layers.cues ? f.cues.filter((c) => c.actor).map((c) => c.actor!) : [];
    for (const a of f.actors) refs.current.get(a.id)?.update(a, dt, smooth, cueActors.includes(a.id), layers.view);
    for (const b of f.balls) {
      const g = ballRefs.current.get(b.id);
      const sh = shadowRefs.current.get(b.id);
      if (!g || !sh) continue;
      g.visible = b.visible;
      sh.visible = b.visible;
      if (b.visible) {
        g.position.set(b.pos[0], b.pos[2], b.pos[1]);
        g.rotation.x += dt * 6;
        g.rotation.z += dt * 3;
        sh.position.set(b.pos[0], 0.011, b.pos[1]);
        sh.scale.setScalar(Math.max(0.4, 1 - b.pos[2] * 0.12));
      }
    }
    const key = cueActors.join(',') + '|' + f.cues.map((c) => c.cp ?? c.text).join(',');
    if (key !== lastCue.current) {
      lastCue.current = key;
      onFrame?.(cueActors);
    }
  });

  return (
    <group>
      {actors.map((a) => (
        <Figure
          key={a.id}
          id={a.id}
          team={a.team}
          g={a.g}
          label={a.label}
          ref={(h) => {
            if (h) refs.current.set(a.id, h);
            else refs.current.delete(a.id);
          }}
        />
      ))}
      {cs.balls.map((b) => (
        <group key={b.id}>
          <group
            ref={(g) => {
              if (g) ballRefs.current.set(b.id, g);
            }}
          >
            <mesh>
              <sphereGeometry args={[BALL_RADIUS, 20, 14]} />
              <meshLambertMaterial map={ballTex} />
            </mesh>
          </group>
          <mesh
            ref={(m) => {
              if (m) shadowRefs.current.set(b.id, m);
            }}
            rotation-x={-Math.PI / 2}
          >
            <circleGeometry args={[0.13, 16]} />
            <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function Stage3D({ scene, playback, netHeight, camera, layers, onFrame, dark }: StageProps) {
  const cs = useMemo(() => compileScene(scene, netHeight), [scene, netHeight]);
  useEffect(() => playback.setDuration(cs.duration), [cs, playback]);
  return (
    <Canvas
      dpr={[1, Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 1)]}
      camera={{ position: [17.5, 11.5, 4.5], fov: 46, near: 0.1, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ background: dark ? '#0b0f0c' : '#dfe7e2', touchAction: 'none' }}
      aria-label="3D-Animation der Übung"
      role="img"
    >
      <hemisphereLight args={['#ffffff', '#6b7280', 1.6]} />
      <directionalLight position={[6, 14, 8]} intensity={1.6} />
      <Court netHeight={cs.netHeight} showNet={!scene.noNet} />
      <SceneObjects objects={scene.objects} showZones={layers.zones} />
      <Paths cs={cs} showPaths={layers.paths} showBall={layers.ball} />
      <Actors cs={cs} playback={playback} layers={layers} onFrame={onFrame} />
      <CameraRig preset={camera} view={scene.view} />
    </Canvas>
  );
}
