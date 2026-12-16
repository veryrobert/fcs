import * as THREE from 'three';

// Wood textures drawn in the page (no image files), from the render test.
function rand(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

function birchCanvas(n) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); const r = rand(7); const k = n / 1024;
  g.fillStyle = '#ead9b9'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26; i++) {
    const y = r() * n, h = (20 + r() * 90) * k;
    g.fillStyle = `rgba(${r() < 0.5 ? '255,245,225' : '170,130,80'},${0.04 + r() * 0.05})`;
    g.fillRect(0, y, n, h);
  }
  for (let i = 0; i < 260; i++) {
    const y0 = r() * n, amp = (2 + r() * 7) * k, f = (0.002 + r() * 0.006) / k, ph = r() * 6.28;
    g.strokeStyle = `rgba(150,108,60,${0.035 + r() * 0.06})`; g.lineWidth = (0.6 + r() * 1.6) * k;
    g.beginPath();
    for (let x = -10; x <= n + 10; x += 16 * k) g.lineTo(x, y0 + Math.sin(x * f + ph) * amp);
    g.stroke();
  }
  for (let i = 0; i < 3000 * k; i++) { g.fillStyle = `rgba(120,85,45,${0.05 + r() * 0.08})`; g.fillRect(r() * n, r() * n, (2 + r() * 5) * k, 1); }
  return c;
}

function osbCanvas(n) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); const r = rand(11); const k = n / 1024;
  g.fillStyle = '#d3b88d'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2200; i++) {
    const x = r() * n, y = r() * n, w = (24 + r() * 70) * k, h = (6 + r() * 18) * k, a = (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI / 2);
    const l = 63 + r() * 9, s = 34 + r() * 12, hue = 33 + r() * 6;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `hsla(${hue},${s}%,${l}%,0.7)`; g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = `hsla(${hue},30%,${l - 10}%,0.25)`; g.lineWidth = 1; g.strokeRect(-w / 2, -h / 2, w, h);
    g.restore();
  }
  return c;
}

function tex(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let cache = null;
// One set per page, smaller on phones
export function woodTextures() {
  if (cache) return cache;
  const n = typeof window !== 'undefined' && window.innerWidth < 900 ? 512 : 1024;
  const b = birchCanvas(n), o = osbCanvas(n);
  cache = { birch: tex(b, true), birchBump: tex(b, false), osb: tex(o, true), osbBump: tex(o, false) };
  return cache;
}

// Natural board colours get a texture; painted or white-washed boards stay flat
const OSB_COLS = ['#d6b88a', '#d8b98a'];
const PLY_COLS = ['#e7d3ae', '#e9d6b4'];
export function woodFor(color) {
  const c = String(color).toLowerCase();
  if (OSB_COLS.includes(c)) return 'osb';
  if (PLY_COLS.includes(c)) return 'birch';
  return null;
}

export const TEXM = 1.2; // metres covered by one texture tile

// A box whose UVs are in metres, with the grain along the longer side of each face
export function woodBoxGeometry(w, h, d, seed = 1) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const r = rand(Math.floor(Math.abs(seed) * 1e6) % 2147483646 + 1);
  for (let f = 0; f < 6; f++) {
    const [lu, lv] = dims[f]; const swap = lv > lu; const ou = r(), ov = r();
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i; let u = uv.getX(k), v = uv.getY(k);
      if (swap) { const t = u; u = v; v = t; }
      const su = swap ? lv : lu, sv = swap ? lu : lv;
      uv.setXY(k, (u * su) / TEXM + ou, (v * sv) / TEXM + ov);
    }
  }
  return geo;
}
