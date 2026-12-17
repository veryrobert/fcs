import { CELL, DEPTH, MODULES, PRESETS, PRICE, ACCESSORIES, KITS, CART_SECTIONS, CART_ADDONS, LOCKER_COLUMNS, DOOR_SIZES, cartSpec, cratesOf, lockerCol, lockerDoors } from './data.js';

const GRID = 100;
export const snap = (v) => Math.round(v / GRID) * GRID;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let uid = 0;
export const newId = () => `m${++uid}`;
// After loading a saved or shared build, carry on numbering after its highest id
export const syncIds = (mods) => { for (const m of mods || []) { const n = parseInt(String(m.id).slice(1), 10); if (n > uid) uid = n; } };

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

// Starting layout from how it's used, the length of the back wall and chilled food
export function layoutFor(use, wallMm, chilled) {
  const mk = (type) => ({ id: newId(), type, preset: 'display' });
  if (use === 'away') return [mk('cart')];
  if (use === 'pickup') return lockerBank('medium', chilled);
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

// A locker bank in three sizes: columns left to right around the screen column
export const BANKS = {
  small: { name: 'Small', cols: ['large', 'hub', 'small'] },
  medium: { name: 'Medium', cols: ['large', 'mixed', 'hub', 'small', 'medium'] },
  large: { name: 'Large', cols: ['large', 'large', 'mixed', 'dropoff', 'hub', 'small', 'medium'] },
};
export function lockerBank(size, chilled) {
  const cols = [...BANKS[size].cols];
  if (chilled) cols.splice(cols.indexOf('hub') + 1, 0, 'chilled');
  return cols.map((c) => (c === 'hub' ? { id: newId(), type: 'lockerhub', preset: 'display' } : { id: newId(), type: 'locker', preset: 'display', column: c }));
}
// How many doors of each size a bank has
export function doorCount(mods, fridge) {
  const n = { S: 0, M: 0, L: 0 };
  for (const m of mods) for (const d of lockerDoors(m, fridge)) n[d] += 1;
  return { ...n, total: n.S + n.M + n.L };
}

// Where the run sits on the room plan (all mm). rot 0: along the top, fronts facing into the room ----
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
  for (const m of mods) { const [cs, cd] = cratesOf(m, s.fridge); stock += cs; display += m.preset === 'open' ? 0 : cd; }
  stock *= runs; display *= runs;
  const castors = s.castors || s.placement === 'mobile';
  const supplied = 3 * ((s.accessories.crateGrey || 0) + (s.accessories.crateDisplay || 0));
  const kitName = (KITS.find((k) => k.id === s.kit) || KITS[0]).title.toLowerCase();

  const lines = [];
  const bays = mods.filter((m) => ['high', 'low', 'counter'].includes(m.type));
  const count = (t) => mods.filter((m) => m.type === t).length * runs;
  const lockers = mods.filter((m) => m.type === 'locker');
  for (const c of Object.keys(LOCKER_COLUMNS)) {
    const n = lockers.filter((m) => lockerCol(m, s.fridge) === c).length * runs;
    const d = LOCKER_COLUMNS[c];
    if (n) lines.push({ group: 'Modules', name: `Locker column, ${d.name.toLowerCase()}, powder-coated steel`, qty: n, unit: d.price, total: d.price * n });
  }
  for (const t of ['lockerhub', 'cart', 'high', 'low', 'counter', 'fridge', 'drawer']) {
    const n = count(t);
    if (!n) continue;
    const unit = PRICE.module(t, s.kit);
    lines.push({ group: 'Modules', name: `${MODULES[t].name}, ${t === 'fridge' ? 'plug-in fridge on plinth' : t === 'cart' ? 'aluminium and birch, on castors' : t === 'lockerhub' ? 'touchscreen, code reader and locker software' : kitName}`, qty: n, unit, total: unit * n });
  }
  const carts = mods.filter((m) => m.type === 'cart').map((m) => cartSpec(m, s.fridge));
  const nShelves = carts.filter((c) => c.shelves).length, nHandles = carts.filter((c) => c.handle).length;
  if (nShelves) lines.push({ group: 'Options', name: 'Fold-out side shelves, pair', qty: nShelves, unit: CART_ADDONS.shelves, total: CART_ADDONS.shelves * nShelves });
  if (nHandles) lines.push({ group: 'Options', name: 'Push handle', qty: nHandles, unit: CART_ADDONS.handle, total: CART_ADDONS.handle * nHandles });
  const nMods = s.use === 'pickup' ? 0 : mods.filter((m) => m.type !== 'gap' && m.type !== 'cart').length * runs;
  if (castors && nMods) lines.push({ group: 'Options', name: 'Castor set, 4 wheels, 2 braked', qty: nMods, unit: PRICE.castors, total: PRICE.castors * nMods });
  const lightBays = mods.filter((m) => ['high', 'low', 'counter', 'cart'].includes(m.type)).length * runs;
  if (s.lights && lightBays) lines.push({ group: 'Options', name: 'LED strip under the top', qty: lightBays, unit: PRICE.lights, total: PRICE.lights * lightBays });
  const cols = mods.filter((m) => m.type === 'locker' || m.type === 'lockerhub').length * runs;
  if (cols) lines.push({ group: 'Options', name: 'Canopy with FoodCloud fascia, per column', qty: cols, unit: PRICE.canopy, total: PRICE.canopy * cols });
  if (s.lights && cols) lines.push({ group: 'Options', name: 'LED downlight in the canopy', qty: cols, unit: PRICE.lockerLights, total: PRICE.lockerLights * cols });
  const signed = bays.length + mods.filter((m) => m.type === 'cart').length;
  if (s.signs && signed) lines.push({ group: 'Options', name: 'Sign board in highlight colour', qty: signed * runs, unit: PRICE.sign, total: PRICE.sign * signed * runs });
  const hasFridge = mods.some((x) => x.type === 'fridge');
  for (const a of ACCESSORIES) {
    if (a.needs === 'fridge' && !hasFridge) continue;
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
export function partsFor(type, kit, m, fridge, sign) {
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
    case 'cart': {
      const c = cartSpec(m || {}, fridge);
      const n = (id) => c.sections.filter((x) => x === id).length;
      const out = [['Cart frame, 30 × 30 aluminium, 1400 × 680', 1], ['End, back and divider panels, 18 mm birch ply', 5], ['Worktop, 18 mm birch ply with lip', 1], ['Castor, 125 mm (2 braked)', 4]];
      const runners = n('crates') * 3 + n('store') * 2;
      if (runners) out.push(['Crate runners, birch ply, pair', runners]);
      if (n('store')) out.push(['Pegboard sliding door with cam lock', n('store')]);
      if (n('cubby') + n('drawers') * 3) out.push(['Drawer, birch ply, soft-close runners', n('cubby') + n('drawers') * 3]);
      if (n('chilled')) out.push(['Pull-out shelf for cool box', n('chilled')]);
      if (c.shelves) out.push(['Fold-out side shelf with bracket', 2]);
      if (c.handle) out.push(['Push handle, Ø25 aluminium', 1]);
      if (sign) out.push(['Header sign board on two posts, in highlight colour', 1]);
      return out;
    }
    case 'locker': {
      const c = LOCKER_COLUMNS[lockerCol(m || {}, fridge)];
      const n = (k) => c.doors.filter((d) => d === k).length;
      const out = [['Locker column, powder-coated steel, 660 × 620 × 2150', 1]];
      for (const k of ['S', 'M', 'L']) if (n(k)) out.push([`${DOOR_SIZES[k].name} door with electronic lock`, n(k)]);
      if (n('X')) out.push(['Full-height drop-off hatch with electronic lock', 1], ['Shelf inside, folded steel', 3]);
      if (c.needs === 'fridge') out.push(['Cooling unit with temperature logger', 1], ['Insulated cell liners', c.doors.length]);
      out.push(['Plinth with kick plate and levelling feet', 1]);
      return out;
    }
    case 'lockerhub': return [['Kiosk column, powder-coated steel, 660 × 620 × 2150', 1], ['Touchscreen, 15 inch, outdoor bright', 1], ['Keypad, 12 key', 1], ['App QR code panel', 1], ['Locker controller and 4G router', 1], ['Plinth with kick plate and levelling feet', 1]];
    case 'drawer': return [['Drawer shell, folded steel 660 × 460 × 260', 4], ['Drawer with rolled pull', 4], ['Top tray', 1], ['Plinth', 1]];
    default: return [];
  }
}

// First-build estimate from the layout. Sample figures.
const BUILD_MIN = { high: 45, low: 35, counter: 30, fridge: 20, drawer: 25, gap: 0, cart: 10, locker: 40, lockerhub: 60 };
export function buildTime(s) {
  const mods = s.modules.filter((x) => x.type !== 'gap');
  const tall = mods.some((x) => ['high', 'counter', 'locker', 'lockerhub'].includes(x.type));
  const bays = mods.filter((x) => ['high', 'low', 'counter'].includes(x.type)).length;
  const crew = Math.min(4, (tall || bays > 1 ? 2 : 1) + (bays > 3 ? 1 : 0));
  const work = 15 + mods.reduce((t, x) => t + BUILD_MIN[x.type], 0);
  const mins = Math.ceil(work / (crew === 1 ? 1 : crew * 0.85) / 15) * 15;
  const h = Math.floor(mins / 60), mm = mins % 60;
  const time = h ? `${h} h${mm ? ` ${mm} min` : ''}` : `${mm} min`;
  return { crew, mins, label: `about ${time} with ${crew === 1 ? 'one person' : `${crew} people`}` };
}
