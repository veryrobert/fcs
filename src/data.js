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

export const MODULES = {
  high: { name: 'High bay', cells: 2, h: 1800, line: 'Stock, crate rails, open shelf, angled tray' },
  low: { name: 'Low bay', cells: 2, h: 1200, line: 'Display within seated reach' },
  counter: { name: 'Counter', cells: 2, h: 940, line: 'Flat worktop, crates below' },
  fridge: { name: 'Fridge bay', cells: 1, h: 900, line: 'Plug-in fridge, needs a socket with RCD' },
  drawer: { name: 'Drawer tower', cells: 1, h: 1200, line: 'Steel drawers, one crate each' },
  gap: { name: 'Gap', cells: 1, h: 0, line: 'Space for a bin, a door or a chair' },
  cart: { name: 'Cart', cells: 905 / 660, h: 940, d: 660, line: 'Six crates on castors, lid with padlock' },
  // Tent and food truck modules. Sizes are common stock sizes; treat them as guesses until a partner confirms.
  table: { name: 'Folding table', cells: 1830 / 660, h: 740, line: 'Trestle table, fitted cloth in the highlight colour' },
  vanrack: { name: 'Van racking bay', cells: 2, h: 1500, d: 600, line: 'Shelving bolted to the van wall, crate lips and straps' },
  vanfridge: { name: '12 V fridge', cells: 1, h: 900, line: 'Compressor fridge, runs off the leisure battery' },
};

// How the pantry is used decides which modules it starts from and can use
export const USES = [
  { id: 'away', title: 'Pop-up', line: 'Carts and units on castors, set up for each session.', types: ['cart', 'low', 'counter', 'drawer', 'gap'] },
  { id: 'standing', title: 'Permanent', line: 'Shelving that stays in place, with a fridge if you need one.', types: ['high', 'low', 'counter', 'fridge', 'drawer', 'gap', 'cart'], soon: true },
  { id: 'pickup', title: 'Pick-up', line: 'A pantry with no staff, where people collect food from lockers, like a parcel locker for food.', types: [], soon: true },
];

export const ROLES = [
  { id: 'student', title: 'Student', line: 'In a society, the students\u2019 union or a group of friends.' },
  { id: 'staff', title: 'Staff', line: 'Student services, a chaplaincy, sustainability or catering.' },
];

// The pop-up kit has one material: an aluminium frame with birch ply panels
export const POPUP_KIT = 'alply';

// Pop-up kinds. Tent and food truck come with a shell (the tent or the van fit-out),
// priced as one line, and the room plan becomes the tent or van floor.
// GUESS: shell prices and sizes are sample figures, not supplier quotes.
export const POPUP_KINDS = {
  cart: { types: ['cart', 'low', 'counter', 'drawer', 'gap'] },
  tent: {
    types: ['table', 'cart', 'low', 'drawer', 'gap'],
    shell: { name: 'Pop-up gazebo, 3 × 3 m', line: 'Steel frame, printed canopy in the highlight colour, back wall, four leg weights', price: 780, room: { w: 3000, h: 3000 }, word: 'Tent',
      parts: [['Gazebo frame, 3 × 3 m, steel', 1], ['Canopy, printed in highlight colour', 1], ['Back wall, 3 m', 1], ['Leg weight, 12 kg', 4], ['Wheeled carry bag', 1]] },
  },
  truck: {
    types: ['vanrack', 'counter', 'vanfridge', 'drawer', 'gap'],
    shell: { name: 'Van fit-out, long-wheelbase panel van', line: 'Ply lining, non-slip floor, tie-down rails, serving hatch, leisure battery. Van not included.', price: 7800, room: { w: 3400, h: 1700 }, word: 'Van',
      parts: [['Ply lining, 9 mm, walls and doors', 1], ['Non-slip floor, 12 mm ply with vinyl', 1], ['Tie-down rail, 3 m', 2], ['Serving hatch with gas struts, 1200 × 900', 1], ['Leisure battery, 100 Ah, with charger', 1], ['LED strip light', 2]] },
  },
};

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
const BASE = { high: 420, low: 320, counter: 280, fridge: 690, drawer: 380, gap: 0, cart: 640, vanrack: 360 };
// Bought in, so the kit does not change the price. GUESS: sample figures.
const FIXED = { fridge: 690, table: 150, vanfridge: 850 };

export const PRICE = {
  module: (type, kit) => (type in FIXED ? FIXED[type] : Math.round(BASE[type] * (KIT_FACTOR[kit] ?? 1))),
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
  table: [0, 3],
  vanrack: [3, 3],
  vanfridge: [0, 0],
};
