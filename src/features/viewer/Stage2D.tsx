/** 2D-Darstellung einer Animation (Rückfallebene ohne WebGL, Editor-Vorschau, Druck). */
import { useEffect, useMemo, useState } from 'react';
import type { Scene } from '../../domain/schema';
import { actorPaths, compileScene, evaluate } from '../../engine/timeline';
import { ArrowLine, Court2D, PlayerMarker, ZoneRect, type Orientation } from '../court/Court2D';
import type { Playback } from './playback';
import type { Layers } from './layers';

interface Props {
  scene: Scene;
  playback?: Playback;
  /** feste Zeit (ohne Playback), z. B. für Druck/Vorschaubild */
  at?: number;
  netHeight: number;
  orientation?: Orientation;
  layers?: Partial<Layers>;
  title?: string;
}

export default function Stage2D({ scene, playback, at, netHeight, orientation = 'vertical', layers = {}, title }: Props) {
  const cs = useMemo(() => compileScene(scene, netHeight), [scene, netHeight]);
  const [t, setT] = useState(at ?? 0);
  useEffect(() => {
    if (!playback) return;
    playback.setDuration(cs.duration);
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      playback.tick((now - last) / 1000);
      last = now;
      setT(playback.t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playback, cs]);
  const time = at ?? t;
  const f = evaluate(cs, time);
  const rot = orientation === 'horizontal';
  const paths = layers.paths !== false ? actorPaths(cs) : [];
  return (
    <Court2D orientation={orientation} half={scene.view === 'half'} title={title}>
      {scene.objects
        .filter((o) => o.rect && (o.kind === 'mat' || o.kind === 'softmat'))
        .map((o, i) => {
          const [x0, y0, x1, y1] = o.rect!;
          return <rect key={`m${i}`} x={Math.min(x0, x1)} y={Math.min(y0, y1)} width={Math.abs(x1 - x0)} height={Math.abs(y1 - y0)} rx={0.08} fill={o.kind === 'softmat' ? '#1d4ed8' : '#0f766e'} stroke="#fff" strokeWidth={0.05} />;
        })}
      {layers.zones !== false &&
        scene.objects
          .filter((o) => o.rect && (o.kind === 'zone' || o.kind === 'target'))
          .map((o, i) => <ZoneRect key={i} zone={{ rect: o.rect!, color: o.color ?? 'yellow', label: o.label }} rotateText={rot} part="rect" />)}
      {scene.objects
        .filter((o) => o.pos && o.kind !== 'zone')
        .map((o, i) => (
          <circle key={`o${i}`} cx={o.pos![0]} cy={o.pos![1]} r={o.kind === 'box' ? 0.4 : 0.16} fill={o.kind === 'box' ? '#a16207' : '#f97316'} />
        ))}
      {scene.objects
        .filter((o) => o.from && o.to)
        .map((o, i) => (
          <line key={`l${i}`} x1={o.from![0]} y1={o.from![1]} x2={o.to![0]} y2={o.to![1]} stroke="#fff" strokeWidth={0.06} strokeDasharray="0.2 0.15" />
        ))}
      {paths.map((p) =>
        p.points.slice(1).map((q, i) => <ArrowLine key={`${p.id}-${i}`} arrow={{ from: p.points[i], to: q, kind: 'run' }} rotateText={rot} />),
      )}
      {f.actors.map((a) => (
        <PlayerMarker key={a.id} p={{ id: a.id, team: a.team, g: a.g, label: a.label, pos: [a.x, a.y], highlight: f.cues.some((c) => c.actor === a.id) }} heading={layers.view ? a.heading : undefined} rotateText={rot} />
      ))}
      {layers.zones !== false &&
        scene.objects
          .filter((o) => o.rect && o.label && (o.kind === 'zone' || o.kind === 'target'))
          .map((o, i) => <ZoneRect key={`zl${i}`} zone={{ rect: o.rect!, color: o.color ?? 'yellow', label: o.label }} rotateText={rot} part="label" />)}
      {f.balls
        .filter((b) => b.visible)
        .map((b) => (
          <g key={b.id}>
            <ellipse cx={b.pos[0]} cy={b.pos[1]} rx={0.16} ry={0.1} fill="rgba(0,0,0,0.3)" />
            <circle cx={b.pos[0]} cy={b.pos[1] - (rot ? 0 : b.pos[2] * 0.25)} r={0.17 + b.pos[2] * 0.03} fill="#facc15" stroke="#1d4ed8" strokeWidth={0.05} transform={rot ? `translate(${b.pos[2] * 0.25} 0)` : undefined} />
          </g>
        ))}
    </Court2D>
  );
}
