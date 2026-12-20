/**
 * 2D-Spielfeld (SVG, Einheiten = Meter). Team A unten (y > 0), Team B oben.
 * Querformat: Feld wird gedreht, Team A rechts.
 */
import { forwardRef, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import type { BoardArrow, BoardPlayer, BoardZone, Gender, Vec2 } from '../../domain/schema';

export type Orientation = 'vertical' | 'horizontal';

const TEAM_FILL = { A: '#15803d', B: '#1d4ed8', C: '#52525b' } as const;
const TEAM_FILL_F = { A: '#4ade80', B: '#60a5fa', C: '#a1a1aa' } as const;
const ZONE = { green: '#22c55e', red: '#ef4444', yellow: '#facc15', blue: '#3b82f6', white: '#f8fafc' } as const;

interface Props {
  orientation?: Orientation;
  children?: ReactNode;
  /** halbes Feld (Team A) zeigen */
  half?: boolean;
  netLabel?: string;
  onPointerDown?: (e: RPointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (e: RPointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (e: RPointerEvent<SVGSVGElement>) => void;
  className?: string;
  title?: string;
}

export const Court2D = forwardRef<SVGSVGElement, Props>(function Court2D(
  { orientation = 'vertical', children, half, netLabel, onPointerDown, onPointerMove, onPointerUp, className, title },
  ref,
) {
  const vertical = orientation === 'vertical';
  const yMin = half ? -1.5 : -11;
  const vb = vertical ? `-6.5 ${yMin} 13 ${11 - yMin}` : `${yMin} -6.5 ${11 - yMin} 13`;
  return (
    <svg
      ref={ref}
      viewBox={vb}
      className={className}
      role="img"
      aria-label={title ?? 'Volleyballfeld'}
      style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block', userSelect: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <defs>
        <marker id="arr-run" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
        </marker>
        <marker id="arr-ball" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#ca8a04" />
        </marker>
        <marker id="arr-attack" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#dc2626" />
        </marker>
      </defs>
      <g transform={vertical ? undefined : 'rotate(-90)'}>
        <rect x={-6.5} y={-11} width={13} height={22} fill="#c9a77a" />
        <rect x={-4.5} y={-9} width={9} height={18} fill="#e6914a" stroke="#fff" strokeWidth={0.06} />
        <line x1={-4.5} x2={4.5} y1={-3} y2={-3} stroke="#fff" strokeWidth={0.05} />
        <line x1={-4.5} x2={4.5} y1={3} y2={3} stroke="#fff" strokeWidth={0.05} />
        <line x1={-5.2} x2={5.2} y1={0} y2={0} stroke="#111" strokeWidth={0.12} />
        <circle cx={-5.1} cy={0} r={0.12} fill="#475569" />
        <circle cx={5.1} cy={0} r={0.12} fill="#475569" />
        <line x1={-4.5} x2={-4.5} y1={-0.35} y2={0.35} stroke="#dc2626" strokeWidth={0.08} />
        <line x1={4.5} x2={4.5} y1={-0.35} y2={0.35} stroke="#dc2626" strokeWidth={0.08} />
        {netLabel && (
          <text x={5.4} y={0.2} fontSize={0.45} fill="#111" fontWeight={700}>
            {netLabel}
          </text>
        )}
        {children}
      </g>
    </svg>
  );
});

/** part: 'rect' nur Fläche, 'label' nur Beschriftung (über den Spielern zeichnen), sonst beides */
export function ZoneRect({ zone, rotateText, part }: { zone: BoardZone; rotateText?: boolean; part?: 'rect' | 'label' }) {
  const [x1, y1, x2, y2] = zone.rect;
  const c = ZONE[zone.color];
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  // Quer gedreht: Text waagerecht lassen, wenn er in die Zone passt, sonst entlang der langen Seite.
  const w = Math.abs(x2 - x1) - 0.2;
  const h = Math.abs(y2 - y1) - 0.2;
  const n = (zone.label?.length ?? 1) * 0.55;
  const upright = rotateText && h / n >= 0.28;
  const fontSize = Math.max(0.22, Math.min(0.42, (upright ? h : w) / n));
  return (
    <g>
      {part !== 'label' && <rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} fill={c} fillOpacity={0.3} stroke={c} strokeWidth={0.05} />}
      {part !== 'rect' && zone.label && (
        <text x={cx} y={cy} fontSize={Math.max(0.2, fontSize)} textAnchor="middle" dominantBaseline="middle" fill="#111" fontWeight={700} transform={upright ? `rotate(90 ${cx} ${cy})` : undefined} paintOrder="stroke" stroke="#fff" strokeWidth={0.08} strokeOpacity={0.85} pointerEvents="none">
          {zone.label}
        </text>
      )}
    </g>
  );
}

export function ArrowLine({ arrow, rotateText }: { arrow: BoardArrow; rotateText?: boolean }) {
  const { from, to, kind } = arrow;
  const color = kind === 'ball' ? '#ca8a04' : kind === 'attack' ? '#dc2626' : kind === 'serve' ? '#7c3aed' : '#111827';
  const marker = kind === 'ball' || kind === 'serve' ? 'url(#arr-ball)' : kind === 'attack' ? 'url(#arr-attack)' : 'url(#arr-run)';
  const mx = (from[0] + to[0]) / 2;
  const my = (from[1] + to[1]) / 2;
  return (
    <g style={{ color }}>
      <line
        x1={from[0]}
        y1={from[1]}
        x2={to[0]}
        y2={to[1]}
        stroke={color}
        strokeWidth={kind === 'attack' ? 0.11 : 0.07}
        strokeDasharray={kind === 'run' ? '0.3 0.18' : kind === 'serve' ? '0.08 0.14' : undefined}
        strokeLinecap="round"
        markerEnd={marker}
      />
      {arrow.label && (
        <text x={mx} y={my - 0.2} fontSize={0.38} textAnchor="middle" fill={color} fontWeight={700} transform={rotateText ? `rotate(90 ${mx} ${my - 0.2})` : undefined} paintOrder="stroke" stroke="#fff" strokeWidth={0.08}>
          {arrow.label}
        </text>
      )}
    </g>
  );
}

export function PlayerMarker({
  p,
  rotateText,
  heading,
  dragging,
  onPointerDown,
}: {
  p: Pick<BoardPlayer, 'id' | 'team' | 'g' | 'label' | 'highlight'> & { pos: Vec2 };
  rotateText?: boolean;
  heading?: number;
  dragging?: boolean;
  onPointerDown?: (e: RPointerEvent<SVGGElement>) => void;
}) {
  const [x, y] = p.pos;
  const g: Gender = p.g;
  const fill = g === 'f' ? TEAM_FILL_F[p.team] : TEAM_FILL[p.team];
  const textFill = g === 'f' ? '#052e16' : '#fff';
  const r = 0.42;
  return (
    <g transform={`translate(${x} ${y})`} onPointerDown={onPointerDown} style={{ cursor: onPointerDown ? 'grab' : undefined }} data-player={p.id}>
      {onPointerDown && <circle r={0.9} fill="transparent" />}
      {p.highlight && <circle r={0.62} fill="none" stroke="#facc15" strokeWidth={0.12} />}
      {heading !== undefined && <path d="M -0.18 -0.5 L 0 -0.85 L 0.18 -0.5 z" fill="#facc15" transform={`rotate(${(heading * 180) / Math.PI})`} />}
      {g === 'm' ? (
        <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={0.1} fill={fill} stroke={dragging ? '#facc15' : '#fff'} strokeWidth={0.07} />
      ) : (
        <circle r={r} fill={fill} stroke={dragging ? '#facc15' : '#fff'} strokeWidth={0.07} />
      )}
      {p.label && (
        <text fontSize={p.label.length > 2 ? 0.32 : 0.44} textAnchor="middle" dominantBaseline="central" fill={p.team === 'C' ? '#fff' : textFill} fontWeight={800} transform={rotateText ? 'rotate(90)' : undefined}>
          {p.label}
        </text>
      )}
    </g>
  );
}

/** Bildschirmkoordinaten → Feldkoordinaten (berücksichtigt Drehung im Querformat) */
export function toCourt(svg: SVGSVGElement, clientX: number, clientY: number, orientation: Orientation): Vec2 {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const m = svg.getScreenCTM();
  if (!m) return [0, 0];
  const p = pt.matrixTransform(m.inverse());
  const v: Vec2 = orientation === 'vertical' ? [p.x, p.y] : [-p.y, p.x];
  return [Math.max(-9, Math.min(9, round(v[0]))), Math.max(-14, Math.min(14, round(v[1])))];
}

const round = (n: number) => Math.round(n * 10) / 10;
