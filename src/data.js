// Catalogue for the prototype. All prices are sample figures in euro.

export const CELL = 660; // mm, half a bay
export const MAX_CELLS = 12;
export const DEPTH = 700;

export const LEVELS = [
  { id: 1, title: 'Pop-up', line: 'Set up and packed away each session. One low bay.', crew: 1 },
  { id: 2, title: 'Small', line: 'A high bay and a low bay.', crew: 2 },
  { id: 3, title: 'Medium', line: 'Three high bays.', crew: 3 },
  { id: 4, title: 'Large', line: 'Three high bays, a counter and drawers.', crew: 4 },
];

export const PRESETS = {
  1: ['low'],
  2: ['high', 'low'],
  3: ['high', 'high', 'high'],
  4: ['high', 'high', 'high', 'counter', 'drawer'],
};

export const PLACEMENTS = [
  { id: 'wall', name: 'Against a wall', line: 'One face, back panels on.' },
  { id: 'floating', name: 'Floating', line: 'Stands on its own, away from a wall.' },
  { id: 'mobile', name: 'Moving around', line: 'On castors, rolls between rooms.' },
];

// The pop-up cart: an aluminium frame with birch ply, split into three sections a crate wide.
// Crates (600 × 400) slide in front to back on ply runners, like drawers.
export const CART = { W: 1400, D: 680, top: 890 }; // mm; top is the worktop height on castors
export const CART_SECTIONS = {
  crates: { name: 'Crate drawers', line: 'Two shallow display crates over a deep stock crate, on runners', crates: [1, 2] },
  store: { name: 'Lockable store', line: 'Two deep stock crates behind a locking pegboard door', crates: [2, 0] },
  cubby: { name: 'Cubby and drawer', line: 'Open cubby for bags and leaflets, deep drawer below', crates: [0, 0] },
  chilled: { name: 'Chilled', line: 'Cool box on a pull-out shelf, for 0 to 5 °C stock', crates: [0, 0], needs: 'fridge' },
  drawers: { name: 'Drawers', line: 'Three drawers for labels, the log book and spares', crates: [0, 0] },
};
export const cartDefault = (fridge) => (fridge ? ['crates', 'store', 'chilled'] : ['cubby', 'crates', 'store']);
// A cart module's sections and add-ons, with defaults for carts made before these existed
export function cartSpec(m, fridge) {
  let sections = m.sections || cartDefault(fridge);
  if (!fridge) sections = sections.map((x) => (x === 'chilled' ? 'store' : x));
  return { sections, shelves: m.shelves ?? true, handle: m.handle ?? true };
}

// The pick-up pantry: a bank of locker columns in one shell, under a canopy with the FoodCloud fascia
// (after the pantry.test model). Each column has 8 door units: small doors are 1 unit (a bag),
// medium 2 (a few bags), large 4 (a crate), and the drop-off hatch is the full height.
export const LOCKER = { D: 620, plinth: 200, head: 50, H: 2150, units: 8, gap: 18, canopy: 470 }; // mm
export const DOOR_SIZES = { S: { name: 'Small', u: 1, line: 'One bag' }, M: { name: 'Medium', u: 2, line: 'Two or three bags' }, L: { name: 'Large', u: 4, line: 'A full crate' }, X: { name: 'Drop-off hatch', u: 8, line: 'Shelves for donations' } };
export const LOCKER_COLUMNS = {
  small: { name: 'Small doors', line: 'Eight small doors, one bag each', doors: ['S', 'S', 'S', 'S', 'S', 'S', 'S', 'S'], price: 1150 },
  medium: { name: 'Medium doors', line: 'Four medium doors', doors: ['M', 'M', 'M', 'M'], price: 1050 },
  large: { name: 'Large doors', line: 'Two large doors, a crate each', doors: ['L', 'L'], price: 950 },
  mixed: { name: 'Mixed sizes', line: 'Two small, a medium and a large', doors: ['S', 'S', 'M', 'L'], price: 1050 },
  chilled: { name: 'Chilled', line: 'Four medium doors kept at 0 to 5 °C', doors: ['M', 'M', 'M', 'M'], price: 2650, needs: 'fridge' },
  dropoff: { name: 'Donation drop-off', line: 'One tall hatch with shelves, for shops and students to drop food', doors: ['X'], price: 900 },
};
// The kiosk column has no doors: a screen, keypad and app code
export const HUB_DOORS = [];
export const lockerCol = (m, fridge) => { const c = m.column || 'mixed'; return !fridge && c === 'chilled' ? 'medium' : LOCKER_COLUMNS[c] ? c : 'mixed'; };
// Collection doors (S, M, L) in one locker module; the drop-off hatch isn't one
export function lockerDoors(m, fridge) {
  const doors = m.type === 'locker' ? LOCKER_COLUMNS[lockerCol(m, fridge)].doors : [];
  return doors.filter((d) => d !== 'X');
}

export const MODULES = {
  high: { name: 'High bay', cells: 2, h: 1800, line: 'Stock, crate rails, open shelf, angled tray' },
  low: { name: 'Low bay', cells: 2, h: 1200, line: 'Display within seated reach' },
  counter: { name: 'Counter', cells: 2, h: 940, line: 'Flat worktop, crates below' },
  fridge: { name: 'Fridge bay', cells: 1, h: 900, line: 'Plug-in fridge, needs a socket with RCD' },
  drawer: { name: 'Drawer tower', cells: 1, h: 1200, line: 'Steel drawers, one crate each' },
  gap: { name: 'Gap', cells: 1, h: 0, line: 'Space for a bin, a door or a chair' },
  cart: { name: 'Cart', cells: CART.W / 660, h: 765, d: CART.D, line: 'Crate drawers, a lockable store and a flat worktop, on castors' },
  locker: { name: 'Locker column', cells: 1, h: 2150, d: LOCKER.D, line: 'Steel locker doors with electronic locks' },
  lockerhub: { name: 'Kiosk', cells: 1, h: 2150, d: LOCKER.D, line: 'Screen, keypad and app code to open a locker' },
};

// How the pantry is used decides which modules it starts from and can use
export const USES = [
  { id: 'away', title: 'Pop-up', line: 'Carts on castors, set up each session.', types: ['cart', 'low', 'counter', 'drawer'] },
  { id: 'standing', title: 'Permanent', line: 'Shelving that stays in place.', types: ['high', 'low', 'counter', 'fridge', 'drawer', 'gap', 'cart'] },
  { id: 'pickup', title: 'Pick-up', line: 'No staff. Food is collected from lockers.', types: ['locker', 'lockerhub'] },
];

export const ROLES = [
  { id: 'student', title: 'Student', line: 'A student starting a campus pantry.' },
  { id: 'staff', title: 'Staff', line: 'University staff setting up a pantry.' },
];

// The pop-up kit has one material: an aluminium frame with birch ply panels
export const POPUP_KIT = 'alply';

export const ROOM_DEFAULT = { w: 6000, h: 4000 };

export const KITS = [
  { id: 'alply', name: 'Aluminium and birch', title: 'Aluminium frame, birch ply', line: 'Square aluminium frame with birch plywood panels', frames: ['Natural', 'White', 'Charcoal'] },
  { id: 'hoop', name: 'Hoop', title: 'Bent aluminium', line: 'Curved tube frame with soft corners', frames: ['Natural', 'White', 'Charcoal'] },
  { id: 'grid', name: 'Grid', title: 'Aluminium frame', line: 'Square 40 × 40 profile, strongest', frames: ['Natural', 'White', 'Charcoal'] },
  { id: 'osb', name: 'OSB', title: 'OSB board', line: 'Slot-together strand board, cheapest', frames: ['Natural', 'White-washed'] },
  { id: 'ply', name: 'Plywood', title: 'Birch plywood', line: 'Slot-together, finer finish', frames: ['Natural', 'White-washed'] },
];

export const FRAME_HEX = {
  Natural: { alply: '#c9ccd0', hoop: '#c9ccd0', grid: '#c9ccd0', osb: '#d8b98a', ply: '#e9d6b4' },
  White: { alply: '#f2f2ef', hoop: '#f2f2ef', grid: '#f2f2ef' },
  Charcoal: { alply: '#3a3d42', hoop: '#3a3d42', grid: '#3a3d42' },
  'White-washed': { osb: '#ece4d6', ply: '#f1ebe0' },
};

// Sample highlight values standing in for the FoodCloud range.
export const HIGHLIGHTS = [
  { id: 'blue', name: 'Blue', hex: '#0b4fae' },
  { id: 'yellow', name: 'Yellow', hex: '#f6c343' },
  { id: 'pink', name: 'Pink', hex: '#f26ca7' },
  { id: 'green', name: 'Green', hex: '#3fae6a' },
];

export const ACCESSORIES = [
  { id: 'crateGrey', name: 'Grey stock crates with lids', unit: 'pack of 3', price: 54 },
  { id: 'crateDisplay', name: 'Display crates in highlight colour', unit: 'pack of 3', price: 48 },
  { id: 'labels', name: 'Crate labels and clips', unit: 'set of 24', price: 25 },
  { id: 'totes', name: 'Plain tote bags', unit: 'pack of 50', price: 60 },
  { id: 'aboard', name: 'A-board sign', unit: 'each', price: 85 },
  { id: 'logger', name: 'Spare fridge temperature logger', unit: 'each', price: 30, needs: 'fridge' },
  { id: 'coolbox', name: 'Cool box for chilled stock', unit: 'each', price: 120 },
];

const KIT_FACTOR = { alply: 1.1, hoop: 1, grid: 1.2, osb: 0.6, ply: 0.8 };
const BASE = { high: 420, low: 320, counter: 280, fridge: 690, drawer: 380, gap: 0, cart: 640, lockerhub: 3400 };
// Cart add-ons, per cart
export const CART_ADDONS = { shelves: 70, handle: 35 };

export const PRICE = {
  module: (type, kit) => (type === 'fridge' || type === 'lockerhub' ? BASE[type] : Math.round(BASE[type] * (KIT_FACTOR[kit] ?? 1))),
  lockerLights: 30,
  canopy: 240,
  castors: 60,
  lights: 45,
  sign: 40,
  assembly: 0.15,
  spread: 0.12,
};

// Crates held by each module (stock, display)
export const CRATES = {
  high: [6, 3],
  low: [3, 3],
  counter: [6, 0],
  drawer: [4, 0],
  fridge: [0, 0],
  gap: [0, 0],
  cart: [6, 0],
  locker: [0, 0],
  lockerhub: [0, 0],
};

// Crates (stock, display) held by one module, following the cart's sections
export function cratesOf(m, fridge) {
  if (m.type !== 'cart') return CRATES[m.type];
  return cartSpec(m, fridge).sections.reduce(([a, b], x) => [a + CART_SECTIONS[x].crates[0], b + CART_SECTIONS[x].crates[1]], [0, 0]);
}
