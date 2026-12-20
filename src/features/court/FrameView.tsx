/** Statisches bzw. animiertes 2D-Bild einer Spielsituation (Taktik-Schritte, Regelkarten, Quizfragen). */
import { useEffect, useState } from 'react';
import type { BoardFrame } from '../../domain/schema';
import { ArrowLine, Court2D, PlayerMarker, ZoneRect, type Orientation } from './Court2D';

export function useOrientation(): Orientation {
  const get = (): Orientation => (window.innerWidth >= 900 && window.innerWidth > window.innerHeight ? 'horizontal' : 'vertical');
  const [o, setO] = useState<Orientation>(get);
  useEffect(() => {
    const fn = () => setO(get());
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);
  return o;
}

export function FrameView({ frame, orientation = 'vertical', half, title, duration = 900 }: { frame: BoardFrame; orientation?: Orientation; half?: boolean; title?: string; duration?: number }) {
  const rot = orientation === 'horizontal';
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const tr = reduce ? undefined : `transform ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  return (
    <Court2D orientation={orientation} half={half} title={title}>
      {frame.zones.map((z, i) => (
        <ZoneRect key={i} zone={z} rotateText={rot} part="rect" />
      ))}
      {frame.arrows.map((a, i) => (
        <ArrowLine key={`${i}-${a.from.join()}-${a.to.join()}`} arrow={a} rotateText={rot} />
      ))}
      {frame.players.map((p) => (
        <g key={p.id} style={{ transform: `translate(${p.pos[0]}px, ${p.pos[1]}px)`, transition: tr }}>
          <PlayerMarker p={{ ...p, pos: [0, 0] }} rotateText={rot} />
        </g>
      ))}
      {frame.zones.map((z, i) => (
        <ZoneRect key={`l${i}`} zone={z} rotateText={rot} part="label" />
      ))}
      {frame.ball && (
        <g style={{ transform: `translate(${frame.ball[0]}px, ${frame.ball[1]}px)`, transition: tr }} aria-hidden>
          <circle r={0.24} fill="#facc15" stroke="#1d4ed8" strokeWidth={0.07} />
        </g>
      )}
    </Court2D>
  );
}
