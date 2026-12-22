/**
 * Prozedurales Figurenmodell: Jede Figur ist ein einziges Mesh aus Körperteilen, die fest an
 * Knochen hängen (Skinning auf der Grafikkarte). Dadurch sind Gelenke, Hände und Füße gut
 * modelliert und trotzdem nur ein bis zwei Zeichenaufrufe je Figur nötig.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BODY, type LimbChain, type M3, type Skeleton, type V3 } from '../../engine/body';

export const BONES = ['pelvis', 'waist', 'chest', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'siL', 'foL', 'toL', 'thR', 'siR', 'foR', 'toR'] as const;
type BoneName = (typeof BONES)[number];
const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;

export interface Look {
  shirt: string;
  trim: string;
  shorts: string;
  skin: string;
  hair: string;
  shoe: string;
  ponytail: boolean;
  cap: boolean;
}

type Ring = [y: number, rx: number, rz: number, z?: number, x?: number];

/** Körper aus elliptischen Ringen entlang der y-Achse, Enden abgerundet geschlossen */
function loft(rings: Ring[], seg = 14): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const all = rings;
  for (const [y, rx, rz, z = 0, x = 0] of all) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
    }
  }
  const up = rings[rings.length - 1][0] > rings[0][0];
  for (let r = 0; r < all.length - 1; r++)
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i;
      const b = r * seg + ((i + 1) % seg);
      const c = a + seg;
      const d = b + seg;
      if (up) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const cap = (r: number, flip: boolean) => {
    const [y, , , z = 0, x = 0] = all[r];
    const ci = pos.length / 3;
    pos.push(x, y, z);
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i;
      const b = r * seg + ((i + 1) % seg);
      if (flip) idx.push(ci, b, a);
      else idx.push(ci, a, b);
    }
  };
  cap(0, !up);
  cap(all.length - 1, up);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);

function buildGeometry(l: Look): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const put = (bone: BoneName, color: string, g: THREE.BufferGeometry) => {
    g.deleteAttribute('uv');
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      col.set([c.r, c.g, c.b], i * 3);
      si[i * 4] = BI[bone];
      sw[i * 4] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    parts.push(g);
  };

  // Rumpf
  put('pelvis', l.shorts, loft([[-0.13, 0.09, 0.08], [-0.1, 0.15, 0.115], [-0.02, 0.168, 0.125], [0.06, 0.155, 0.112], [0.11, 0.135, 0.098]], 18));
  put('waist', l.shirt, loft([[-0.09, 0.11, 0.08], [-0.05, 0.147, 0.107], [0.03, 0.142, 0.103], [0.1, 0.143, 0.103], [0.16, 0.12, 0.09]], 18));
  put('chest', l.shirt, loft([[0.17, 0.1, 0.08], [0.2, 0.143, 0.103], [0.3, 0.157, 0.112, -0.004], [0.4, 0.178, 0.122, -0.006], [0.47, 0.19, 0.118], [0.53, 0.185, 0.1], [0.575, 0.13, 0.078], [0.6, 0.07, 0.06]], 18));
  put('chest', l.trim, loft([[0.588, 0.078, 0.069], [0.608, 0.066, 0.063]], 16));
  put('chest', l.skin, loft([[0.57, 0.055, 0.055], [0.69, 0.05, 0.054, -0.012]], 12));

  // Kopf (Ursprung: Halsansatz)
  put('head', l.skin, loft([[0.015, 0.03, 0.03, -0.045], [0.03, 0.055, 0.062, -0.03], [0.07, 0.084, 0.096, -0.012], [0.12, 0.096, 0.112], [0.17, 0.096, 0.114], [0.215, 0.078, 0.096], [0.245, 0.045, 0.055], [0.254, 0.012, 0.015]], 18));
  put('head', l.skin, ball(0.017, 0, 0.115, -0.114, 0.8, 1.25, 1.1, 8, 6));
  for (const s of [-1, 1]) {
    put('head', '#ffffff', ball(0.0165, s * 0.037, 0.142, -0.1, 1.15, 0.85, 0.7, 8, 6));
    put('head', '#111827', ball(0.0095, s * 0.037, 0.142, -0.1105, 1, 1.1, 0.6, 8, 6));
    put('head', l.hair, new THREE.BoxGeometry(0.038, 0.008, 0.012).translate(s * 0.037, 0.169, -0.106));
    put('head', l.skin, ball(0.02, s * 0.097, 0.125, 0.008, 0.5, 1.2, 0.8, 8, 6));
  }
  if (l.cap) {
    put('head', '#111827', loft([[0.168, 0.106, 0.122, 0.002], [0.2, 0.1, 0.117, 0.004], [0.24, 0.074, 0.088, 0.006], [0.266, 0.03, 0.035, 0.006]], 18));
    put('head', '#111827', loft([[0.166, 0.078, 0.06, -0.145], [0.178, 0.078, 0.06, -0.14]], 16));
  } else {
    // Haare: oben und hinten, Stirn frei
    put('head', l.hair, loft([[0.178, 0.1, 0.102, 0.018], [0.21, 0.093, 0.104, 0.01], [0.25, 0.062, 0.072, 0.006], [0.272, 0.02, 0.025, 0.006]], 18));
    put('head', l.hair, loft([[0.075, 0.07, 0.05, 0.068], [0.11, 0.095, 0.075, 0.048], [0.2, 0.1, 0.08, 0.04]], 16));
  }
  if (l.ponytail) {
    put('head', l.trim, ball(0.028, 0, 0.2, 0.125, 1, 1, 0.8, 8, 6));
    put('head', l.hair, loft([[0.215, 0.02, 0.02, 0.135], [0.17, 0.036, 0.034, 0.165], [0.09, 0.034, 0.03, 0.172], [0, 0.01, 0.01, 0.16]], 10));
  }

  for (const S of ['L', 'R'] as const) {
    const o = S === 'L' ? -1 : 1;
    // Arm: Ärmel, freier Oberarm, Unterarm, Hand mit Fingern
    put(`ua${S}`, l.shirt, ball(0.067, 0, -0.004, 0, 0.95, 1, 0.98));
    put(`ua${S}`, l.shirt, loft([[0.01, 0.061, 0.062], [-0.07, 0.061, 0.061], [-0.14, 0.061, 0.06]], 12));
    put(`ua${S}`, l.trim, loft([[-0.138, 0.063, 0.062], [-0.152, 0.062, 0.061]], 12));
    put(`ua${S}`, l.skin, loft([[-0.12, 0.05, 0.05], [-0.2, 0.049, 0.05], [-0.3, 0.04, 0.041]], 12));
    put(`fa${S}`, l.skin, ball(0.043, 0, 0, 0));
    put(`fa${S}`, l.skin, loft([[0, 0.042, 0.042], [-0.07, 0.049, 0.045], [-0.16, 0.04, 0.036], [-0.28, 0.031, 0.026]], 12));
    put(`ha${S}`, l.skin, ball(0.031, 0, 0, 0, 1, 1, 0.9, 10, 8));
    put(`ha${S}`, l.skin, loft([[0.005, 0.028, 0.022], [-0.035, 0.045, 0.021], [-0.085, 0.048, 0.019], [-0.105, 0.043, 0.015]], 12));
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.0245;
      const L = [0.072, 0.088, 0.084, 0.064][o > 0 ? 3 - i : i];
      put(`ha${S}`, l.skin, loft([[-0.085, 0.0125, 0.0125, 0, x], [-0.1 - L * 0.6, 0.0122, 0.0118, -0.004, x * 1.18], [-0.1 - L, 0.0075, 0.0075, -0.01, x * 1.26]], 7));
    }
    put(`ha${S}`, l.skin, loft([[-0.02, 0.016, 0.016, -0.004, o * 0.03], [-0.065, 0.0145, 0.0145, -0.016, o * 0.066], [-0.1, 0.009, 0.009, -0.022, o * 0.082]], 7));

    // Bein: Hose, Oberschenkel, Knieschoner, Wade, Stutzen
    put(`th${S}`, l.shorts, ball(0.093, 0, -0.01, 0, 1, 1, 1.05));
    put(`th${S}`, l.shorts, loft([[0, 0.092, 0.097], [-0.1, 0.093, 0.099], [-0.225, 0.09, 0.095]], 14));
    put(`th${S}`, l.trim, loft([[-0.222, 0.0915, 0.0965], [-0.236, 0.091, 0.096]], 14));
    put(`th${S}`, l.skin, loft([[-0.2, 0.073, 0.078], [-0.31, 0.066, 0.07], [-0.425, 0.053, 0.055]], 14));
    put(`si${S}`, '#0f172a', ball(0.064, 0, 0, -0.006, 0.98, 1.1, 1.05));
    put(`si${S}`, '#0f172a', loft([[0.0, 0.06, 0.062], [-0.075, 0.058, 0.058]], 14));
    put(`si${S}`, l.skin, loft([[-0.06, 0.05, 0.052], [-0.13, 0.055, 0.06, 0.014], [-0.22, 0.048, 0.052, 0.01], [-0.32, 0.038, 0.04]], 14));
    put(`si${S}`, '#f8fafc', loft([[-0.27, 0.0445, 0.047, 0.004], [-0.35, 0.039, 0.041], [-0.42, 0.04, 0.043]], 12));

    // Schuh: Ferse bis Ballen, Zehenteil getrennt (rollt ab)
    const an = -BODY.ankle;
    const shoe = (z0: number, z1: number, rings: [number, number, number][]): THREE.BufferGeometry => {
      const r = rings.map(([u, hw, hh]) => [z0 + (z1 - z0) * u, hw, hh, 0] as Ring);
      return loft(r, 14);
    };
    // entlang −z aufgebaut: y-Achse der Ringe nach vorn drehen
    const along = (g: THREE.BufferGeometry, y: number) => g.rotateX(-Math.PI / 2).translate(0, y, 0);
    put(`fo${S}`, l.shoe, along(shoe(-0.065, BODY.ball, [[0, 0.028, 0.03], [0.1, 0.04, 0.042], [0.5, 0.043, 0.044], [0.8, 0.046, 0.034], [1, 0.047, 0.028]]), an + 0.046));
    put(`fo${S}`, l.shoe, loft([[-0.055, 0.045, 0.055, 0.0], [0.0, 0.043, 0.048, 0.002]], 12));
    put(`fo${S}`, l.trim, new THREE.BoxGeometry(0.092, 0.018, 0.186).translate(0, an + 0.009, -0.031));
    put(`fo${S}`, l.shirt, new THREE.BoxGeometry(0.094, 0.018, 0.05).rotateX(-0.5).translate(0, an + 0.05, -0.02));
    put(`to${S}`, l.shoe, along(shoe(-0.01, 0.085, [[0, 0.047, 0.028], [0.5, 0.045, 0.025], [0.85, 0.034, 0.02], [1, 0.016, 0.012]]), 0.034));
    put(`to${S}`, l.trim, new THREE.BoxGeometry(0.086, 0.018, 0.068).translate(0, 0.009, -0.03));
  }
  const g = mergeGeometries(parts.map((p) => p), false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
export function figureGeometry(l: Look): THREE.BufferGeometry {
  const key = JSON.stringify(l);
  let g = geoCache.get(key);
  if (!g) {
    g = buildGeometry(l);
    geoCache.set(key, g);
  }
  return g;
}

export const bodyMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
/** dunkle Kontur (umgestülpte, leicht vergrößerte Hülle) hebt Arme und Beine vom Körper ab */
export const outlineMaterial = (() => {
  const m = new THREE.MeshBasicMaterial({ color: '#0b1510', side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.0085;');
  };
  return m;
})();

/** Skelett, dessen Knochenmatrizen direkt aus der Engine gesetzt werden (Weltkoordinaten) */
export function createRig(): THREE.Skeleton {
  const bones = BONES.map(() => {
    const b = new THREE.Bone();
    b.matrixAutoUpdate = false;
    b.matrixWorldAutoUpdate = false;
    return b;
  });
  return new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
}

function setBone(sk: THREE.Skeleton, name: BoneName, p: V3, r: M3, s: number) {
  sk.bones[BI[name]].matrixWorld.set(r[0][0] * s, r[1][0] * s, r[2][0] * s, p[0], r[0][1] * s, r[1][1] * s, r[2][1] * s, p[1], r[0][2] * s, r[1][2] * s, r[2][2] * s, p[2], 0, 0, 0, 1);
}

export function applySkeleton(rig: THREE.Skeleton, k: Skeleton) {
  const s = k.scale;
  setBone(rig, 'pelvis', k.pelvis.p, k.pelvis.r, s);
  setBone(rig, 'waist', k.waist.p, k.waist.r, s);
  setBone(rig, 'chest', k.chest.p, k.chest.r, s);
  setBone(rig, 'head', k.head.p, k.head.r, s);
  const armOf = (S: 'L' | 'R', a: LimbChain) => {
    setBone(rig, `ua${S}`, a.a, a.upper, s);
    setBone(rig, `fa${S}`, a.b, a.lower, s);
    setBone(rig, `ha${S}`, a.c, a.end, s * 1.12);
  };
  armOf('L', k.armL);
  armOf('R', k.armR);
  const legOf = (S: 'L' | 'R', l: Skeleton['legL']) => {
    setBone(rig, `th${S}`, l.a, l.upper, s);
    setBone(rig, `si${S}`, l.b, l.lower, s);
    setBone(rig, `fo${S}`, l.c, l.end, s);
    setBone(rig, `to${S}`, l.ball, l.toe, s);
  };
  legOf('L', k.legL);
  legOf('R', k.legR);
}
