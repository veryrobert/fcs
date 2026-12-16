import { CELL, DEPTH, MODULES, PRESETS, PRICE, CRATES, ACCESSORIES, KITS, POPUP_KINDS, USES } from './data.js';

const GRID = 100;
export const snap = (v) => Math.round(v / GRID) * GRID;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let uid = 0;
export const newId = () => `m${++uid}`;

export const cellsUsed = (mods) => mods.reduce((s, m) => s + MODULES[m.type].cells, 0);

export function presetCells(level, fridge) {
  return cellsUsed(PRESETS[level].map((t) => ({ type: t }))) + (fridge ? 1 : 0);
}

export function fillLayout(level, width, fridge) {
  // Keep room for the fridge first, then fill the rest with the level's bays
  let room = width - (fridge ? 1 : 0);
  const out = [];
  for (const t of PRESETS[level]) {
    const c = MODULES[t].cells;
    if (c <= room) { out.push({ id: newId(), type: t, preset: 'display' }); room -= c; }
  }
  // fill what is left so the run is never empty
  while (room >= 2) { out.push({ id: newId(), type: 'low', preset: 'display' }); room -= 2; }
  if (room === 1) { out.push({ id: newId(), type: 'drawer', preset: 'display' }); room -= 1; }
  if (fridge) out.splice(Math.min(out.length, 2), 0, { id: newId(), type: 'fridge', preset: 'display' });
  return out;
}

export const metres = (cells) => (cells * CELL) / 1000;
export const modW = (t) => Math.round(MODULES[t].cells * CELL);   // mm
export const modD = (t) => MODULES[t].d || DEPTH;                 // mm
export const runLen = (mods) => mods.reduce((t, m) => t + modW(m.type), 0);

// The tent or van that a pop-up comes in, if any
export const shellOf = (s) => (s.use === 'away' ? POPUP_KINDS[s.popup]?.shell : null) || null;
// Module types this pantry can use
export const typesFor = (s) => (s.use === 'away' ? (POPUP_KINDS[s.popup] || POPUP_KINDS.cart).types : USES[1].types);
export const hasFridge = (mods) => mods.some((m) => m.type === 'fridge' || m.type === 'vanfridge');

// Starting layout from how it's used, the length of the back wall and chilled food
export function layoutFor(use, wallMm, chilled, popup) {
  const mk = (type) => ({ id: newId(), type, preset: 'display' });
  if (use === 'away' && popup === 'tent') return [mk('table'), mk('cart')];
  if (use === 'away' && popup === 'truck') return [mk('vanrack'), mk('counter'), mk(chilled ? 'vanfridge' : 'drawer')];
  if (use === 'away') return [mk('cart')];
  const n = Math.min(9, Math.floor((wallMm - 100) / CELL));
  const r = n - (chilled ? 1 : 0);
  const bays = Math.max(0, Math.min(4, Math.floor(r / 2)));
  const out = [];
  if (bays === 1) out.push(mk('high'));
  if (bays >= 2) { out.push(mk('low')); for (let i = 1; i < bays; i++) out.push(mk(i === 3 ? 'counter' : 'high')); }
  if (r - bays * 2 >= 1 && (chilled || bays >= 4)) out.push(mk('drawer'));
  if (chilled && n >= 1) out.push(mk('fridge'));
  if (!out.length) out.push(mk('cart'));
  return out;
}

// ---- Where the run sits on the room plan (all mm). rot 0: along the top, fronts facing into the room ----
export function runBox(s) {
  const len = runLen(s.modules), d = DEPTH;
  const along = s.run.rot % 180 === 0;
  return { x: s.run.x, y: s.run.y, w: along ? len : d, h: along ? d : len, len, d };
}
// Plan rectangle of each module, in run order (left to right as you face the fronts)
export function planRects(s) {
  const b = runBox(s);
  let lx = 0;
  return s.modules.map((m) => {
    const w = modW(m.type), dd = modD(m.type);
    const r = s.run.rot;
    let rect;
    if (r === 0) rect = { x: b.x + lx, y: b.y, w, h: dd };
    else if (r === 180) rect = { x: b.x + b.len - lx - w, y: b.y + b.d - dd, w, h: dd };
    else if (r === 90) rect = { x: b.x + b.d - dd, y: b.y + lx, w: dd, h: w };
    else rect = { x: b.x, y: b.y + b.len - lx - w, w: dd, h: w };
    lx += w;
    return { m, ...rect };
  });
}
// The room rectangle in the 3D scene's frame: x along the run from its left end, z out from its back
export function roomInRun(s) {
  const b = runBox(s), r = s.run.rot;
  const toLocal = (X, Y) => (r === 0 ? [X - b.x, Y - b.y] : r === 180 ? [b.x + b.len - X, b.y + b.d - Y] : r === 90 ? [Y - b.y, b.x + b.d - X] : [b.y + b.len - Y, X - b.x]);
  const pts = [[0, 0], [s.room.w, 0], [0, s.room.h], [s.room.w, s.room.h]].map(([X, Y]) => toLocal(X, Y));
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}
// Room left along the run's direction, and whether the run sits against a wall
export function fit(s) {
  const b = runBox(s);
  const axis = s.run.rot % 180 === 0 ? s.room.w : s.room.h;
  const back = { 0: b.y <= 0, 180: b.y + b.h >= s.room.h, 90: b.x + b.w >= s.room.w, 270: b.x <= 0 }[s.run.rot];
  const hit = (s.shapes || []).some((p) => p.x < b.x + b.w && p.x + p.w > b.x && p.y < b.y + b.h && p.y + p.h > b.y);
  return { axis, used: b.len, spare: axis - b.len, over: b.len > axis, back, hit };
}
// Keep the run inside the room
export function keepRun(s, run = s.run) {
  const b = runBox({ ...s, run });
  return { ...run, x: clamp(run.x, 0, Math.max(0, s.room.w - b.w)), y: clamp(run.y, 0, Math.max(0, s.room.h - b.h)) };
}
// Shift the run so the modules already there stay put when one is added at an end
export function shiftForAdd(run, side, w) {
  const r = run.rot, out = { ...run };
  if (side === 'left') { if (r === 0) out.x -= w; if (r === 90) out.y -= w; }
  else { if (r === 180) out.x -= w; if (r === 270) out.y -= w; }
  return out;
}
// Placement follows the plan: carts move; bays against a wall or standing free
export function placementOf(s) {
  if (s.use === 'away' && s.castors) return 'mobile';
  return fit(s).back ? 'wall' : 'floating';
}
export const fmtM = (m) => `${(Math.round(m * 10) / 10).toFixed(1)} m`;
export const euro = (n) => `€${(Math.round(n / 10) * 10).toLocaleString('en-IE')}`;
export const euroExact = (n) => `€${Math.round(n).toLocaleString('en-IE')}`;

export function summarise(s) {
  const mods = s.modules;
  const cells = cellsUsed(mods);
  const runs = 1;
  const length = runLen(mods) / 1000;
  const area = length * (DEPTH / 1000) * runs;
  let stock = 0, display = 0;
  for (const m of mods) { stock += CRATES[m.type][0]; display += m.preset === 'open' ? 0 : CRATES[m.type][1]; }
  stock *= runs; display *= runs;
  const castors = s.castors || s.placement === 'mobile';
  const supplied = 3 * ((s.accessories.crateGrey || 0) + (s.accessories.crateDisplay || 0));
  const kitName = (KITS.find((k) => k.id === s.kit) || KITS[0]).title.toLowerCase();

  const lines = [];
  const bays = mods.filter((m) => ['high', 'low', 'counter'].includes(m.type));
  const count = (t) => mods.filter((m) => m.type === t).length * runs;
  const shell = shellOf(s);
  if (shell) lines.push({ group: 'Modules', name: shell.name, qty: 1, unit: shell.price, total: shell.price });
  const what = { fridge: 'plug-in fridge on plinth', cart: 'with castors and lid', table: '1830 × 760, with fitted cloth', vanfridge: 'compressor, 50 L, with fixing kit' };
  for (const t of ['cart', 'table', 'high', 'low', 'vanrack', 'counter', 'fridge', 'vanfridge', 'drawer']) {
    const n = count(t);
    if (!n) continue;
    const unit = PRICE.module(t, s.kit);
    lines.push({ group: 'Modules', name: `${MODULES[t].name}, ${what[t] || kitName}`, qty: n, unit, total: unit * n });
  }
  const nMods = mods.filter((m) => !['gap', 'cart', 'table', 'vanrack', 'vanfridge'].includes(m.type)).length * runs;
  if (castors && nMods) lines.push({ group: 'Options', name: 'Castor set, 4 wheels, 2 braked', qty: nMods, unit: PRICE.castors, total: PRICE.castors * nMods });
  const lightBays = mods.filter((m) => m.type === 'high').length * runs;
  if (s.lights && lightBays) lines.push({ group: 'Options', name: 'LED bar under top rail', qty: lightBays, unit: PRICE.lights, total: PRICE.lights * lightBays });
  if (s.signs && bays.length) lines.push({ group: 'Options', name: 'Header sign in highlight colour', qty: bays.length * runs, unit: PRICE.sign, total: PRICE.sign * bays.length * runs });
  const chilled = hasFridge(mods);
  for (const a of ACCESSORIES) {
    if (a.needs === 'fridge' && !chilled) continue;
    const q = s.accessories[a.id] || 0;
    if (q) lines.push({ group: 'Accessories', name: `${a.name} (${a.unit})`, qty: q, unit: a.price, total: a.price * q });
  }
  const parts = lines.reduce((t, l) => t + l.total, 0);
  const assembly = parts * PRICE.assembly;
  const total = parts + assembly;
  return {
    cells, length, area, stock, display, crates: stock + display, spaces: stock + display, supplied, runs,
    lines, parts, assembly, total, low: total * (1 - PRICE.spread), high: total * (1 + PRICE.spread),
    mm: { length: runLen(mods), depth: DEPTH * runs },
  };
}

// Detailed parts for the quote, per module type and kit
export function partsFor(type, kit) {
  const frame = {
    hoop: ['Bent tube side frame, Ø25 aluminium', 2],
    grid: ['Upright, 40 × 40 extrusion', 4],
    alply: ['Upright, 40 × 40 extrusion', 4],
    osb: ['Side panel, 18 mm OSB', 2],
    ply: ['Side panel, 18 mm birch ply', 2],
  }[kit];
  const board = kit === 'ply' || kit === 'alply' ? '18 mm birch ply' : '18 mm OSB';
  const rails = kit === 'grid' || kit === 'alply' ? ['Rail, 40 × 40 extrusion', 8] : kit === 'hoop' ? ['Rail, Ø20 tube', 6] : ['Cross rail, slot-together', 4];
  switch (type) {
    case 'high': return [frame, rails, [`Shelf, ${board}, 1215 × 605`, 2], ['Angled tray, folded aluminium', 1], ['Back panel, perforated steel', 1]];
    case 'low': return [frame, rails, [`Shelf, ${board}, 1215 × 605`, 2], ['Angled tray, folded aluminium', 1], ['Back panel, perforated steel', 1]];
    case 'counter': return [frame, rails, [`Worktop, ${board}`, 1], [`Shelf, ${board}, 1215 × 605`, 1]];
    case 'fridge': return [['Plug-in fridge, 600 wide, 130 L', 1], ['Plinth', 1], ['Temperature logger', 1]];
    case 'cart': return [['Cart frame, 30 × 30 aluminium', 1], ['Body panels, 18 mm birch ply', 4], ['Birch ply lid with padlock hasp', 1], ['Crate runners', 6], ['Castor, 125 mm, 2 braked', 4], ['Sign mast', 1]];
    case 'table': return [['Folding trestle table, 1830 × 760, steel legs', 1], ['Fitted table cloth in highlight colour', 1]];
    case 'vanrack': return [frame, rails, ['Shelf with crate lip, 18 mm ply, 1240 × 600', 3], ['Wall bracket, steel, bolts into van frame', 4], ['Ratchet strap for crates', 2]];
    case 'vanfridge': return [['12 V compressor fridge, 50 L', 1], ['Floor fixing kit', 1], ['Fused cable to leisure battery', 1], ['Temperature logger', 1]];
    case 'drawer': return [['Drawer shell, folded steel 660 × 460 × 260', 4], ['Drawer with rolled pull', 4], ['Top tray', 1], ['Plinth', 1]];
    default: return [];
  }
}

// First-build estimate from the layout. Sample figures.
const BUILD_MIN = { high: 45, low: 35, counter: 30, fridge: 20, drawer: 25, gap: 0, cart: 10, table: 5, vanrack: 50, vanfridge: 40 };
export function buildTime(s) {
  const mods = s.modules.filter((x) => x.type !== 'gap');
  const tall = mods.some((x) => ['high', 'counter', 'vanrack'].includes(x.type));
  const bays = mods.filter((x) => ['high', 'low', 'counter'].includes(x.type)).length;
  const shellCrew = s.use === 'away' && (s.popup === 'tent' || s.popup === 'truck') ? 2 : 1;
  const crew = Math.max(shellCrew, Math.min(4, (tall || bays > 1 ? 2 : 1) + (bays > 3 ? 1 : 0)));
  // GUESS: putting the gazebo up takes two people about 20 minutes; the van fit-out is done by the partner
  const work = 15 + (s.popup === 'tent' && s.use === 'away' ? 20 : 0) + mods.reduce((t, x) => t + BUILD_MIN[x.type], 0);
  const mins = Math.ceil(work / (crew === 1 ? 1 : crew * 0.85) / 15) * 15;
  const h = Math.floor(mins / 60), mm = mins % 60;
  const time = h ? `${h} h${mm ? ` ${mm} min` : ''}` : `${mm} min`;
  return { crew, mins, label: `about ${time} with ${crew === 1 ? 'one person' : `${crew} people`}` };
}
