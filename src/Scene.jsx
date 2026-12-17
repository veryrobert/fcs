import React, { useMemo, useRef, useEffect, createContext, useContext } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Edges, ContactShadows, Html, RoundedBox, Environment, Lightformer, SoftShadows } from '@react-three/drei';
import { EffectComposer, N8AO, SMAA, ToneMapping, Vignette, Noise } from '@react-three/postprocessing';
import { ToneMappingMode, BlendFunction } from 'postprocessing';

export const Look = createContext({ lines: false });
// Material values from the render test's studio look
const MAT = {
  metal: { roughness: 0.4, metalness: 0.7 },
  coat: { roughness: 0.5, metalness: 0.08 },
  wood: { roughness: 0.78, metalness: 0 },
  plastic: { roughness: 0.7, metalness: 0 },
  paint: { roughness: 0.6, metalness: 0 },
  rubber: { roughness: 0.9, metalness: 0 },
};
import * as THREE from 'three';
import { woodTextures, woodFor, woodBoxGeometry, TEXM } from './textures.js';
import { CELL, DEPTH, MODULES, FRAME_HEX, HIGHLIGHTS, CART, LOCKER, LOCKER_COLUMNS, DOOR_SIZES, cartSpec, cratesOf, lockerCol } from './data.js';
import { LOGO_D } from './logo.js';

const K = 0.001;
const INK = '#1d2b44';
const OSB = '#d6b88a';
const CRATE = '#b5b8bc';
const D = DEPTH * K;

const ease = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

function Box({ size, position, color, edges = true, rotation, emissive, opacity, onClick, edgeColor = INK, kind = 'plastic' }) {
  const { lines } = useContext(Look);
  const m = MAT[kind] || MAT.plastic;
  const r = Math.min(0.006, Math.min(...size) / 2.2);
  // Natural OSB and birch get a generated texture, with UVs in metres so the grain isn't stretched
  const wood = !lines && kind === 'wood' ? woodFor(color) : null;
  const pp = position || [0, 0, 0];
  const geo = useMemo(() => (wood ? woodBoxGeometry(size[0], size[1], size[2], pp[0] * 3.1 + pp[1] * 7.3 + pp[2] * 1.7 + size[0] + size[1] * 2) : null), [wood, size[0], size[1], size[2], pp[0], pp[1], pp[2]]);
  if (wood) {
    const t = woodTextures();
    return (
      <mesh geometry={geo} position={position} rotation={rotation} castShadow receiveShadow onClick={onClick}>
        <meshStandardMaterial map={wood === 'osb' ? t.osb : t.birch} bumpMap={wood === 'osb' ? t.osbBump : t.birchBump} bumpScale={wood === 'osb' ? 1.2 : 0.6} roughness={wood === 'osb' ? 0.88 : 0.75} metalness={0} />
      </mesh>
    );
  }
  const mat = <meshStandardMaterial color={color} roughness={lines ? 0.85 : m.roughness} metalness={lines ? 0.05 : m.metalness} emissive={emissive || '#000'} emissiveIntensity={emissive ? 1.4 : 0} transparent={opacity !== undefined} opacity={opacity ?? 1} />;
  if (!lines && r > 0.0015) {
    return <RoundedBox args={size} radius={r} smoothness={2} position={position} rotation={rotation} castShadow receiveShadow onClick={onClick}>{mat}</RoundedBox>;
  }
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow onClick={onClick}>
      <boxGeometry args={size} />
      {mat}
      {edges && lines && <Edges threshold={15} color={edgeColor} />}
    </mesh>
  );
}

// Box placed by its min corner, in metres
function B({ x, y, z, w, h, d, ...rest }) {
  return <Box size={[w, h, d]} position={[x + w / 2, y + h / 2, z + d / 2]} {...rest} />;
}

let perfTex = null;
function perforated() {
  if (perfTex) return perfTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#000';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(8 + i * 16, 8 + j * 16, 4, 0, Math.PI * 2); g.fill(); }
  perfTex = new THREE.CanvasTexture(c);
  perfTex.wrapS = perfTex.wrapT = THREE.RepeatWrapping;
  return perfTex;
}

function Panel({ x, y, z, w, h, color }) {
  const tex = useMemo(() => { const t = perforated().clone(); t.needsUpdate = true; t.repeat.set(w / 0.08, h / 0.08); return t; }, [w, h]);
  return (
    <mesh position={[x + w / 2, y + h / 2, z]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial color={color} alphaMap={tex} alphaTest={0.5} side={THREE.DoubleSide} roughness={0.5} metalness={0.15} />
    </mesh>
  );
}

// Crates bought as extras fill the crate spaces in order; the rest show as outlines
export const Fill = createContext(null);
function GhostCrate({ x, y, z, h }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.4, h, 0.6)), [h]);
  return (
    <group position={[x + 0.2, y + h / 2, z + 0.3]}>
      <mesh><boxGeometry args={[0.39, h, 0.59]} /><meshBasicMaterial color="#c3d3ec" transparent opacity={0.35} depthWrite={false} /></mesh>
      <lineSegments geometry={geo}><lineBasicMaterial color="#5f7fb0" transparent opacity={0.9} /></lineSegments>
    </group>
  );
}
function Crate({ x, y, z, color = CRATE, h = 0.22, lid, role = 'stock' }) {
  const fill = useContext(Fill);
  if (fill) {
    const key = role === 'display' ? 'd' : 's';
    if (fill[key] <= 0) return <GhostCrate x={x} y={y} z={z} h={h + (lid ? 0.012 : 0)} />;
    fill[key] -= 1;
  }
  return (
    <group>
      <B x={x} y={y} z={z} w={0.4} h={h} d={0.6} color={color} kind="plastic" />
      {lid && <B x={x - 0.004} y={y + h} z={z - 0.004} w={0.408} h={0.012} d={0.608} color={color} kind="plastic" />}
    </group>
  );
}

function threeCrates(a, iw, y, z, opts) {
  const gap = (iw - 1.2) / 4;
  return [0, 1, 2].map((i) => <Crate key={i} x={a + gap + i * (0.4 + gap)} y={y} z={z} {...opts} />);
}

function Castor({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <B x={-0.025} y={0.09} z={-0.025} w={0.05} h={0.035} d={0.05} color="#3a3c40" kind="coat" edges={false} />
      <B x={-0.022} y={0.05} z={-0.006} w={0.006} h={0.045} d={0.012} color="#3a3c40" kind="coat" edges={false} />
      <B x={0.016} y={0.05} z={-0.006} w={0.006} h={0.045} d={0.012} color="#3a3c40" kind="coat" edges={false} />
      <mesh position={[0, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.03, 24]} />
        <CastorWheel />
      </mesh>
    </group>
  );
}

function CastorWheel() {
  const { lines } = useContext(Look);
  return <meshStandardMaterial color={lines ? '#2e3136' : '#0b4fae'} roughness={lines ? 0.8 : 0.55} />;
}

function hoopPath(H, Dd, r = 0.09) {
  const t = 0.0125;
  const p = new THREE.CurvePath();
  const v = (z, y) => new THREE.Vector3(0, y, z);
  p.add(new THREE.LineCurve3(v(Dd - t, 0), v(Dd - t, H - r)));
  p.add(new THREE.QuadraticBezierCurve3(v(Dd - t, H - r), v(Dd - t, H - t), v(Dd - r, H - t)));
  p.add(new THREE.LineCurve3(v(Dd - r, H - t), v(r, H - t)));
  p.add(new THREE.QuadraticBezierCurve3(v(r, H - t), v(t, H - t), v(t, H - r)));
  p.add(new THREE.LineCurve3(v(t, H - r), v(t, 0)));
  return p;
}

function Hoop({ x, H, Dd, color, metal = true }) {
  const geo = useMemo(() => new THREE.TubeGeometry(hoopPath(H, Dd), 120, 0.0125, 10, false), [H, Dd]);
  return (
    <mesh geometry={geo} position={[x, 0, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} {...(metal ? MAT.metal : MAT.coat)} />
    </mesh>
  );
}

function Tube({ x0, x1, y, z, color, r = 0.01, metal = true }) {
  return (
    <mesh position={[(x0 + x1) / 2, y, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[r, r, x1 - x0, 16]} />
      <meshStandardMaterial color={color} {...(metal ? MAT.metal : MAT.coat)} />
    </mesh>
  );
}

const PLY = '#e9d6b4';
// The pop-up kit (alply) uses the square aluminium frame with birch ply boards
const frameKit = (kit) => (kit === 'alply' ? 'grid' : kit);
function Frame({ kit: k, W, H, color, fk }) {
  const kit = frameKit(k);
  if (kit === 'hoop') {
    return (
      <group>
        <Hoop x={0.0125} H={H} Dd={D} color={color} metal={fk === 'metal'} />
        <Hoop x={W - 0.0125} H={H} Dd={D} color={color} metal={fk === 'metal'} />
        <Tube x0={0.025} x1={W - 0.025} y={H - 0.14} z={D - 0.04} color={color} metal={fk === 'metal'} />
        <Tube x0={0.025} x1={W - 0.025} y={H - 0.14} z={0.04} color={color} metal={fk === 'metal'} />
        <Tube x0={0.025} x1={W - 0.025} y={0.06} z={D - 0.04} color={color} metal={fk === 'metal'} />
        <Tube x0={0.025} x1={W - 0.025} y={0.06} z={0.04} color={color} metal={fk === 'metal'} />
      </group>
    );
  }
  if (kit === 'grid') {
    const p = 0.04;
    const ups = [[0, 0], [W - p, 0], [0, D - p], [W - p, D - p]];
    return (
      <group>
        {ups.map(([x, z], i) => <B key={i} x={x} y={0} z={z} w={p} h={H} d={p} color={color} kind={fk} />)}
        {[0, H - p].map((y) => (
          <group key={y}>
            <B x={p} y={y} z={0} w={W - 2 * p} h={p} d={p} color={color} kind={fk} />
            <B x={p} y={y} z={D - p} w={W - 2 * p} h={p} d={p} color={color} kind={fk} />
            <B x={0} y={y} z={p} w={p} h={p} d={D - 2 * p} color={color} kind={fk} />
            <B x={W - p} y={y} z={p} w={p} h={p} d={D - 2 * p} color={color} kind={fk} />
          </group>
        ))}
      </group>
    );
  }
  const t = 0.018;
  return (
    <group>
      <SidePanel x={0} H={H} color={color} />
      <SidePanel x={W - t} H={H} color={color} />
      <B x={t} y={H - 0.1} z={0.02} w={W - 2 * t} h={0.08} d={t} color={color} kind="wood" />
      <B x={t} y={0} z={D - 0.06} w={W - 2 * t} h={0.08} d={t} color={color} kind="wood" />
    </group>
  );
}

function rrect(s, x, y, w, h, r, hole) {
  const p = hole ? new THREE.Path() : s;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}

// Slot-together side panel: a rounded board with a large window cut out
function SidePanel({ x, H, color, Dd = D }) {
  const { lines } = useContext(Look);
  const t = 0.018;
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    rrect(s, 0, 0, Dd, H, 0.05, false);
    if (H > 1) s.holes.push(rrect(s, 0.1, 0.22, Dd - 0.2, H - 0.42, 0.06, true));
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 10 });
    const uv = g.attributes.uv; // shape units are metres: turn the grain vertical
    for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, v / TEXM + 0.37, u / TEXM + 0.11); }
    return g;
  }, [H, Dd]);
  const wood = !lines ? woodFor(color) : null;
  const tx = wood ? woodTextures() : null;
  return (
    <mesh geometry={geo} position={[x + t, 0, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
      {wood
        ? <meshStandardMaterial map={wood === 'osb' ? tx.osb : tx.birch} bumpMap={wood === 'osb' ? tx.osbBump : tx.birchBump} bumpScale={wood === 'osb' ? 1.2 : 0.6} roughness={wood === 'osb' ? 0.88 : 0.75} metalness={0} />
        : <meshStandardMaterial color={color} roughness={0.85} metalness={0} />}
      {lines && <Edges threshold={20} color={INK} />}
    </mesh>
  );
}

function Rails({ kit: k, a, iw, y, color, fk }) {
  const kit = frameKit(k);
  if (kit === 'hoop') return <group><Tube x0={a} x1={a + iw} y={y - 0.01} z={D - 0.06} color={color} metal={fk === 'metal'} /><Tube x0={a} x1={a + iw} y={y - 0.01} z={0.06} color={color} metal={fk === 'metal'} /></group>;
  if (kit === 'grid') return <group><B x={a} y={y - 0.04} z={D - 0.08} w={iw} h={0.04} d={0.04} color={color} kind={fk} /><B x={a} y={y - 0.04} z={0.04} w={iw} h={0.04} d={0.04} color={color} kind={fk} /></group>;
  return <group><B x={a} y={y - 0.05} z={D - 0.07} w={iw} h={0.05} d={0.018} color={color} kind={fk} /><B x={a} y={y - 0.05} z={0.05} w={iw} h={0.05} d={0.018} color={color} kind={fk} /></group>;
}

function AngledTray({ a, iw, yf, hl, preset }) {
  const ang = Math.atan2(0.15, 0.6);
  return (
    <group position={[0, yf, D - 0.06]} rotation={[ang, 0, 0]}>
      <B x={a} y={0} z={-0.62} w={iw} h={0.006} d={0.62} color={hl} kind="paint" />
      <B x={a} y={0} z={-0.004} w={iw} h={0.05} d={0.006} color={hl} kind="paint" />
      <B x={a} y={0} z={-0.62} w={iw} h={0.04} d={0.006} color={hl} kind="paint" />
      {preset !== 'open' && threeCrates(a, iw, 0.006, -0.61, { color: hl, h: 0.12, role: 'display' }).map((c, i) => <group key={i} scale={[1, 1, 0.98]}>{c}</group>)}
    </group>
  );
}

// Lights on: a warm LED strip with a soft glow on what's below it
function LedStrip({ x, y, z, w, glow = 1 }) {
  const { lines } = useContext(Look);
  return (
    <group>
      <B x={x} y={y} z={z} w={w} h={0.01} d={0.025} color="#fffbe8" emissive="#fff3c4" edges={false} />
      {!lines && <pointLight position={[x + w / 2, y - 0.04, z + 0.05]} color="#ffd9a0" intensity={glow} distance={0.9} decay={2} />}
    </group>
  );
}

function Bay({ type, kit, W, frame, hl, lights, signs, preset, fk }) {
  const H = MODULES[type].h * K;
  const a = 0.04, iw = W - 0.08;
  const shelfCol = kit === 'ply' || kit === 'alply' ? '#e7d3ae' : OSB;
  const z0 = 0.05;
  const parts = [];
  parts.push(<Frame key="f" kit={kit} W={W} H={H} color={frame} fk={fk} />);
  // base stock crates
  parts.push(<B key="base" x={a} y={0.12} z={0.04} w={iw} h={0.018} d={D - 0.08} color={shelfCol} kind="wood" />);
  parts.push(...threeCrates(a, iw, 0.138, z0, { lid: true, h: 0.3 }).map((c, i) => <group key={`b${i}`}>{c}</group>));
  if (type === 'high') {
    parts.push(<Rails key="r1" kit={kit} a={a} iw={iw} y={0.56} color={frame} fk={fk} />);
    parts.push(...threeCrates(a, iw, 0.56, z0, { h: 0.22 }).map((c, i) => <group key={`h${i}`}>{c}</group>));
    parts.push(<Rails key="r2" kit={kit} a={a} iw={iw} y={0.832} color={frame} fk={fk} />);
    parts.push(<B key="s1" x={a} y={0.832} z={0.04} w={iw} h={0.018} d={D - 0.08} color={shelfCol} kind="wood" />);
    parts.push(<AngledTray key="t" a={a} iw={iw} yf={1.15} hl={hl} preset={preset} />);
    parts.push(<Panel key="p" x={a} y={0.88} z={0.02} w={iw} h={0.66} color={hl} kind="paint" />);
    if (signs) parts.push(<B key="sg" x={a + 0.02} y={1.58} z={D - 0.02} w={iw - 0.04} h={0.14} d={0.008} color={hl} kind="paint" />);
    if (lights) parts.push(<LedStrip key="l" x={a + 0.05} y={H - 0.16} z={D - 0.12} w={iw - 0.1} />);
  } else if (type === 'low') {
    parts.push(<Rails key="r2" kit={kit} a={a} iw={iw} y={0.582} color={frame} fk={fk} />);
    parts.push(<B key="s1" x={a} y={0.582} z={0.04} w={iw} h={0.018} d={D - 0.08} color={shelfCol} kind="wood" />);
    parts.push(<AngledTray key="t" a={a} iw={iw} yf={0.86} hl={hl} preset={preset} />);
    parts.push(<Panel key="p" x={a} y={0.62} z={0.02} w={iw} h={0.5} color={hl} kind="paint" />);
    if (lights) parts.push(<LedStrip key="l" x={a + 0.05} y={H - 0.06} z={D - 0.12} w={iw - 0.1} />);
    if (signs) parts.push(<B key="sg" x={a + 0.02} y={H + 0.005} z={D - 0.03} w={iw - 0.04} h={0.14} d={0.008} color={hl} kind="paint" />); // header sign stands on the top rail, clear of the shelf
  } else if (type === 'counter') {
    parts.push(<Rails key="r1" kit={kit} a={a} iw={iw} y={0.5} color={frame} fk={fk} />);
    parts.push(...threeCrates(a, iw, 0.5, z0, { h: 0.22 }).map((c, i) => <group key={`c${i}`}>{c}</group>));
    parts.push(<B key="top" x={-0.01} y={H - 0.02} z={-0.01} w={W + 0.02} h={0.025} d={D + 0.02} color={shelfCol} kind="wood" />);
    if (lights) parts.push(<LedStrip key="l" x={a + 0.05} y={H - 0.05} z={D - 0.12} w={iw - 0.1} />);
    if (signs) parts.push(<B key="sg" x={a + 0.1} y={H - 0.16} z={D + 0.01} w={iw - 0.2} h={0.12} d={0.008} color={hl} kind="paint" />);
  }
  return <group>{parts}</group>;
}

function Fridge({ W }) {
  return (
    <group>
      <B x={0.03} y={0} z={0.06} w={W - 0.06} h={0.05} d={0.6} color="#d9dadc" kind="paint" />
      <B x={0.03} y={0.05} z={0.06} w={W - 0.06} h={0.83} d={0.6} color="#f6f6f4" kind="paint" />
      <B x={W - 0.11} y={0.5} z={0.66} w={0.02} h={0.25} d={0.025} color="#8b8e93" kind="metal" />
    </group>
  );
}

function Drawers({ W, frame, hl, n = 3 }) {
  const dz = 0.46, z = D - dz, hh = 0.26;
  const col = frame;
  return (
    <group>
      <B x={0.02} y={0} z={z} w={W - 0.04} h={0.06} d={dz} color="#6b6e73" kind="coat" />
      {Array.from({ length: n }, (_, i) => (
        <group key={i}>
          <B x={0} y={0.06 + i * hh} z={z} w={W} h={hh - 0.004} d={dz} color={col} kind="coat" />
          <B x={0.03} y={0.06 + i * hh + hh - 0.05} z={D} w={W - 0.06} h={0.02} d={0.02} color={col} kind="coat" />
          <B x={W / 2 - 0.06} y={0.06 + i * hh + hh - 0.1} z={D} w={0.12} h={0.03} d={0.004} color={hl} edges={false} kind="paint" />
        </group>
      ))}
      <B x={0} y={0.06 + n * hh} z={z} w={W} h={0.012} d={dz} color={col} kind="coat" />
      <B x={0} y={0.06 + n * hh} z={z} w={0.012} h={0.04} d={dz} color={col} kind="coat" />
      <B x={W - 0.012} y={0.06 + n * hh} z={z} w={0.012} h={0.04} d={dz} color={col} kind="coat" />
      <B x={0} y={0.06 + n * hh} z={z} w={W} h={0.04} d={0.012} color={col} kind="coat" />
    </group>
  );
}

// ---- Pick-up lockers, after the pantry.test model: a shell in the highlight colour, light doors on
// hinges, a kiosk column, and one canopy over the bank with the FoodCloud fascia ----
const DOOR_LIGHT = '#f4f5f7', CHILL_PINK = '#fad5e5', KIOSK = '#d9dce1', CAVITY = '#151b26', LINER = '#c9ced6', KRAFT = '#c49a64';
const lockerZ = () => { const Dd = LOCKER.D * K; return { Dd, z0: D - Dd - 0.02, zf: D - 0.02 }; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4; tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}
const texCache = new Map();
function cached(key, make) { if (!texCache.has(key)) texCache.set(key, make()); return texCache.get(key); }
function TexPlane({ x, y, z, w, h, map }) {
  return <mesh position={[x, y, z]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={map} roughness={0.6} /></mesh>;
}
function kioskScreen(hl) {
  return cached(`scr${hl}`, () => canvasTex(256, 320, (c, w, h) => {
    c.fillStyle = '#10161f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = '700 26px Helvetica, Arial'; c.fillText('Enter your code', 24, 60);
    c.strokeStyle = '#4d8fd6'; c.lineWidth = 3; for (let i = 0; i < 4; i++) c.strokeRect(24 + i * 54, 96, 44, 56);
    c.fillStyle = '#fff'; c.font = '700 34px Helvetica, Arial'; ['4', '7', '2'].forEach((n, i) => c.fillText(n, 36 + i * 54, 136));
    c.fillStyle = '#8a94a3'; c.font = '400 20px Helvetica, Arial'; c.fillText('or scan the app', 24, 210);
    c.fillStyle = hl; c.fillRect(24, 236, w - 48, 48); c.fillStyle = '#fff'; c.font = '700 22px Helvetica, Arial'; c.fillText('Drop off food', 62, 268);
  }));
}
function qrTex() {
  return cached('qr', () => canvasTex(256, 256, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256);
    let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const s = 10, o = 28, n = 20; c.fillStyle = '#030303';
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (rnd() > 0.55) c.fillRect(o + i * s, o + j * s, s, s);
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([a, b]) => { c.fillStyle = '#030303'; c.fillRect(o + a * s, o + b * s, 7 * s, 7 * s); c.fillStyle = '#fff'; c.fillRect(o + (a + 1) * s, o + (b + 1) * s, 5 * s, 5 * s); c.fillStyle = '#030303'; c.fillRect(o + (a + 2) * s, o + (b + 2) * s, 3 * s, 3 * s); });
  }));
}
function fasciaTex(len, hl) {
  return cached(`fas${len.toFixed(2)}${hl}`, () => {
    const hpx = 124, wpx = Math.round(hpx * len / 0.22);
    return canvasTex(wpx, hpx, (c, w) => {
      c.fillStyle = hl; c.fillRect(0, 0, w, hpx);
      const lh = 92, lw = lh * 212 / 58;
      c.save(); c.translate(Math.max(30, (w - lw) / 2), (hpx - lh) / 2); c.scale(lh / 58, lh / 58); c.fillStyle = '#fff'; c.fill(new Path2D(LOGO_D)); c.restore();
    });
  });
}
// End panels, as on pantry.test: the logo up the left end, how it works and a sponsor space on the right
function wrapText(c, text, x, y, mw, lh) { let line = ''; text.split(' ').forEach((wd) => { const tt = line + wd + ' '; if (c.measureText(tt).width > mw && line) { c.fillText(line, x, y); line = wd + ' '; y += lh; } else line = tt; }); c.fillText(line, x, y); }
function endLeftTex(hl) {
  return cached(`endL${hl}`, () => canvasTex(320, 1100, (c, w, h) => {
    c.fillStyle = hl; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2);
    const lw = h * 0.55, lh = lw * 58 / 212; c.translate(-lw / 2, -lh / 2); c.scale(lw / 212, lw / 212); c.fillStyle = '#fff'; c.fill(new Path2D(LOGO_D)); c.restore();
  }));
}
function endRightTex(hl) {
  return cached(`endR${hl}`, () => canvasTex(400, 1400, (c, w) => {
    c.fillStyle = '#f4f5f7'; c.fillRect(0, 0, w, 1400);
    c.fillStyle = hl; c.font = '700 46px Helvetica, Arial'; c.fillText('How it works', 30, 80);
    [['1', 'Register', 'Sign up on the app with your student email.'], ['2', 'Get a code', 'Book a bag. A code arrives when it is ready.'], ['3', 'Collect', 'Enter the code. Your locker opens.']].forEach(([n, ti, d], i) => {
      const y = 150 + i * 230;
      c.fillStyle = hl; c.beginPath(); c.arc(62, y + 10, 32, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '700 36px Helvetica, Arial'; c.textAlign = 'center'; c.fillText(n, 62, y + 23); c.textAlign = 'left';
      c.fillStyle = '#030303'; c.font = '700 34px Helvetica, Arial'; c.fillText(ti, 112, y + 22);
      c.fillStyle = '#444'; c.font = '400 24px Helvetica, Arial'; wrapText(c, d, 112, y + 64, w - 140, 30);
    });
    c.fillStyle = CHILL_PINK; c.fillRect(0, 900, w, 500);
    c.fillStyle = hl; c.font = '700 30px Helvetica, Arial'; c.fillText('Unit donated by', 30, 970);
    c.strokeStyle = hl; c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeRect(30, 1000, w - 60, 180); c.setLineDash([]);
    c.font = '400 22px Helvetica, Arial'; c.textAlign = 'center'; c.fillText('Sponsor logo', w / 2, 1098); c.textAlign = 'left';
    c.fillStyle = '#030303'; wrapText(c, 'Chilled lockers funded through the partner pledge.', 30, 1240, w - 60, 30);
  }));
}
function LockerEnds({ s, len }) {
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const { Dd, z0 } = lockerZ();
  const H = LOCKER.H * K, zc = z0 + Dd / 2, pw = Dd - 0.02, ph = H - 0.04;
  return (
    <group>
      <mesh position={[-0.001, H / 2, zc]} rotation-y={-Math.PI / 2}><planeGeometry args={[pw, ph]} /><meshStandardMaterial map={endLeftTex(hl)} roughness={0.6} /></mesh>
      <mesh position={[len + 0.001, H / 2, zc]} rotation-y={Math.PI / 2}><planeGeometry args={[pw, ph]} /><meshStandardMaterial map={endRightTex(hl)} roughness={0.6} /></mesh>
    </group>
  );
}

// A FoodCloud box or a crate of fruit, base at y = 0
function Parcel({ x, y, z, w, h, d }) {
  return (
    <group>
      <B x={x} y={y} z={z} w={w} h={h} d={d} color={KRAFT} kind="paint" />
      <B x={x + w / 2 - 0.03} y={y + h} z={z} w={0.06} h={0.002} d={d} color="#e6d7b4" kind="paint" edges={false} />
    </group>
  );
}
function FruitCrate({ x, y, z }) {
  return (
    <group>
      <B x={x} y={y} z={z} w={0.4} h={0.16} d={0.3} color="#2e8b57" kind="plastic" />
      {['#e0533d', '#f2b134', '#7cb342', '#e0533d'].map((col, i) => (
        <mesh key={i} position={[x + 0.07 + i * 0.09, y + 0.19, z + 0.15]} castShadow><sphereGeometry args={[0.045, 12, 10]} /><meshStandardMaterial color={col} roughness={0.6} /></mesh>
      ))}
    </group>
  );
}
// A door on a left-hand hinge that swings open when asked
// Doors right of the kiosk hinge on the right, so they open away from the screen
function Door({ x, y, w, h, z, color, open, right }) {
  const g = useRef();
  useFrame((_, dt) => { if (!g.current) return; const tgt = open ? (right ? 1.75 : -1.75) : 0; g.current.rotation.y += (tgt - g.current.rotation.y) * (1 - Math.exp(-dt * 5)); });
  const x0 = right ? -w : 0;
  return (
    <group ref={g} position={[right ? x + w : x, y, z]}>
      <B x={x0} y={0} z={0} w={w} h={h} d={0.022} color={color} kind="coat" />
      <B x={right ? x0 + 0.028 : w - 0.04} y={h / 2 - 0.04} z={0.022} w={0.012} h={0.08} d={0.012} color="#9aa0a8" kind="metal" edges={false} />
    </group>
  );
}
function Locker({ s, m, hub, open, right }) {
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const match = s.lockerDoors === 'match';
  const col = hub ? null : lockerCol(m, s.fridge);
  const chilled = col === 'chilled';
  const W = CELL * K, { Dd, z0, zf } = lockerZ();
  const T = 0.03, H = LOCKER.H * K, BOT = LOCKER.plinth * K, TOP = H - LOCKER.head * K, AV = TOP - BOT, GAP = LOCKER.gap * K;
  const dw = W - T - 0.008, dx = (W - dw) / 2;
  const shell = (props) => <B color={hl} kind="coat" {...props} />;
  const cells = [];
  if (!hub) {
    const doors = LOCKER_COLUMNS[col].doors;
    const uh = (AV - GAP * (doors.length - 1)) / doors.reduce((a, d) => a + DOOR_SIZES[d].u, 0);
    let y = TOP;
    doors.forEach((d, i) => {
      const h = DOOR_SIZES[d].u * uh, yb = y - h;
      const isOpen = open === i;
      const doorCol = match ? hl : chilled ? CHILL_PINK : DOOR_LIGHT;
      cells.push(
        <group key={i}>
          {isOpen && (
            <group>
              {/* the cell's liner, so an open door shows a lit cavity */}
              <B x={dx} y={yb - 0.006} z={z0 + T} w={dw} h={0.012} d={zf - z0 - T} color={chilled ? '#f2f4f7' : LINER} kind="paint" edges={false} />
              <B x={dx} y={y - 0.006} z={z0 + T} w={dw} h={0.012} d={zf - z0 - T} color={chilled ? '#f2f4f7' : LINER} kind="paint" edges={false} />
              <B x={dx - 0.006} y={yb} z={z0 + T} w={0.006} h={h} d={zf - z0 - T} color={chilled ? '#f2f4f7' : LINER} kind="paint" edges={false} />
              <B x={dx + dw} y={yb} z={z0 + T} w={0.006} h={h} d={zf - z0 - T} color={chilled ? '#f2f4f7' : LINER} kind="paint" edges={false} />
              <B x={dx} y={yb} z={z0 + T} w={dw} h={h} d={0.004} color={chilled ? '#f2f4f7' : LINER} kind="paint" edges={false} />
              {d === 'X'
                ? [1, 2, 3].map((n) => <B key={n} x={dx} y={yb + n * (h / 4)} z={z0 + T} w={dw} h={0.02} d={zf - z0 - T - 0.01} color={LINER} kind="coat" />)
                : null}
              {d === 'X'
                ? [0, 1, 3].map((n) => <Parcel key={n} x={dx + 0.03} y={yb + n * (h / 4) + (n ? 0.02 : 0.006)} z={z0 + T + 0.04} w={dw - 0.06} h={h / 4 - 0.07} d={zf - z0 - T - 0.08} />)
                : chilled ? <FruitCrate x={dx + (dw - 0.4) / 2} y={yb + 0.006} z={z0 + T + 0.12} />
                : <Parcel x={dx + 0.03} y={yb + 0.006} z={z0 + T + 0.04} w={dw - 0.06} h={Math.min(h - 0.05, 0.42)} d={zf - z0 - T - 0.08} />}
              {d === 'X' && <FruitCrate x={dx + (dw - 0.4) / 2} y={yb + 2 * (h / 4) + 0.02} z={z0 + T + 0.12} />}
            </group>
          )}
          <Door x={dx} y={yb} z={zf} w={dw} h={h} color={doorCol} open={isOpen} right={right} />
        </group>,
      );
      y = yb - GAP;
    });
  }
  const scr = hub ? kioskScreen(hl) : null;
  return (
    <group>
      {/* shell: back, half-thickness sides so columns meet as one, plinth and head */}
      {shell({ x: 0, y: 0, z: z0, w: W, h: H, d: T })}
      {shell({ x: 0, y: 0, z: z0, w: T / 2, h: H, d: Dd })}
      {shell({ x: W - T / 2, y: 0, z: z0, w: T / 2, h: H, d: Dd })}
      {shell({ x: 0, y: 0, z: z0, w: W, h: BOT - 0.02, d: Dd })}
      <B x={0.005} y={0} z={zf} w={W - 0.01} h={BOT - 0.02} d={0.02} color={hl} kind="coat" />
      {shell({ x: 0, y: TOP, z: z0, w: W, h: H - TOP, d: Dd })}
      <mesh position={[W / 2, BOT + AV / 2, z0 + T + 0.001]}><planeGeometry args={[W - T, AV]} /><meshStandardMaterial color={CAVITY} roughness={0.9} /></mesh>
      {cells}
      {hub && (
        <group>
          <B x={dx} y={BOT} z={z0 + T} w={dw} h={AV} d={zf - z0 - T + 0.02} color={KIOSK} kind="coat" />
          <B x={W / 2 - 0.2} y={1.34 - 0.25} z={zf + 0.02} w={0.4} h={0.5} d={0.012} color="#14171c" kind="coat" />
          <TexPlane x={W / 2} y={1.34} z={zf + 0.0335} w={0.36} h={0.45} map={scr} />
          {Array.from({ length: 12 }, (_, i) => <B key={i} x={W / 2 - 0.3 + (i % 3) * 0.09} y={0.975 - Math.floor(i / 3) * 0.07} z={zf + 0.02} w={0.07} h={0.05} d={0.02} color={DOOR_LIGHT} kind="paint" />)}
          <B x={W / 2 + 0.03} y={0.7} z={zf + 0.02} w={0.26} h={0.26} d={0.006} color="#ffffff" kind="paint" edges={false} />
          <TexPlane x={W / 2 + 0.16} y={0.83} z={zf + 0.0265} w={0.24} h={0.24} map={qrTex()} />
        </group>
      )}
    </group>
  );
}
// One canopy over the whole bank: a roof, a back upstand and the fascia with the FoodCloud logo
function LockerCanopy({ s, len }) {
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const { lines } = useContext(Look);
  const { Dd, z0 } = lockerZ();
  const ov = s.canopyOver ? 0.19 : 0; // flush with the bank's ends, or overhanging them
  const H = LOCKER.H * K, zc = z0 + Dd / 2, CW = len + 2 * ov;
  const map = useMemo(() => fasciaTex(CW - 0.02, hl), [CW, hl]);
  const nl = Math.max(1, Math.round(len / 1.3));
  return (
    <group>
      <B x={-ov} y={H + 0.385} z={zc - 0.345} w={CW} h={0.07} d={1.25} color={DOOR_LIGHT} kind="paint" />
      <B x={-ov} y={H + 0.2} z={zc + 0.88} w={CW} h={0.22} d={0.04} color={hl} kind="coat" />
      <TexPlane x={len / 2} y={H + 0.31} z={zc + 0.921} w={CW - 0.02} h={0.216} map={map} />
      <B x={0} y={H} z={zc - 0.305} w={len} h={0.385} d={0.05} color={DOOR_LIGHT} kind="paint" />
      {s.lights && (
        <group>
          <B x={0.05 - ov} y={H + 0.375} z={zc + 0.7} w={CW - 0.1} h={0.01} d={0.03} color="#fffbe8" emissive="#fff3c4" edges={false} />
          {!lines && Array.from({ length: nl }, (_, i) => (
            <pointLight key={i} position={[(i + 0.5) * len / nl, H + 0.25, zc + 0.75]} intensity={0.9} distance={2.6} decay={2} color="#fff1d6" />
          ))}
        </group>
      )}
    </group>
  );
}

export function ModuleBody({ m, s, selected, fill, open = null, right = false }) {
  const def = MODULES[m.type];
  const W = def.cells * CELL * K;
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const frame = (FRAME_HEX[s.frame] || FRAME_HEX.Natural)[s.kit] || FRAME_HEX.Natural[s.kit];
  const castors = (s.castors || s.placement === 'mobile') && !['cart', 'locker', 'lockerhub'].includes(m.type);
  const lift = castors && m.type !== 'gap' ? 0.125 : 0;
  const fk = s.kit === 'osb' || s.kit === 'ply' ? 'wood' : s.frame === 'Natural' ? 'metal' : 'coat';
  let body = null;
  if (['high', 'low', 'counter'].includes(m.type)) body = <Bay type={m.type} kit={s.kit} W={W} frame={frame} hl={hl} lights={s.lights} signs={s.signs} preset={m.preset} fk={fk} />;
  else if (m.type === 'fridge') body = <Fridge W={W} />;
  else if (m.type === 'cart') body = <Cart s={s} m={m} />;
  else if (m.type === 'locker' || m.type === 'lockerhub') body = <Locker s={s} m={m} hub={m.type === 'lockerhub'} open={open} right={right} />;
  else if (m.type === 'drawer') body = <Drawers W={W} frame={['hoop', 'grid', 'alply'].includes(s.kit) ? frame : '#ecebe7'} hl={hl} n={4} />;
  const f = fill ? { s: fill.s, d: fill.d } : null;
  return (
    <Fill.Provider value={f}>
    <group>
      {castors && m.type !== 'gap' && (() => { const z0 = m.type === 'drawer' ? D - 0.46 : 0; return [[0.06, z0 + 0.08], [W - 0.06, z0 + 0.08], [0.06, D - 0.08], [W - 0.06, D - 0.08]]; })().map(([x, z], i) => <Castor key={i} x={x} z={z} />)}
      <group position={[0, lift, 0]}>{body}</group>
      {m.type === 'gap' && <B x={0.02} y={0} z={0.02} w={W - 0.04} h={0.002} d={D - 0.04} color="#e7e5df" edges />}
      {selected && <SelectBox W={W} H={Math.max(def.h * K, 0.3) + lift + (m.type === 'cart' ? 0.125 : 0)} />}
    </group>
    </Fill.Provider>
  );
}

function SelectBox({ W, H }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 0.04, H + 0.04, D + 0.04)), [W, H]);
  return (
    <group position={[W / 2, H / 2, D / 2]}>
      <lineSegments geometry={geo} renderOrder={10}>
        <lineBasicMaterial color="#0b4fae" depthTest={false} transparent opacity={0.9} />
      </lineSegments>
      <mesh position={[0, -H / 2 + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W + 0.04, D + 0.04]} />
        <meshBasicMaterial color="#0b4fae" transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
}

// A click that ends a drag is not a tap
const tap = (fn) => (e) => { e.stopPropagation(); if (e.delta > 6) return; fn(); };
const hoverOn = (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; };
const hoverOff = () => { document.body.style.cursor = ''; };

function Animated({ x, delay, children, onClick }) {
  const g = useRef();
  const born = useRef(null);
  useFrame((st, dt) => {
    if (!g.current) return;
    if (born.current === null) { born.current = st.clock.elapsedTime + delay; g.current.position.x = x; }
    const t = ease((st.clock.elapsedTime - born.current) / 0.55);
    g.current.scale.set(1, Math.max(t, 0.0001), 1);
    g.current.position.x += (x - g.current.position.x) * (1 - Math.exp(-dt * 9));
  });
  return <group ref={g} scale={[1, 0.0001, 1]} onClick={onClick} onPointerOver={onClick ? hoverOn : undefined} onPointerOut={onClick ? hoverOff : undefined}>{children}</group>;
}

function Trolley({ s, x, z }) {
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const sk = s.kit || 'hoop';
  const kit = frameKit(sk);
  const frame = (FRAME_HEX[s.frame] || FRAME_HEX.Natural)[sk] || FRAME_HEX.Natural[sk];
  const fk = kit === 'osb' || kit === 'ply' ? 'wood' : s.frame === 'Natural' ? 'metal' : 'coat';
  const board = kit === 'osb' || kit === 'ply';
  const W = 0.905, Dd = 0.66, Hf = 0.97, p = 0.04, t = 0.018;
  // Board kits: the cart is built from the boards. Metal kits: a body inside the frame with a board top and door.
  // The pop-up kit (alply) has a birch ply body, top and door inside the aluminium frame.
  const bodyCol = board ? frame : sk === 'alply' ? PLY : '#f3f2ee';
  const topCol = board ? frame : sk === 'alply' ? PLY : OSB;
  const inset = kit === 'grid' ? p : board ? t : 0.03;
  return (
    <group position={[x, 0, z]}>
      {[[0.08, 0.08], [W - 0.08, 0.08], [0.08, Dd - 0.08], [W - 0.08, Dd - 0.08]].map(([cx, cz], i) => <Castor key={i} x={cx} z={cz} />)}
      <group position={[0, 0.125, 0]}>
        <B x={0} y={0} z={0} w={W} h={0.04} d={Dd} color="#bfc2c6" kind="metal" />
        <B x={inset} y={0.04} z={0.03} w={W - 2 * inset} h={0.76} d={Dd - 0.06} color={bodyCol} kind={board || sk === 'alply' ? 'wood' : 'plastic'} />
        <B x={inset + 0.01} y={0.06} z={Dd - 0.03} w={0.41} h={0.72} d={0.02} color={topCol} kind="wood" />
        <B x={board ? t : kit === 'grid' ? p : 0.02} y={0.8} z={0.02} w={W - 2 * (board ? t : kit === 'grid' ? p : 0.02)} h={0.08} d={Dd - 0.04} color={topCol} kind="wood" />
        <B x={W - inset - 0.02} y={0.88} z={0.2} w={0.006} h={0.1} d={0.3} color={hl} />
        {kit === 'grid' && (
          <group>
            {[[0, 0], [W - p, 0], [0, Dd - p], [W - p, Dd - p]].map(([px, pz], i) => <B key={i} x={px} y={0.04} z={pz} w={p} h={Hf - 0.04} d={p} color={frame} kind={fk} />)}
            {[0.04, Hf - p].map((y) => (
              <group key={y}>
                <B x={0} y={y} z={p} w={p} h={p} d={Dd - 2 * p} color={frame} kind={fk} />
                <B x={W - p} y={y} z={p} w={p} h={p} d={Dd - 2 * p} color={frame} kind={fk} />
              </group>
            ))}
          </group>
        )}
        {board && (
          <group>
            <SidePanel x={0} H={Hf} Dd={Dd} color={frame} />
            <SidePanel x={W - t} H={Hf} Dd={Dd} color={frame} />
          </group>
        )}
      </group>
      {kit === 'hoop' && (
        <group position={[0, 0.125, 0]} scale={[1, 0.86, 1]}>
          <Hoop x={0.0125} H={1.13} Dd={Dd} color={frame} metal={fk === 'metal'} />
          <Hoop x={W - 0.0125} H={1.13} Dd={Dd} color={frame} metal={fk === 'metal'} />
        </group>
      )}
    </group>
  );
}


// ---------------- Pop-up cart ----------------
// Pegboard holes: a dark dot texture laid just in front of a birch door
let pegTex = null;
function pegDots() {
  if (pegTex) return pegTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff';
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(16 + i * 32, 16 + j * 32, 5.5, 0, Math.PI * 2); g.fill(); }
  pegTex = new THREE.CanvasTexture(c);
  pegTex.wrapS = pegTex.wrapT = THREE.RepeatWrapping;
  return pegTex;
}
function Pegboard({ x, y, z, w, h }) {
  const { lines } = useContext(Look);
  const tex = useMemo(() => { const t = pegDots().clone(); t.needsUpdate = true; t.repeat.set(w / 0.05, h / 0.05); return t; }, [w, h]);
  if (lines) return null;
  return (
    <mesh position={[x + w / 2, y + h / 2, z]} raycast={() => null}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial color="#5a4a36" alphaMap={tex} transparent alphaTest={0.4} />
    </mesh>
  );
}

// A finger hole or slot, as a dark inset
function Hole({ x, y, z, r = 0.014 }) {
  return (
    <mesh position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[r, r, 0.003, 20]} />
      <meshStandardMaterial color="#3b3328" roughness={0.9} />
    </mesh>
  );
}

const TINS = ['#c8452f', '#e2a23b', '#3f7d4e', '#2f5d8c', '#d9d2c3', '#8a3b5c'];
const PACKS = ['#f0c75e', '#b85c38', '#efe6d2', '#6a8f3a', '#d86f45'];
// Food in an open display crate: tins and packets, the way a pantry shows stock
function Food({ x, y, z, h, seed = 0 }) {
  const items = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const k = (i * 7 + j * 3 + seed * 5) % 6;
    const cx = x + 0.07 + i * 0.13, cz = z + 0.08 + j * 0.145;
    if (k % 3 === 0) {
      const ph = Math.min(h - 0.02, 0.1);
      items.push(<B key={`${i}${j}`} x={cx - 0.05} y={y} z={cz - 0.06} w={0.1} h={ph} d={0.11} color={PACKS[(k + i + seed) % PACKS.length]} kind="paint" edges={false} />);
    } else {
      const th = Math.min(h - 0.015, 0.105);
      items.push(
        <group key={`${i}${j}`}>
          {[-0.022, 0.022].map((dx, n) => (
            <mesh key={n} position={[cx + dx, y + th / 2, cz + (n ? 0.03 : -0.03)]} castShadow>
              <cylinderGeometry args={[0.034, 0.034, th, 18]} />
              <meshStandardMaterial color={TINS[(k + n + j + seed) % TINS.length]} roughness={0.45} metalness={0.25} />
            </mesh>
          ))}
        </group>,
      );
    }
  }
  return <group>{items}</group>;
}

// An open-top food crate, 600 × 400, slid in front to back. Vented crates have slots in the front.
function FoodCrate({ x, y, z, h, color, role = 'stock', lid, vented, food, seed }) {
  const fill = useContext(Fill);
  if (fill) {
    const key = role === 'display' ? 'd' : 's';
    if (fill[key] <= 0) return <GhostCrate x={x} y={y} z={z} h={h} />;
    fill[key] -= 1;
  }
  const w = 0.4, d = 0.6, t = 0.007;
  const zf = z + d - t;
  const slots = [];
  if (vented) {
    const n = 9, sh = h * 0.42, sy = y + h * 0.26, gap = (w - 2 * t) / (n * 2 + 1);
    for (let i = 0; i <= n; i++) slots.push(<B key={i} x={x + t + i * 2 * gap} y={sy} z={zf} w={gap} h={sh} d={t} color={color} kind="plastic" edges={false} />);
  }
  return (
    <group>
      <B x={x} y={y} z={z} w={w} h={0.008} d={d} color={color} kind="plastic" />
      <B x={x} y={y} z={z} w={t} h={h} d={d} color={color} kind="plastic" />
      <B x={x + w - t} y={y} z={z} w={t} h={h} d={d} color={color} kind="plastic" />
      <B x={x} y={y} z={z} w={w} h={h} d={t} color={color} kind="plastic" />
      {vented ? (
        <group>
          <B x={x} y={y} z={zf} w={w} h={h * 0.26} d={t} color={color} kind="plastic" />
          <B x={x} y={y + h * 0.68} z={zf} w={w} h={h * 0.32} d={t} color={color} kind="plastic" />
          {slots}
        </group>
      ) : (
        <group>
          <B x={x} y={y} z={zf} w={w} h={h} d={t} color={color} kind="plastic" />
          <B x={x + w / 2 - 0.06} y={y + h - 0.05} z={zf + t} w={0.12} h={0.025} d={0.002} color="#4a4d52" kind="plastic" edges={false} />
        </group>
      )}
      {lid && <B x={x - 0.004} y={y + h} z={z - 0.004} w={w + 0.008} h={0.012} d={d + 0.008} color={color} kind="plastic" />}
      {food && !lid && <Food x={x} y={y + 0.008} z={z} h={h} seed={seed} />}
    </group>
  );
}

// A pair of ply runners the crate's rim sits on
function Runners({ a, sw, y, zb, zf }) {
  return (
    <group>
      <B x={a} y={y} z={zb} w={0.012} h={0.012} d={zf - zb} color={PLY} kind="wood" />
      <B x={a + sw - 0.012} y={y} z={zb} w={0.012} h={0.012} d={zf - zb} color={PLY} kind="wood" />
    </group>
  );
}

function CoolBox({ x, y, z, hl, real }) {
  const w = 0.38, h = 0.36, d = 0.52;
  if (!real) return <GhostCrate x={x - 0.01} y={y} z={z + 0.04} h={h} />;
  return (
    <group>
      <B x={x} y={y} z={z} w={w} h={h - 0.06} d={d} color="#f3f5f7" kind="plastic" />
      <B x={x - 0.005} y={y + h - 0.06} z={z - 0.005} w={w + 0.01} h={0.06} d={d + 0.01} color={hl} kind="paint" />
      <B x={x + w / 2 - 0.07} y={y + h - 0.12} z={z + d} w={0.14} h={0.03} d={0.012} color="#3a3c40" kind="coat" edges={false} />
      <B x={x + w - 0.1} y={y + 0.12} z={z + d} w={0.06} h={0.08} d={0.004} color="#e8eaec" kind="paint" edges={false} />
    </group>
  );
}

function Cart({ s, m, z = (D - CART.D * K) / 2 }) {
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const frame = (FRAME_HEX[s.frame] || FRAME_HEX.Natural).alply || FRAME_HEX.Natural.alply;
  const fk = s.frame === 'Natural' ? 'metal' : 'coat';
  const spec = cartSpec(m, s.fridge);
  const W = CART.W * K, Dd = CART.D * K, p = 0.03, t = 0.018;
  const y0 = 0.125, topY = CART.top * K, yT = topY - t;
  const sw = (W - 4 * p) / 3;
  const sx = (i) => p + i * (sw + p);
  const yb = y0 + p, yt = yT - p, ih = yt - yb;
  const zb = z + p, zf = z + Dd - p, zF = z + Dd; // inner back, inner front, frame face
  const F = (props) => <B color={frame} kind={fk} {...props} />;
  const cool = (s.accessories.coolbox || 0) > 0;
  const totes = (s.accessories.totes || 0) > 0;
  const posts = [0, sx(1) - p, sx(2) - p, W - p];

  const section = (type, i) => {
    const a = sx(i);
    const cx = a + (sw - 0.4) / 2;
    const cz = zf - 0.6;
    switch (type) {
      case 'crates': {
        const y1 = yb + 0.29, y2 = yb + 0.465;
        return (
          <group key={i}>
            <FoodCrate x={cx} y={yb + 0.004} z={cz} h={0.24} color={CRATE} lid role="stock" />
            <Runners a={a} sw={sw} y={y1 - 0.012} zb={zb} zf={zf} />
            <FoodCrate x={cx} y={y1} z={cz + 0.02} h={0.13} color={hl} vented food role="display" seed={i * 2} />
            <Runners a={a} sw={sw} y={y2 - 0.012} zb={zb} zf={zf} />
            <FoodCrate x={cx} y={y2} z={cz + 0.11} h={0.13} color={hl} vented food role="display" seed={i * 2 + 1} />
          </group>
        );
      }
      case 'store': {
        const y1 = yb + 0.33;
        return (
          <group key={i}>
            <FoodCrate x={cx} y={yb + 0.004} z={cz} h={0.24} color={CRATE} lid role="stock" />
            <Runners a={a} sw={sw} y={y1 - 0.012} zb={zb} zf={zf} />
            <FoodCrate x={cx} y={y1} z={cz} h={0.24} color={CRATE} lid role="stock" />
            {/* locking pegboard door on a top and bottom track */}
            <F x={a} y={yt - 0.012} z={zF - 0.03} w={sw} h={0.012} d={0.03} />
            <F x={a} y={yb} z={zF - 0.03} w={sw} h={0.008} d={0.03} />
            <B x={a + 0.004} y={yb + 0.008} z={zF - 0.022} w={sw - 0.008} h={ih - 0.022} d={t} color={PLY} kind="wood" />
            <Pegboard x={a + 0.03} y={yb + 0.05} z={zF - 0.0035} w={sw - 0.06} h={ih - 0.12} />
            <B x={a + sw - 0.035} y={yb + ih / 2 - 0.08} z={zF - 0.005} w={0.012} h={0.16} d={0.003} color="#3b3328" kind="paint" edges={false} />
            <mesh position={[a + sw - 0.03, yt - 0.06, zF - 0.002]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.011, 0.011, 0.008, 20]} />
              <meshStandardMaterial color="#b9bcc0" {...MAT.metal} />
            </mesh>
          </group>
        );
      }
      case 'cubby': {
        const dh = 0.3;
        return (
          <group key={i}>
            <B x={a + 0.004} y={yb + 0.004} z={zF - 0.022} w={sw - 0.008} h={dh - 0.008} d={t} color={PLY} kind="wood" />
            <Hole x={a + sw / 2} y={yb + dh - 0.05} z={zF - 0.0035} />
            <B x={a} y={yb + dh} z={zb} w={sw} h={t} d={zf - zb + p - 0.004} color={PLY} kind="wood" />
            {totes && [0, 1, 2, 3].map((n) => (
              <group key={n}>
                <B x={a + 0.06} y={yb + dh + t + n * 0.018} z={zf - 0.36} w={sw - 0.12} h={0.016} d={0.3} color="#ece4d2" kind="paint" edges={false} />
                {n === 3 && <B x={a + sw / 2 - 0.05} y={yb + dh + t + 4 * 0.018} z={zf - 0.25} w={0.1} h={0.002} d={0.1} color={hl} kind="paint" edges={false} />}
              </group>
            ))}
          </group>
        );
      }
      case 'chilled': {
        const out = 0.14;
        return (
          <group key={i}>
            <B x={a + 0.01} y={yb + 0.03} z={zb + out} w={sw - 0.02} h={t} d={zf - zb + 0.01} color={PLY} kind="wood" />
            <F x={a} y={yb + 0.02} z={zb} w={0.012} h={0.01} d={zf - zb} />
            <F x={a + sw - 0.012} y={yb + 0.02} z={zb} w={0.012} h={0.01} d={zf - zb} />
            <CoolBox x={a + (sw - 0.38) / 2} y={yb + 0.03 + t} z={zb + out + 0.05} hl={hl} real={cool} />
          </group>
        );
      }
      case 'drawers': {
        const dh = ih / 3;
        return (
          <group key={i}>
            {[0, 1, 2].map((n) => (
              <group key={n}>
                <B x={a + 0.004} y={yb + n * dh + 0.004} z={zF - 0.022} w={sw - 0.008} h={dh - 0.008} d={t} color={PLY} kind="wood" />
                <Hole x={a + sw / 2} y={yb + n * dh + dh - 0.05} z={zF - 0.0035} />
              </group>
            ))}
          </group>
        );
      }
      default: return null;
    }
  };

  return (
    <group>
      {[[0.08, z + 0.09], [W - 0.08, z + 0.09], [0.08, z + Dd - 0.09], [W - 0.08, z + Dd - 0.09]].map(([cx, cz], i) => <Castor key={i} x={cx} z={cz} />)}
      {/* aluminium frame: posts at the corners and between sections, rails top and bottom */}
      {posts.map((x) => [z, z + Dd - p].map((pz) => <F key={`${x}-${pz}`} x={x} y={y0} z={pz} w={p} h={yT - y0} d={p} />))}
      {[y0, yT - p].map((y) => (
        <group key={y}>
          <F x={p} y={y} z={z} w={W - 2 * p} h={p} d={p} />
          <F x={p} y={y} z={z + Dd - p} w={W - 2 * p} h={p} d={p} />
          <F x={0} y={y} z={z + p} w={p} h={p} d={Dd - 2 * p} />
          <F x={W - p} y={y} z={z + p} w={p} h={p} d={Dd - 2 * p} />
        </group>
      ))}
      {/* birch ply: deck, ends, back, dividers and worktop */}
      <B x={p} y={yb - t} z={zb} w={W - 2 * p} h={t} d={zf - zb} color={PLY} kind="wood" />
      <B x={p / 2 - t / 2} y={yb} z={zb} w={t} h={ih} d={zf - zb} color={PLY} kind="wood" />
      <B x={W - p / 2 - t / 2} y={yb} z={zb} w={t} h={ih} d={zf - zb} color={PLY} kind="wood" />
      <B x={p} y={yb} z={z + p / 2 - t / 2} w={W - 2 * p} h={ih} d={t} color={PLY} kind="wood" />
      {[1, 2].map((i) => <B key={i} x={sx(i) - p / 2 - t / 2} y={yb} z={zb} w={t} h={ih} d={zf - zb} color={PLY} kind="wood" />)}
      <B x={-0.006} y={yT} z={z - 0.006} w={W + 0.012} h={t} d={Dd + 0.012} color={PLY} kind="wood" />
      <B x={-0.006} y={topY} z={z - 0.006} w={W + 0.012} h={0.016} d={0.012} color={PLY} kind="wood" />
      <B x={-0.006} y={topY} z={z + 0.006} w={0.012} h={0.016} d={Dd - 0.006} color={PLY} kind="wood" />
      <B x={W - 0.006} y={topY} z={z + 0.006} w={0.012} h={0.016} d={Dd - 0.006} color={PLY} kind="wood" />
      {/* highlight strip along the front top rail */}
      <B x={p + 0.02} y={yT - p + 0.006} z={zF} w={W - 2 * p - 0.04} h={p - 0.012} d={0.003} color={hl} kind="paint" edges={false} />
      {/* Signs on: a plain sign board in the highlight colour across the front, under the worktop */}
      {s.signs && <B x={0.004} y={yT - 0.1} z={zF + 0.001} w={W - 0.008} h={0.1} d={0.01} color={hl} kind="paint" />}
      {spec.sections.map(section)}
      {s.lights && [0, 1, 2].map((i) => <LedStrip key={`l${i}`} x={sx(i) + 0.03} y={yt - 0.012} z={zf - 0.08} w={sw - 0.06} glow={1.1} />)}
      {spec.shelves && [-1, 1].map((side) => {
        const sx0 = side < 0 ? -0.3 : W, sy = topY - 0.04;
        return (
          <group key={side}>
            <B x={sx0} y={sy} z={z - 0.006} w={0.3} h={t} d={Dd + 0.012} color={PLY} kind="wood" />
            {[z + 0.06, z + Dd - 0.072].map((bz) => (
              <mesh key={bz} position={[side < 0 ? -0.1 : W + 0.1, sy - 0.095, bz + 0.006]} rotation={[0, 0, side < 0 ? 0.78 : -0.78]} castShadow>
                <boxGeometry args={[0.012, 0.27, 0.012]} />
                <meshStandardMaterial color={frame} {...MAT[fk]} />
              </mesh>
            ))}
            {totes && side > 0 && [0, 1, 2].map((n) => <B key={n} x={W + 0.05} y={sy + t + n * 0.016} z={z + 0.18} w={0.22} h={0.014} d={0.3} color="#ece4d2" kind="paint" edges={false} />)}
          </group>
        );
      })}
      {spec.handle && (
        <group>
          {[0.25, W - 0.25].map((hx) => <F key={hx} x={hx - 0.012} y={topY - 0.12} z={z - 0.06} w={0.024} h={0.024} d={0.06} />)}
          <mesh position={[W / 2, topY - 0.108, z - 0.07]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.0125, 0.0125, W - 0.44, 16]} />
            <meshStandardMaterial color={frame} {...MAT[fk]} />
          </mesh>
        </group>
      )}
    </group>
  );
}

const BASE_FOV = 32;
function Rig({ cx, cz, len, view, depth, H, inset = 0, insetB = 0, insetT = 0 }) {
  const { camera, controls, size } = useThree();
  // Shift the picture into the free area (left of the side panel, above the sheet) without changing its scale
  const off = useRef({ x: 0, y: 0 });
  const shiftY = Math.max(0, insetB - insetT);
  useFrame((_, dt) => {
    const o = off.current;
    const k = Math.min(1, dt * 9);
    const nx = Math.abs(inset - o.x) < 0.5 ? inset : o.x + (inset - o.x) * k;
    const ny = Math.abs(shiftY - o.y) < 0.5 ? shiftY : o.y + (shiftY - o.y) * k;
    if (nx === o.x && ny === o.y && o.w === size.width && o.h === size.height) return;
    o.x = nx; o.y = ny; o.w = size.width; o.h = size.height;
    const w = size.width, h = Math.max(size.height, 1);
    const fw = w + nx, fh = h + ny;
    camera.aspect = fw / fh;
    camera.fov = (2 * Math.atan(Math.tan((BASE_FOV * Math.PI) / 360) * (fh / h)) * 180) / Math.PI;
    if (nx > 0 || ny > 0) camera.setViewOffset(fw, fh, nx, ny, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  });
  const until = useRef(0);
  const fitDist = (ix, ib, it) => {
    const availH = Math.max(size.height - ib - it, 120);
    const aspect = (size.width - ix) / availH;
    const v = 2 * Math.atan(Math.tan((BASE_FOV * Math.PI) / 360) * (availH / Math.max(size.height, 1)));
    const hf = 2 * Math.atan(Math.tan(v / 2) * aspect);
    const span = view === 'side' ? depth : len;
    const narrow = size.width < 600;
    const distW = (span * (narrow ? 0.54 : 0.62) + (narrow ? 0.2 : 0.5)) / Math.tan(hf / 2);
    const distH = (H * 0.62 + 0.3) / Math.tan(v / 2);
    return Math.max(distW, distH, 2.4) + (view === 'side' ? 0 : depth / 2);
  };
  const insets = useRef({ inset, insetB, insetT });
  insets.current = { inset, insetB, insetT };
  // Re-frame fully when the pantry, view or screen changes
  const goal = useMemo(() => {
    const { inset: ix, insetB: ib, insetT: it } = insets.current;
    const dist = fitDist(ix, ib, it);
    const target = new THREE.Vector3(cx, H * 0.48, cz);
    const pos = {
      '3d': [cx + dist * 0.42, H * 0.75 + 0.5, cz + dist * 0.92],
      front: [cx, H * 0.5, cz + dist],
      side: [cx + dist + len / 2, H * 0.5, cz + 0.001],
      plan: [cx, dist * 1.1, cz + 0.01],
    }[view];
    return { target, pos: new THREE.Vector3(...pos), ins: { ...insets.current } };
  }, [cx, cz, len, view, depth, H, size.width, size.height]);
  const from = useRef(null);
  useEffect(() => { until.current = performance.now(); from.current = { pos: camera.position.clone(), target: null }; }, [goal]);
  // When a panel opens or closes, keep the user's angle and only move closer or further away
  const dolly = useRef(null);
  const lastIns = useRef(null);
  const lastGoal = useRef(goal);
  useEffect(() => {
    // A full re-frame in the same change already uses the new panel sizes
    if (lastGoal.current !== goal) { lastGoal.current = goal; lastIns.current = { inset, insetB, insetT }; return; }
    const prev = lastIns.current || goal.ins;
    lastIns.current = { inset, insetB, insetT };
    if (prev.inset === inset && prev.insetB === insetB && prev.insetT === insetT) return;
    const ratio = fitDist(inset, insetB, insetT) / fitDist(prev.inset, prev.insetB, prev.insetT);
    if (Math.abs(ratio - 1) < 0.01) return;
    const off = camera.position.clone().sub(controls ? controls.target : new THREE.Vector3());
    const base = dolly.current ? dolly.current.endLen : (from.current && !from.current.done ? goal.pos.distanceTo(goal.target) : off.length());
    dolly.current = { t0: performance.now(), endLen: base * ratio, start: null };
  }, [inset, insetB, insetT, goal]);
  useFrame(() => {
    if (!controls) return;
    if (from.current && !from.current.done) {
      const t = Math.min(1, (performance.now() - until.current) / 900);
      if (!from.current.target) from.current.target = controls.target.clone();
      if (t >= 1) from.current.done = true;
      const e = ease(t);
      camera.position.lerpVectors(from.current.pos, goal.pos, e);
      controls.target.lerpVectors(from.current.target, goal.target, e);
      controls.update();
      if (dolly.current) dolly.current.t0 = performance.now();
      return;
    }
    const d = dolly.current;
    if (!d) return;
    if (!d.start) { d.start = camera.position.clone().sub(controls.target); d.startLen = d.start.length(); d.start.normalize(); }
    const t = Math.min(1, (performance.now() - d.t0) / 500);
    const L = d.startLen + (d.endLen - d.startLen) * ease(t);
    camera.position.copy(controls.target).addScaledVector(d.start, L);
    controls.update();
    if (t >= 1) dolly.current = null;
  });
  return null;
}

// Studio backdrop: a dome with a flat floor and a wide cove, so the camera can go all the way round
const DOME_LO = '#eef0f2', DOME_HI = '#d3d8de';
// the floor round the kit is a touch darker than the backdrop, so the units read as standing on something
const FLOOR = '#e1e5ea';
function domeGeometry() {
  const R = 40, cove = 8, floorR = R - cove;
  const prof = [];
  for (let r = 0; r < floorR; r += r < 16 ? 0.5 : 1) prof.push(new THREE.Vector2(r, 0));
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; prof.push(new THREE.Vector2(floorR + Math.sin(a) * cove, cove - Math.cos(a) * cove)); }
  for (let i = 1; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; prof.push(new THREE.Vector2(R * Math.cos(a) + 0.0001, cove + R * Math.sin(a))); }
  const g = new THREE.LatheGeometry(prof, 96);
  const lo = new THREE.Color(DOME_LO), hi = new THREE.Color(DOME_HI), fl = new THREE.Color(FLOOR), c = new THREE.Color();
  const pos = g.attributes.position; const col = [];
  // the gradient starts above eye level, so no line shows where the floor meets the curve.
  // On the floor, the darker tone fades out with distance, so the far floor blends into the backdrop.
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), r = Math.hypot(pos.getX(i), pos.getZ(i));
    c.copy(fl).lerp(lo, THREE.MathUtils.smoothstep(r, 1.5, 12));
    c.lerp(hi, THREE.MathUtils.smoothstep(y, 1.4, 16));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
let domeGeo = null;
function Dome({ x, z }) {
  if (!domeGeo) domeGeo = domeGeometry();
  return (
    <mesh geometry={domeGeo} position={[x, 0, z]} raycast={() => null}>
      <meshBasicMaterial vertexColors toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

// Soft floor shadows, painted rather than rendered, so they stay soft from every angle
let blobTex = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const rect = (blur, inset) => { g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = blur; g.shadowOffsetX = 1000; g.fillStyle = '#000'; g.fillRect(inset - 1000, inset, 256 - 2 * inset, 256 - 2 * inset); };
  rect(48, 56);
  const dot = document.createElement('canvas'); dot.width = dot.height = 128;
  const d = dot.getContext('2d'); const r = d.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,0.85)'); r.addColorStop(0.35, 'rgba(0,0,0,0.35)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = r; d.fillRect(0, 0, 128, 128);
  // a tighter, darker dot for where each wheel meets the floor
  const con = document.createElement('canvas'); con.width = con.height = 64;
  const k = con.getContext('2d'); const q = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.3, 'rgba(0,0,0,0.85)'); q.addColorStop(0.7, 'rgba(0,0,0,0.25)'); q.addColorStop(1, 'rgba(0,0,0,0)');
  k.fillStyle = q; k.fillRect(0, 0, 64, 64);
  blobTex = { rect: new THREE.CanvasTexture(c), dot: new THREE.CanvasTexture(dot), contact: new THREE.CanvasTexture(con) };
  return blobTex;
}
function Blob({ x, z, w, d, opacity, tex }) {
  return (
    <mesh position={[x, 0.003, z]} rotation-x={-Math.PI / 2} renderOrder={1} raycast={() => null}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={tex} color="#2b323b" transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
// castor centres, in from the footprint's edges: the cart's trolley sits 2 cm in from the 70 cm module depth
const CASTOR_INSET = (m) => (m.type === 'cart' ? { cx: 0.08, cz: 0.1 } : { cx: 0.06, cz: 0.08 });
// feet: [{ x, z, w, d, castors, cx, cz }] in world metres, x and z at the footprint's centre
function FloorShadows({ feet }) {
  const t = blobTexture();
  return (
    <group>
      {feet.map((f, i) => (
        <group key={i}>
          <Blob x={f.x} z={f.z + 0.06} w={f.w * 1.9} d={f.d * 1.9} opacity={0.42} tex={t.rect} />
          <Blob x={f.x} z={f.z + 0.02} w={f.w * 1.35} d={f.d * 1.35} opacity={0.32} tex={t.rect} />
          {/* the darker floor right under the unit */}
          <Blob x={f.x} z={f.z} w={f.w * 1.08} d={f.d * 1.08} opacity={0.4} tex={t.rect} />
          {f.castors && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], j) => {
            const cx = f.x + sx * (f.w / 2 - (f.cx ?? 0.07)), cz = f.z + sz * (f.d / 2 - (f.cz ?? 0.08));
            return (
              <group key={j}>
                <Blob x={cx} z={cz} w={0.16} d={0.16} opacity={0.5} tex={t.dot} />
                {/* where the wheel touches the floor */}
                <Blob x={cx} z={cz} w={0.1} d={0.15} opacity={0.75} tex={t.contact} />
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function Stage({ len, cz, wall, lines, hq, shadows = true, soft = true }) {
  const span = Math.max(6, len + 4);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  if (!lines) {
    return (
      <>
        <color attach="background" args={['#dfe3e8']} />
        <Dome x={len / 2} z={cz} />
        {shadows && (
          <mesh rotation-x={-Math.PI / 2} position={[len / 2, 0.001, cz]} receiveShadow raycast={() => null}>
            <planeGeometry args={[span + 4, span + 4]} />
            <shadowMaterial transparent opacity={0.16} color="#1f2630" />
          </mesh>
        )}
        <hemisphereLight args={['#fbfcfe', '#d6dbe1', 0.55]} />
        <primitive object={tgt} position={[len / 2, 0, cz]} />
        <directionalLight position={[len / 2 + 1.5, 5, cz + 4]} target={tgt} intensity={0.8} color="#fffaf3" castShadow={shadows}
          shadow-mapSize={hq ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02}
          shadow-camera-left={-span / 2} shadow-camera-right={span / 2} shadow-camera-top={span / 2} shadow-camera-bottom={-span / 2} shadow-camera-far={20} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3.6} color="#fffaf3" position={[0, 5, 2.5]} rotation-x={Math.PI / 2} scale={[7, 4, 1]} />
          <Lightformer form="rect" intensity={1.3} color="#ffffff" position={[0, 1.5, 9]} scale={[12, 4, 1]} />
          <Lightformer form="rect" intensity={1.5} color="#ffffff" position={[-5, 3, 0]} rotation-y={Math.PI / 2} scale={[0.6, 6, 1]} />
          <Lightformer form="rect" intensity={0.4} color="#eef1f5" position={[0, 2, -6]} rotation-y={Math.PI} scale={[12, 6, 1]} />
        </Environment>
        {hq && soft && <SoftShadows size={14} samples={20} focus={0.8} />}
        {wall && (
          <mesh position={[len / 2, 1.7, -0.06]} renderOrder={-1}>
            <planeGeometry args={[len + 14, 3.4]} />
            <meshBasicMaterial color="#f1f3f5" toneMapped={false} depthWrite={false} />
          </mesh>
        )}
      </>
    );
  }
  return (
    <>
      <color attach="background" args={['#e9f0fa']} />
      {lines ? (
        <>
          <ambientLight intensity={1.2} />
          <directionalLight position={[3, 6, 5]} intensity={1.2} />
        </>
      ) : (
        <>
          <hemisphereLight args={['#ffffff', '#d8e4f5', 0.7]} />
          <primitive object={tgt} position={[len / 2, 0, cz]} />
          <directionalLight position={[len / 2 + 3, 6.5, cz + 5]} target={tgt} intensity={1.6} castShadow={shadows}
            shadow-mapSize={hq ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02}
            shadow-camera-left={-span / 2} shadow-camera-right={span / 2} shadow-camera-top={span / 2} shadow-camera-bottom={-span / 2} shadow-camera-far={20} />
          <directionalLight position={[-4, 3, 2]} intensity={0.45} />
          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={1.6} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
            <Lightformer form="rect" intensity={1.4} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={1.0} position={[6, 2, 4]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="ring" color="#dbe7fb" intensity={0.8} position={[0, 2, 9]} scale={6} />
          </Environment>
          {hq && soft && <SoftShadows size={14} samples={20} focus={0.8} />}
        </>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[len / 2, -0.002, cz]}>
        <planeGeometry args={[60, 60]} />
        <meshBasicMaterial color="#e9f0fa" toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[len / 2, -0.001, cz]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial transparent opacity={0.1} color="#0b2a5e" />
      </mesh>
      {wall && (
        <mesh position={[len / 2, 1.7, -0.06]} renderOrder={-1}>
          <planeGeometry args={[len + 14, 3.4]} />
          <meshBasicMaterial color="#f2f6fc" toneMapped={false} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}

function Post({ hq }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={0.12} distanceFalloff={0.3} intensity={1.1} color="#2a3038" halfRes={!hq} quality={hq ? 'medium' : 'low'} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Vignette offset={0.3} darkness={0.35} />
      <Noise opacity={0.03} premultiply blendFunction={BlendFunction.NORMAL} />
      <SMAA />
    </EffectComposer>
  );
}

// Neutral tone mapping for the studio look; R3F's flat prop resets it when Lines is toggled
function ToneMap({ lines }) {
  const { gl } = useThree();
  useEffect(() => { gl.toneMapping = lines ? THREE.NoToneMapping : THREE.NeutralToneMapping; }, [gl, lines]);
  return null;
}

function Capture({ apiRef, box }) {
  const { gl, scene, size } = useThree();
  useEffect(() => {
    if (!apiRef) return undefined;
    apiRef.current = (W = 1500, Hpx = 1000) => {
      const [x0, y0, z0, x1, y1, z1] = box;
      const c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const az = THREE.MathUtils.degToRad(32), el = THREE.MathUtils.degToRad(26);
      const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
      cam.position.copy(c).addScaledVector(dir, 30);
      cam.lookAt(c);
      cam.updateMatrixWorld();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
        const p = new THREE.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
      const aspect = W / Hpx;
      let w = (maxX - minX) * 1.16, h = (maxY - minY) * 1.16;
      if (w / h > aspect) h = w / aspect; else w = h * aspect;
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      cam.left = cx - w / 2; cam.right = cx + w / 2; cam.top = cy + h / 2; cam.bottom = cy - h / 2;
      cam.updateProjectionMatrix();
      const pr = gl.getPixelRatio();
      gl.setPixelRatio(1);
      gl.setSize(W, Hpx, false);
      gl.render(scene, cam);
      const url = gl.domElement.toDataURL('image/png');
      gl.setPixelRatio(pr);
      gl.setSize(size.width, size.height, false);
      return url;
    };
    return () => { apiRef.current = null; };
  }, [apiRef, box, gl, scene, size]);
  return null;
}

export default function Scene({ s, selectedId, onSelect, view, glRef, addAt, onAdd, menu, addMenu, inset = 0, insetB = 0, insetT = 0, lines = false, captureRef, hidePlus = false, canAdd = true }) {
  const len = s.modules.reduce((t, m) => t + MODULES[m.type].cells * CELL * K, 0);
  const floating = s.placement === 'floating';
  const wall = s.placement === 'wall';
  let x = 0;
  let gs = 3 * (s.accessories.crateGrey || 0), ds = 3 * (s.accessories.crateDisplay || 0);
  const placed = s.modules.map((m) => {
    const [cs, cd] = cratesOf(m, s.fridge);
    const fill = { s: Math.min(gs, cs), d: m.preset === 'open' ? 0 : Math.min(ds, cd) };
    gs -= fill.s; ds -= fill.d;
    const p = { m, x, fill }; x += MODULES[m.type].cells * CELL * K; return p;
  });
  // Pick-up lockers: show a collection door, a chilled door and the drop-off hatch open
  const pickup = s.use === 'pickup';
  if (pickup && s.lockersOpen !== false) {
    const first = (f) => placed.find(({ m }) => m.type === 'locker' && f(lockerCol(m, s.fridge)));
    const amb = first((c) => c !== 'chilled' && c !== 'dropoff'), ch = first((c) => c === 'chilled'), dr = first((c) => c === 'dropoff');
    if (amb) amb.open = LOCKER_COLUMNS[lockerCol(amb.m, s.fridge)].doors.length - 1;
    if (ch) ch.open = 1;
    if (dr) dr.open = 0;
  }
  const hubAt = placed.findIndex(({ m }) => m.type === 'lockerhub');
  const topH = (mods) => Math.max(1.0, ...mods.map((m) => MODULES[m.type].h * K)) + (pickup ? LOCKER.canopy * K : 0);
  const trolleys = s.accessories.trolley || 0;
  const fullLen = len + (trolleys ? 0.45 + trolleys * 1.05 - 0.145 : 0);
  const full = s.modules.reduce((t, m) => t + MODULES[m.type].cells, 0) >= 12;
  const showPlus = !hidePlus && canAdd && (view === '3d' || view === 'front');
  const cz = D / 2;
  const kitKey = `${s.kit}-${s.frame}-${lines ? 'l' : 'r'}`;
  const hq = typeof window !== 'undefined' && window.innerWidth >= 900;
  return (
    <Look.Provider value={{ lines }}>
    <Canvas flat={lines} shadows dpr={[1, hq ? 2 : 1.5]} gl={{ preserveDrawingBuffer: true, antialias: lines, powerPreference: 'high-performance' }} camera={{ position: [4, 2, 5], fov: 32 }}
      onCreated={({ gl }) => { if (glRef) glRef.current = gl; if (!lines) gl.toneMapping = THREE.NeutralToneMapping; }} onPointerMissed={() => onSelect && onSelect(null)}>
      <ToneMap lines={lines} />
      <Stage len={len} cz={cz} wall={wall} lines={lines} hq={hq} shadows={view !== 'plan' && !lines} />
      {view !== 'plan' && !lines && <FloorShadows feet={[
        ...placed.filter(({ m }) => m.type !== 'gap').map(({ m, x }) => { const W = MODULES[m.type].cells * CELL * K; return { x: x + W / 2, z: cz, w: W, d: D, castors: m.type === 'cart' || !!(s.castors || s.placement === 'mobile'), ...CASTOR_INSET(m) }; }),
        ...Array.from({ length: trolleys }, (_, i) => ({ x: len + 0.45 + i * 1.05 + 0.4525, z: D - 0.66 + 0.33, w: 0.905, d: 0.66, castors: true, cx: 0.08, cz: 0.08 })),
      ]} />}
      {view !== 'plan' && lines && <ContactShadows key={`cs-${s.modules.map((m) => m.type).join('')}-${s.placement}`} position={[len / 2, 0.001, cz]} scale={Math.max(6, len + 4)} blur={2.2} opacity={lines ? 0.3 : 0.45} far={1.6} resolution={1024} color="#0b2a5e" />}
      {placed.map(({ m, x, fill, open }, i) => (
        <Animated key={`${m.id}-${kitKey}`} x={x} delay={i * 0.07} onClick={tap(() => onSelect && onSelect(m.id))}>
          <ModuleBody m={m} s={s} selected={selectedId === m.id} fill={fill} open={open ?? null} right={pickup && hubAt >= 0 && i > hubAt} />
        </Animated>
      ))}
      {pickup && len > 0 && <LockerCanopy s={s} len={len} />}
      {pickup && len > 0 && <LockerEnds s={s} len={len} />}
      {showPlus && !addAt && !selectedId && ['left', 'right'].map((side) => (
        <Html key={side} position={[side === 'left' ? -0.32 : len + 0.32, 0.95, cz]} center zIndexRange={[3, 1]}>
          <button className="plus3d" aria-label={`Add a module on the ${side}`} onClick={(e) => { e.stopPropagation(); onAdd && onAdd(side); }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></button>
        </Html>
      ))}
      {addAt && addMenu && (
        <Html position={[addAt === 'left' ? -0.1 : len + 0.1, 1.2, cz]} zIndexRange={[4, 2]}>
          <div className={`pop pop-${addAt}`} onPointerDown={(e) => e.stopPropagation()}>{addMenu}</div>
        </Html>
      )}
      {selectedId && menu && placed.filter(({ m }) => m.id === selectedId).map(({ m, x }) => {
        const W = MODULES[m.type].cells * CELL * K;
        const top = Math.max(MODULES[m.type].h * K, 0.3) + ((s.castors || s.placement === 'mobile') ? 0.125 : 0);
        return (
          <Html key={m.id} position={[x + W / 2, top + 0.08, cz]} zIndexRange={[4, 2]}>
            <div className="pop pop-up" onPointerDown={(e) => e.stopPropagation()}>{menu}</div>
          </Html>
        );
      })}
      {Array.from({ length: trolleys }, (_, i) => (
        <Animated key={`t${i}`} x={len + 0.45 + i * 1.05} delay={0.1}>
          <Trolley s={s} x={0} z={D - 0.66} />
        </Animated>
      ))}
      <OrbitControls makeDefault enableDamping minDistance={1.2} maxDistance={28} maxPolarAngle={Math.PI / 2 - 0.02} />
      <Capture apiRef={captureRef} box={[pickup && s.canopyOver ? -0.2 : Math.min(0, -0.05), 0, 0, fullLen + (pickup && s.canopyOver ? 0.2 : 0), topH(s.modules) + ((s.castors || s.placement === 'mobile') ? 0.125 : 0), pickup ? D + 0.35 : D]} />
      {!lines && hq && <Post hq={hq} />}
      <Rig inset={inset} insetB={insetB} insetT={insetT} cx={fullLen / 2} cz={cz} len={Math.max(fullLen, 0.66)} view={view} depth={D} H={topH(s.modules) + ((s.castors || s.placement === 'mobile') ? 0.125 : 0)} />
    </Canvas>
    </Look.Provider>
  );
}

export function ModuleViewer({ m, s, lines = false }) {
  const def = MODULES[m.type];
  const W = def.cells * CELL * K;
  const H = Math.max(def.h * K, 0.9);
  return (
    <Look.Provider value={{ lines }}>
    <Canvas flat={lines} shadows dpr={[1, 2]} camera={{ position: [W / 2 + 2.2, H * 0.7 + 0.5, 2.8], fov: 30 }} onCreated={({ gl }) => { if (!lines) gl.toneMapping = THREE.NeutralToneMapping; }}>
      <Stage len={0} cz={0} wall={false} lines={lines} hq soft={false} />
      {lines
        ? <ContactShadows position={[0, 0.001, 0]} scale={5} blur={2.2} opacity={0.45} far={1.6} color="#0b2a5e" />
        : <FloorShadows feet={[{ x: 0, z: 0, w: W, d: D, castors: m.type === 'cart' || !!(s.castors || s.placement === 'mobile'), ...CASTOR_INSET(m) }]} />}
      <group position={[-W / 2, 0, -D / 2]}>
        <ModuleBody m={m} s={s} />
      </group>
      {!lines && <Post hq />}
      <OrbitControls autoRotate autoRotateSpeed={1.2} enableDamping target={[0, H / 2, 0]} minDistance={1.2} maxDistance={8} />
    </Canvas>
    </Look.Provider>
  );
}
