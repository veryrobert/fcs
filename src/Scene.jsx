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
import { CELL, DEPTH, MODULES, FRAME_HEX, HIGHLIGHTS, CRATES } from './data.js';
import { shellOf, roomInRun } from './model.js';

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
  return <meshStandardMaterial color={lines ? '#2e3136' : '#e4c31f'} roughness={lines ? 0.8 : 0.55} />;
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
    if (lights) parts.push(<B key="l" x={a + 0.05} y={H - 0.16} z={D - 0.12} w={iw - 0.1} h={0.012} d={0.03} color="#fffbe8" emissive="#fff3c4" edges={false} />);
  } else if (type === 'low') {
    parts.push(<Rails key="r2" kit={kit} a={a} iw={iw} y={0.582} color={frame} fk={fk} />);
    parts.push(<B key="s1" x={a} y={0.582} z={0.04} w={iw} h={0.018} d={D - 0.08} color={shelfCol} kind="wood" />);
    parts.push(<AngledTray key="t" a={a} iw={iw} yf={0.86} hl={hl} preset={preset} />);
    parts.push(<Panel key="p" x={a} y={0.62} z={0.02} w={iw} h={0.5} color={hl} kind="paint" />);
    if (signs) parts.push(<B key="sg" x={a + 0.02} y={1.02} z={D + 0.005} w={iw - 0.04} h={0.12} d={0.008} color={hl} kind="paint" />);
  } else if (type === 'counter') {
    parts.push(<Rails key="r1" kit={kit} a={a} iw={iw} y={0.5} color={frame} fk={fk} />);
    parts.push(...threeCrates(a, iw, 0.5, z0, { h: 0.22 }).map((c, i) => <group key={`c${i}`}>{c}</group>));
    parts.push(<B key="top" x={-0.01} y={H - 0.02} z={-0.01} w={W + 0.02} h={0.025} d={D + 0.02} color={shelfCol} kind="wood" />);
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

// Tent: trestle table with a cloth, display crates on top
function Table({ W, hl }) {
  const top = 0.74, leg = '#8b9096';
  const legs = [0.14, W - 0.17];
  return (
    <group>
      {legs.map((x) => (
        <group key={x}>
          <B x={x} y={0} z={0.08} w={0.03} h={top - 0.03} d={0.03} color={leg} kind="metal" />
          <B x={x} y={0} z={D - 0.11} w={0.03} h={top - 0.03} d={0.03} color={leg} kind="metal" />
          <B x={x} y={0.12} z={0.11} w={0.03} h={0.025} d={D - 0.22} color={leg} kind="metal" />
        </group>
      ))}
      <B x={0} y={top - 0.035} z={0} w={W} h={0.035} d={D} color="#f1efe9" kind="plastic" />
      <B x={-0.004} y={top} z={-0.004} w={W + 0.008} h={0.004} d={D + 0.008} color="#f7f5f0" kind="paint" edges={false} />
      <B x={-0.004} y={0.22} z={D + 0.002} w={W + 0.008} h={top - 0.218} d={0.004} color={hl} kind="paint" />
      <B x={-0.008} y={0.22} z={0} w={0.004} h={top - 0.218} d={D + 0.006} color={hl} kind="paint" />
      <B x={W + 0.004} y={0.22} z={0} w={0.004} h={top - 0.218} d={D + 0.006} color={hl} kind="paint" />
      {threeCrates(0.18, W - 0.36, top + 0.004, 0.06, { color: hl, h: 0.14, role: 'display' }).map((c, i) => <group key={i}>{c}</group>)}
    </group>
  );
}

// Food truck: racking bolted to the van wall, crate lips and a strap on each shelf
function VanRack({ W, frame, fk, hl }) {
  const dd = 0.6, p = 0.04, H = MODULES.vanrack.h * K, a = p, iw = W - 2 * p;
  const shelves = [0.08, 0.56, 1.04];
  return (
    <group>
      {[[0, 0], [W - p, 0], [0, dd - p], [W - p, dd - p]].map(([x, z], i) => <B key={i} x={x} y={0} z={z} w={p} h={H} d={p} color={frame} kind={fk} />)}
      {[...shelves, H - p].map((y) => (
        <group key={y}>
          <B x={p} y={y} z={0} w={W - 2 * p} h={p} d={p} color={frame} kind={fk} />
          <B x={p} y={y} z={dd - p} w={W - 2 * p} h={p} d={p} color={frame} kind={fk} />
        </group>
      ))}
      {shelves.map((y) => (
        <group key={`s${y}`}>
          <B x={a} y={y + p} z={0.01} w={iw} h={0.018} d={dd - 0.02} color="#e7d3ae" kind="wood" />
          <B x={a} y={y + p} z={dd - 0.018} w={iw} h={0.07} d={0.018} color="#e7d3ae" kind="wood" />
        </group>
      ))}
      {threeCrates(a, iw, shelves[0] + p + 0.018, 0.0, { lid: true, h: 0.3, role: 'stock' }).map((c, i) => <group key={`a${i}`}>{c}</group>)}
      {threeCrates(a, iw, shelves[1] + p + 0.018, 0.0, { color: hl, h: 0.22, role: 'display' }).map((c, i) => <group key={`b${i}`}>{c}</group>)}
      {shelves.slice(0, 2).map((y, i) => <B key={`st${y}`} x={a} y={y + p + (i ? 0.14 : 0.2)} z={dd + 0.002} w={iw} h={0.035} d={0.006} color="#2f3540" kind="rubber" edges={false} />)}
      <B x={a + 0.02} y={0.012} z={0.0} w={iw - 0.04} h={0.02} d={0.02} color="#6b6e73" kind="metal" />
    </group>
  );
}

function VanFridge({ W }) {
  return (
    <group>
      <B x={0.04} y={0} z={0.08} w={W - 0.08} h={0.04} d={0.56} color="#6b6e73" kind="metal" />
      <B x={0.04} y={0.04} z={0.08} w={W - 0.08} h={0.62} d={0.56} color="#e9eaec" kind="paint" />
      <B x={0.035} y={0.66} z={0.075} w={W - 0.07} h={0.06} d={0.57} color="#3a3d42" kind="plastic" />
      <B x={W / 2 - 0.12} y={0.62} z={0.64} w={0.24} h={0.03} d={0.025} color="#3a3d42" kind="plastic" />
      <B x={0.1} y={0.12} z={0.642} w={0.12} h={0.05} d={0.004} color="#1d2b44" kind="plastic" edges={false} />
    </group>
  );
}

// The tent or van around the run. r is the floor in the run's frame, in metres.
function Shell({ kind, r, hl, view }) {
  const { x0, x1, z0, z1 } = r;
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (kind === 'tent') {
    const H = 2.1, p = 0.035, leg = '#9aa0a6';
    return (
      <group>
        {[[x0, z0], [x1 - p, z0], [x0, z1 - p], [x1 - p, z1 - p]].map(([x, z], i) => <B key={i} x={x} y={0} z={z} w={p} h={H} d={p} color={leg} kind="metal" />)}
        {[[x0, z0], [x1 - p, z0], [x0, z1 - p], [x1 - p, z1 - p]].map(([x, z], i) => <B key={`w${i}`} x={x + p / 2 - 0.13} y={0} z={z + p / 2 - 0.13} w={0.26} h={0.06} d={0.26} color="#3a3d42" kind="rubber" />)}
        <B x={x0} y={H - p} z={z0} w={w} h={p} d={p} color={leg} kind="metal" />
        <B x={x0} y={H - p} z={z1 - p} w={w} h={p} d={p} color={leg} kind="metal" />
        <B x={x0} y={H - p} z={z0} w={p} h={p} d={d} color={leg} kind="metal" />
        <B x={x1 - p} y={H - p} z={z0} w={p} h={p} d={d} color={leg} kind="metal" />
        <B x={x0 - 0.01} y={H - 0.22} z={z1 - 0.002} w={w + 0.02} h={0.22} d={0.006} color={hl} kind="paint" />
        <B x={x0 - 0.01} y={H - 0.22} z={z0 - 0.004} w={w + 0.02} h={0.22} d={0.006} color={hl} kind="paint" />
        <B x={x0 - 0.006} y={H - 0.22} z={z0} w={0.006} h={0.22} d={d} color={hl} kind="paint" />
        <B x={x1} y={H - 0.22} z={z0} w={0.006} h={0.22} d={d} color={hl} kind="paint" />
        <mesh position={[cx, 0.95, z0 - 0.002]} receiveShadow>
          <planeGeometry args={[w, 1.9]} />
          <meshStandardMaterial color="#f4f3ef" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {view === '3d' && (
          <mesh position={[cx, H + 0.35, cz]} rotation={[0, Math.PI / 4, 0]} scale={[w / Math.SQRT2 * 1.01, 1, d / Math.SQRT2 * 1.01]} castShadow>
            <coneGeometry args={[1, 0.7, 4, 1, true]} />
            <meshStandardMaterial color={hl} roughness={0.8} side={THREE.DoubleSide} transparent opacity={0.92} />
          </mesh>
        )}
      </group>
    );
  }
  // Van: a cutaway of the load space. Floor, lined back and end walls, the hatch side left open.
  const H = 1.9, t = 0.02, skin = 0.05;
  const ply = '#e4cfa6';
  return (
    <group>
      <B x={x0 - skin} y={0.001} z={z0 - skin} w={w + 2 * skin} h={0.006} d={d + skin} color="#4a4f57" kind="rubber" />
      <B x={x0} y={0} z={z0 - t} w={w} h={H} d={t} color={ply} kind="wood" />
      <B x={x0 - t} y={0} z={z0} w={t} h={H} d={d} color={ply} kind="wood" />
      <B x={x1} y={0} z={z0} w={t} h={H} d={d} color={ply} kind="wood" />
      <B x={x0 - skin} y={-0.06} z={z0 - skin} w={w + 2 * skin} h={H + 0.1} d={skin - t} color="#f5f6f7" kind="paint" />
      <B x={x0 - skin} y={-0.06} z={z0 - t} w={skin - t} h={H + 0.1} d={d + t} color="#f5f6f7" kind="paint" />
      <B x={x1 + t} y={-0.06} z={z0 - t} w={skin - t} h={H + 0.1} d={d + t} color="#f5f6f7" kind="paint" />
      <B x={x0} y={0.002} z={z0 + 0.02} w={w} h={0.012} d={0.03} color="#9aa0a6" kind="metal" />
      <B x={x0} y={0.002} z={z1 - 0.05} w={w} h={0.012} d={0.03} color="#9aa0a6" kind="metal" />
      <B x={x0 + 0.1} y={H - 0.04} z={z0} w={w - 0.2} h={0.02} d={0.04} color="#fffbe8" emissive="#fff3c4" edges={false} />
    </group>
  );
}

export function ModuleBody({ m, s, selected, fill }) {
  const def = MODULES[m.type];
  const W = def.cells * CELL * K;
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  const frame = (FRAME_HEX[s.frame] || FRAME_HEX.Natural)[s.kit] || FRAME_HEX.Natural[s.kit];
  const castors = (s.castors || s.placement === 'mobile') && !['cart', 'table', 'vanrack', 'vanfridge'].includes(m.type);
  const lift = castors && m.type !== 'gap' ? 0.125 : 0;
  const fk = s.kit === 'osb' || s.kit === 'ply' ? 'wood' : s.frame === 'Natural' ? 'metal' : 'coat';
  let body = null;
  if (['high', 'low', 'counter'].includes(m.type)) body = <Bay type={m.type} kit={s.kit} W={W} frame={frame} hl={hl} lights={s.lights} signs={s.signs} preset={m.preset} fk={fk} />;
  else if (m.type === 'fridge') body = <Fridge W={W} />;
  else if (m.type === 'cart') body = <Trolley s={s} x={0} z={0.02} />;
  else if (m.type === 'table') body = <Table W={W} hl={hl} />;
  else if (m.type === 'vanrack') body = <VanRack W={W} frame={['hoop', 'grid', 'alply'].includes(s.kit) ? frame : '#c9ccd0'} fk={fk === 'wood' ? 'metal' : fk} hl={hl} />;
  else if (m.type === 'vanfridge') body = <VanFridge W={W} />;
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
function domeGeometry() {
  const R = 40, cove = 8, floorR = R - cove;
  const prof = [];
  for (let r = 0; r < floorR; r += 1) prof.push(new THREE.Vector2(r, 0));
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; prof.push(new THREE.Vector2(floorR + Math.sin(a) * cove, cove - Math.cos(a) * cove)); }
  for (let i = 1; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; prof.push(new THREE.Vector2(R * Math.cos(a) + 0.0001, cove + R * Math.sin(a))); }
  const g = new THREE.LatheGeometry(prof, 96);
  const lo = new THREE.Color(DOME_LO), hi = new THREE.Color(DOME_HI), c = new THREE.Color();
  const pos = g.attributes.position; const col = [];
  // the gradient starts above eye level, so no line shows where the floor meets the curve
  for (let i = 0; i < pos.count; i++) { c.copy(lo).lerp(hi, THREE.MathUtils.smoothstep(pos.getY(i), 1.4, 16)); col.push(c.r, c.g, c.b); }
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
  blobTex = { rect: new THREE.CanvasTexture(c), dot: new THREE.CanvasTexture(dot) };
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
// feet: [{ x, z, w, d, castors }] in world metres, x and z at the footprint's centre
function FloorShadows({ feet }) {
  const t = blobTexture();
  return (
    <group>
      {feet.map((f, i) => (
        <group key={i}>
          <Blob x={f.x} z={f.z + 0.06} w={f.w * 1.9} d={f.d * 1.9} opacity={0.42} tex={t.rect} />
          <Blob x={f.x} z={f.z + 0.02} w={f.w * 1.35} d={f.d * 1.35} opacity={0.32} tex={t.rect} />
          {f.castors && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], j) => (
            <Blob key={j} x={f.x + sx * (f.w / 2 - 0.07)} z={f.z + sz * (f.d / 2 - 0.08)} w={0.16} d={0.16} opacity={0.5} tex={t.dot} />
          ))}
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
  const shell = shellOf(s);
  const wall = s.placement === 'wall' && !shell;
  const sr = shell && s.room ? (() => { const r = roomInRun(s); return { x0: r.x0 * K, x1: r.x1 * K, z0: r.z0 * K, z1: r.z1 * K }; })() : null;
  const shellKind = s.popup;
  const hlHex = HIGHLIGHTS.find((h) => h.id === s.highlight).hex;
  let x = 0;
  let gs = 3 * (s.accessories.crateGrey || 0), ds = 3 * (s.accessories.crateDisplay || 0);
  const placed = s.modules.map((m) => {
    const [cs, cd] = CRATES[m.type];
    const fill = { s: Math.min(gs, cs), d: m.preset === 'open' ? 0 : Math.min(ds, cd) };
    gs -= fill.s; ds -= fill.d;
    const p = { m, x, fill }; x += MODULES[m.type].cells * CELL * K; return p;
  });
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
        ...placed.filter(({ m }) => m.type !== 'gap').map(({ m, x }) => { const W = MODULES[m.type].cells * CELL * K; return { x: x + W / 2, z: cz, w: W, d: D, castors: m.type === 'cart' || !!(s.castors || s.placement === 'mobile') }; }),
        ...Array.from({ length: trolleys }, (_, i) => ({ x: len + 0.45 + i * 1.05 + 0.4525, z: D - 0.66 + 0.33, w: 0.905, d: 0.66, castors: true })),
      ]} />}
      {view !== 'plan' && lines && <ContactShadows key={`cs-${s.modules.map((m) => m.type).join('')}-${s.placement}`} position={[len / 2, 0.001, cz]} scale={Math.max(6, len + 4)} blur={2.2} opacity={lines ? 0.3 : 0.45} far={1.6} resolution={1024} color="#0b2a5e" />}
      {placed.map(({ m, x, fill }, i) => (
        <Animated key={`${m.id}-${kitKey}`} x={x} delay={i * 0.07} onClick={tap(() => onSelect && onSelect(m.id))}>
          <ModuleBody m={m} s={s} selected={selectedId === m.id} fill={fill} />
        </Animated>
      ))}
      {sr && <Shell kind={shellKind} r={sr} hl={hlHex} view={view} />}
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
      <Capture apiRef={captureRef} box={sr ? [sr.x0, 0, sr.z0, sr.x1, shellKind === 'tent' ? 2.8 : 2.0, sr.z1] : [Math.min(0, -0.05), 0, 0, fullLen, Math.max(1.0, ...s.modules.map((m) => MODULES[m.type].h * K)) + ((s.castors || s.placement === 'mobile') ? 0.125 : 0), D]} />
      {!lines && hq && <Post hq={hq} />}
      {shellKind === 'tent' && sr
        ? <Rig inset={inset} insetB={insetB} insetT={insetT} cx={(sr.x0 + sr.x1) / 2} cz={(sr.z0 + sr.z1) / 2} len={sr.x1 - sr.x0} view={view} depth={sr.z1 - sr.z0} H={2.6} />
        : <Rig inset={inset} insetB={insetB} insetT={insetT} cx={fullLen / 2} cz={cz} len={Math.max(fullLen, 0.66)} view={view} depth={D} H={Math.max(1.0, ...s.modules.map((m) => MODULES[m.type].h * K)) + ((s.castors || s.placement === 'mobile') ? 0.125 : 0)} />}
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
        : <FloorShadows feet={[{ x: 0, z: 0, w: W, d: D, castors: m.type === 'cart' || !!(s.castors || s.placement === 'mobile') }]} />}
      <group position={[-W / 2, 0, -D / 2]}>
        <ModuleBody m={m} s={s} />
      </group>
      {!lines && <Post hq />}
      <OrbitControls autoRotate autoRotateSpeed={1.2} enableDamping target={[0, H / 2, 0]} minDistance={1.2} maxDistance={8} />
    </Canvas>
    </Look.Provider>
  );
}
