/** Prozedurale Texturen (Canvas) – keine externen Dateien, funktioniert offline. */
import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

export function labelTexture(text: string, team: 'A' | 'B' | 'C'): THREE.Texture {
  const key = `label:${team}:${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { c, g } = canvas(128, 128);
  g.beginPath();
  g.arc(64, 64, 54, 0, Math.PI * 2);
  g.fillStyle = team === 'A' ? '#14532d' : team === 'B' ? '#1e3a8a' : '#27272a';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `bold ${text.length > 2 ? 44 : 60}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

export function textTexture(text: string, bg = 'rgba(0,0,0,0.72)'): { tex: THREE.Texture; aspect: number } {
  const key = `text:${bg}:${text}`;
  const measure = canvas(8, 8).g;
  measure.font = 'bold 44px system-ui, sans-serif';
  const w = Math.min(900, Math.ceil(measure.measureText(text).width) + 40);
  let t = cache.get(key);
  if (!t) {
    const { c, g } = canvas(w, 96);
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(0, 0, w, 96, 24);
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 44px system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(text, 20, 50);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return { tex: t, aspect: w / 96 };
}

export function netTexture(): THREE.Texture {
  const hit = cache.get('net');
  if (hit) return hit;
  const { c, g } = canvas(256, 64);
  g.clearRect(0, 0, 256, 64);
  g.strokeStyle = 'rgba(20,20,20,0.85)';
  g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 64);
    g.stroke();
  }
  for (let y = 0; y <= 64; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9.5 / 1.6, 1 / 0.4);
  cache.set('net', t);
  return t;
}

export function antennaTexture(): THREE.Texture {
  const hit = cache.get('antenna');
  if (hit) return hit;
  const { c, g } = canvas(8, 160);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 2 ? '#ffffff' : '#dc2626';
    g.fillRect(0, i * 10, 8, 10);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set('antenna', t);
  return t;
}

export function ballTexture(): THREE.Texture {
  const hit = cache.get('ball');
  if (hit) return hit;
  const { c, g } = canvas(256, 128);
  const cols = ['#facc15', '#ffffff', '#1d4ed8', '#ffffff', '#facc15', '#ffffff'];
  cols.forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, (i * 128) / cols.length, 256, 128 / cols.length + 1);
  });
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 128);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set('ball', t);
  return t;
}

export function floorTexture(): THREE.Texture {
  const hit = cache.get('floor');
  if (hit) return hit;
  const { c, g } = canvas(256, 256);
  g.fillStyle = '#c9a77a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    g.fillStyle = `rgba(${120 + ((i * 37) % 40)},${90 + ((i * 17) % 30)},50,0.12)`;
    g.fillRect(0, i * 16, 256, 15);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 8);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set('floor', t);
  return t;
}
