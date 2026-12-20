/**
 * 3D-Bühne: maßstabsgetreues Feld (9 × 18 m), Netz mit einstellbarer Höhe, Antennen, Figuren, Ball,
 * Objekte und didaktische Ebenen. Wird per Code-Splitting erst bei Bedarf geladen.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { Scene, SceneObject } from '../../domain/schema';
import { actorPaths, ballPath, compileScene, evaluate, type CompiledScene } from '../../engine/timeline';
import { BALL_RADIUS } from '../../engine/constants';
import { Figure, type FigureHandle } from './Figure';
import type { Playback } from './playback';
import { antennaTexture, ballTexture, floorTexture, netTexture, textTexture } from './textures';

import type { CameraPreset, Layers } from './layers';
export type { CameraPreset, Layers } from './layers';
export { DEFAULT_LAYERS } from './layers';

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
      {/* Reihenfolge: oberste Fläche zuerst – der Tiefentest verwirft verdeckte Pixel (weniger Überzeichnen) */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} renderOrder={-1}>
        <planeGeometry args={[40, 50]} />
        <meshLambertMaterial color="#4b5563" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} renderOrder={-2}>
        <planeGeometry args={[15, 24]} />
        <meshLambertMaterial map={floor} color="#d6b88d" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.003} renderOrder={-3}>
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

/** Feste Kameras für Spielersicht und als Rückfall */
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

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  maxZ: number;
  /** Punkte (three.js-Koordinaten), die im Bild sein sollen */
  points: THREE.Vector3[];
}

/**
 * Bereich, in dem sich die Übung abspielt: Füße und Köpfe aller Spieler und alle Ballpositionen
 * über die ganze Dauer (Bälle bis 3,6 m – hohe Bögen dürfen kurz oben aus dem Bild) plus Objekte.
 */
export function sceneBounds(cs: CompiledScene): Bounds {
  const pts: THREE.Vector3[] = [];
  const add = (x: number, y: number, z: number) => pts.push(new THREE.Vector3(x, z, y));
  const step = Math.max(0.05, cs.duration / 120);
  const keep = new Set<string>();
  for (let t = 0; t <= cs.duration + 1e-6; t += step) {
    const f = evaluate(cs, t);
    for (const a of f.actors) {
      // gerastert, damit stehende Spieler nicht hundertfach zählen
      const k = `${a.id}:${a.x.toFixed(1)}:${a.y.toFixed(1)}:${a.z.toFixed(1)}`;
      if (keep.has(k)) continue;
      keep.add(k);
      for (const [dx, dy] of [[-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.35]]) add(a.x + dx, a.y + dy, 0);
      add(a.x, a.y, a.z + 2.05);
    }
    for (const ball of f.balls) if (ball.visible) add(ball.pos[0], ball.pos[1], Math.min(3.6, ball.pos[2] + 0.15));
  }
  for (const o of cs.scene.objects) {
    if (o.pos) add(o.pos[0], o.pos[1], o.kind === 'box' ? 0.8 : 0.3);
    if (o.rect) {
      add(o.rect[0], o.rect[1], 0);
      add(o.rect[2], o.rect[3], 0);
      add(o.rect[0], o.rect[3], 0);
      add(o.rect[2], o.rect[1], 0);
    }
    if (o.from) add(o.from[0], o.from[1], 0);
    if (o.to) add(o.to[0], o.to[1], 0);
  }
  if (!pts.length) for (const [x, y] of [[-4.5, -9], [4.5, -9], [-4.5, 9], [4.5, 9]]) add(x, y, 0);
  // Mindestgröße, damit Einzelübungen nicht formatfüllend „kleben“
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.z);
  const b = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), maxZ: Math.max(...pts.map((p) => p.y)) };
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  for (const [dx, dy] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) add(cx + dx, cy + dy, 0);
  return { ...b, points: pts };
}

const tmpCam = new THREE.PerspectiveCamera();

/**
 * Kameraposition, bei der alle Punkte aus Richtung `dir` im Bild sind und die Übung möglichst
 * groß erscheint (Rand 5 %). Das Ziel wird so verschoben, dass der Inhalt mittig liegt.
 */
export function fitCamera(b: Bounds, dir: THREE.Vector3, fov: number, aspect: number, bottomReserve = 0): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const d = dir.clone().normalize();
  const target = new THREE.Vector3((b.minX + b.maxX) / 2, Math.min(1.0, b.maxZ / 2), (b.minY + b.maxY) / 2);
  tmpCam.position.copy(target).add(d);
  tmpCam.up.set(0, 1, 0);
  tmpCam.lookAt(target);
  tmpCam.updateMatrixWorld();
  const right = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 1);
  const tanFull = Math.tan(((fov / 2) * Math.PI) / 180);
  const tanH = (tanFull * aspect) / 1.05;
  // unterer Bildstreifen bleibt für Hinweise frei: Inhalt in [−tanFull + Reserve, tanFull]
  const tanV = (tanFull * (1 - bottomReserve)) / 1.05;
  const centerV = tanFull * bottomReserve;
  const p = new THREE.Vector3();
  let D = 3;
  for (let iter = 0; iter < 4; iter++) {
    // Abstand: jeder Punkt innerhalb des Sichtkegels
    D = 3;
    for (const q of b.points) {
      p.copy(q).sub(target);
      const along = p.dot(d);
      D = Math.max(D, Math.abs(p.dot(right)) / tanH + along, Math.abs(p.dot(up)) / tanV + along);
    }
    // Bildausschnitt mittig ausrichten: Ziel in Richtung der Mitte der projizierten Ausdehnung schieben
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const q of b.points) {
      p.copy(q).sub(target);
      const depth = D - p.dot(d);
      const u = p.dot(right) / depth;
      const v = p.dot(up) / depth;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const shiftU = ((minU + maxU) / 2) * D;
    const shiftV = ((minV + maxV) / 2 - centerV) * D;
    if (Math.abs(shiftU) < 0.02 && Math.abs(shiftV) < 0.02) break;
    target.addScaledVector(right, shiftU).addScaledVector(up, shiftV);
  }
  return { pos: target.clone().addScaledVector(d, D), target };
}

/** Blickrichtungen (vom Ziel zur Kamera) */
const DIRS = {
  // Trainer an der Seitenlinie, erhöht – Feldlänge liegt quer im Bild
  trainerSide: new THREE.Vector3(1, 0.62, 0.18),
  // Hochformat: Trainer hinter der Grundlinie von Team A, leicht seitlich versetzt
  trainerEnd: new THREE.Vector3(0.22, 0.7, 1),
  bird: new THREE.Vector3(0, 1, 0.0005),
};

function CameraRig({ preset, view, bounds }: { preset: CameraPreset; view: 'full' | 'half' | 'hall'; bounds: Bounds }) {
  const { camera, size } = useThree();
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const anim = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; fovFrom: number; fovTo: number; u: number } | null>(null);
  useEffect(() => {
    if (preset === 'free') return;
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    let to: THREE.Vector3;
    let tTo: THREE.Vector3;
    let fov: number;
    if (preset === 'player') {
      const c = CAMS.player[view];
      to = new THREE.Vector3(...c.pos);
      tTo = new THREE.Vector3(...c.target);
      fov = c.fov;
    } else {
      fov = 40;
      // Querformat: von der Seite; Hochformat: von hinten, damit die lange Seite der Übung ins Bild passt
      const spanX = bounds.maxX - bounds.minX;
      const spanY = bounds.maxY - bounds.minY;
      const dir = preset === 'bird' ? DIRS.bird : aspect >= 1 ? (spanY >= spanX * 0.8 ? DIRS.trainerSide : DIRS.trainerEnd) : spanY >= spanX * 1.25 ? DIRS.trainerEnd : DIRS.trainerSide;
      const fit = fitCamera(bounds, dir, fov, aspect, preset === 'bird' ? 0 : 0.14);
      to = fit.pos;
      tTo = fit.target;
    }
    const tFrom = controls.current ? controls.current.target.clone() : tTo.clone();
    anim.current = { from: cam.position.clone(), to, tFrom, tTo, fovFrom: cam.fov, fovTo: fov, u: 0 };
  }, [preset, view, camera, size.width, size.height, bounds]);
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
  return <OrbitControls ref={controls} enabled={preset === 'free'} enableDamping maxPolarAngle={Math.PI / 2.05} minDistance={2} maxDistance={45} />;
}

const FLASH = 0.28;

function Actors({ cs, playback, layers, onFrame }: { cs: CompiledScene; playback: Playback; layers: Layers; onFrame?: (ids: string[]) => void }) {
  const { camera } = useThree();
  const refs = useRef(new Map<string, FigureHandle>());
  const ballRefs = useRef(new Map<string, THREE.Group>());
  const shadowRefs = useRef(new Map<string, THREE.Mesh>());
  const flashRefs = useRef(new Map<string, THREE.Mesh>());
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
        // Gehaltener Ball sitzt an den Händen der gezeigten Figur (auch während Überblendungen)
        const holder = b.holder ? refs.current.get(b.holder) : undefined;
        const p = holder && b.grip ? holder.ballAt(b.grip) : b.pos;
        g.position.set(p[0], p[2], p[1]);
        if (!b.holder) {
          g.rotation.x += dt * 6;
          g.rotation.z += dt * 3;
        }
        sh.position.set(p[0], 0.011, p[1]);
        sh.scale.setScalar(Math.max(0.4, 1 - p[2] * 0.12));
      }
      // Kontakt-Impuls: kurzer Ring um den Ball im Moment der Ballberührung
      const fl = flashRefs.current.get(b.id);
      if (fl) {
        const tc = layers.cues ? cs.touches.find((x) => x.ball === b.id && playback.t >= x.t - 0.04 && playback.t <= x.t + FLASH) : undefined;
        fl.visible = !!tc;
        if (tc) {
          const u = Math.max(0, (playback.t - tc.t + 0.04) / (FLASH + 0.04));
          fl.position.set(tc.point[0], tc.point[2], tc.point[1]);
          fl.scale.setScalar(1 + u * 1.6);
          (fl.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - u);
          fl.lookAt(camera.position);
        }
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
          <mesh
            ref={(m) => {
              if (m) flashRefs.current.set(b.id, m);
            }}
            visible={false}
            renderOrder={3}
          >
            <ringGeometry args={[0.14, 0.2, 28]} />
            <meshBasicMaterial color="#facc15" transparent opacity={0.75} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function Stage3D({ scene, playback, netHeight, camera, layers, onFrame, dark }: StageProps) {
  const cs = useMemo(() => compileScene(scene, netHeight), [scene, netHeight]);
  const bounds = useMemo(() => sceneBounds(cs), [cs]);
  useEffect(() => playback.setDuration(cs.duration), [cs, playback]);
  // Auflösung passt sich an: sinkt die Bildrate, wird mit geringerer Pixeldichte gerendert
  const maxDpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio : 1);
  const [dpr, setDpr] = useState(maxDpr);
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [17.5, 11.5, 4.5], fov: 46, near: 0.1, far: 200 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ background: dark ? '#0b0f0c' : '#dfe7e2', touchAction: 'none' }}
      aria-label="3D-Animation der Übung"
      role="img"
    >
      <PerformanceMonitor bounds={() => [50, 58]} flipflops={4} onDecline={() => setDpr((d) => Math.max(1, d - 0.5))} onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.5))} onFallback={() => setDpr(1)} />
      <hemisphereLight args={['#ffffff', '#6b7280', 1.6]} />
      <directionalLight position={[6, 14, 8]} intensity={1.6} />
      <Court netHeight={cs.netHeight} showNet={!scene.noNet} />
      <SceneObjects objects={scene.objects} showZones={layers.zones} />
      <Paths cs={cs} showPaths={layers.paths} showBall={layers.ball} />
      <Actors cs={cs} playback={playback} layers={layers} onFrame={onFrame} />
      <CameraRig preset={camera} view={scene.view} bounds={bounds} />
    </Canvas>
  );
}
