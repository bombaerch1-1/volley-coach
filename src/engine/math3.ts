/** Kleine Vektor-/Matrixhilfen (three.js-Achsen: x rechts, y oben, −z vorn), ohne three.js-Abhängigkeit. */
export type V3 = [number, number, number];
/** Rotationsmatrix als Spalten (Bildvektoren der x-, y- und z-Achse) */
export type M3 = [V3, V3, V3];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const mid = (a: V3, b: V3): V3 => mul(add(a, b), 0.5);
export const lerp3 = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t));
export function norm(a: V3): V3 {
  const l = len(a);
  return l < 1e-9 ? [0, 0, 0] : mul(a, 1 / l);
}
export const mv = (m: M3, v: V3): V3 => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];
/** transponierte Matrix · Vektor (= Umrechnung in das lokale System) */
export const mtv = (m: M3, v: V3): V3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const mm = (a: M3, b: M3): M3 => [mv(a, b[0]), mv(a, b[1]), mv(a, b[2])];
export function RX(a: number): M3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [[1, 0, 0], [0, c, s], [0, -s, c]];
}
export function RY(a: number): M3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [[c, 0, -s], [0, 1, 0], [s, 0, c]];
}
export function RZ(a: number): M3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [[c, s, 0], [-s, c, 0], [0, 0, 1]];
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const smooth01 = (u: number) => {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
};
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Basis für ein Glied, das entlang −y zeigt und dessen Vorderseite (−z) zu `front` weist */
export function limbFrame(dir: V3, front: V3): M3 {
  const y = mul(dir, -1);
  let f = sub(front, mul(dir, dot(front, dir)));
  if (dot(f, f) < 1e-8) f = Math.abs(dir[0]) < 0.9 ? sub([1, 0, 0], mul(dir, dir[0])) : sub([0, 0, 1], mul(dir, dir[2]));
  const z = mul(norm(f), -1);
  return [cross(y, z), y, z];
}

/** Zwei-Gelenk-IK: Mittelgelenk zwischen a und c (Längen l1, l2), Beugung Richtung `pole`. */
export function twoBone(a: V3, c: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3 } {
  let d = sub(c, a);
  let L = len(d);
  if (L < 1e-6) {
    d = [0, -1e-6, 0];
    L = 1e-6;
  }
  const dir = mul(d, 1 / L);
  const D = clamp(L, Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.9995);
  const end = add(a, mul(dir, D));
  let p = sub(pole, mul(dir, dot(pole, dir)));
  if (dot(p, p) < 1e-8) p = limbFrame(dir, [0, 0, -1])[0];
  p = norm(p);
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return { mid: add(add(a, mul(dir, x)), mul(p, h)), end };
}
