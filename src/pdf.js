import { jsPDF } from 'jspdf';
import { CELL, DEPTH, MODULES, KITS, HIGHLIGHTS, USES, ROLES, CART, LOCKER, LOCKER_COLUMNS, DOOR_SIZES, lockerCol } from './data.js';
import { summarise, partsFor, euro, euroExact, fmtM, buildTime, planRects, runBox, modW, doorCount } from './model.js';

const W = 297, H = 167;

function head(doc, title, page, s) {
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(34);
  doc.setFontSize(26);
  doc.text(title, 14, 24);
  doc.setFontSize(8);
  doc.setTextColor(110);
  const cols = [
    ['Pantry', s.name || 'Campus pantry'],
    ['Kit', s.use === 'pickup' ? 'Powder-coated steel lockers' : KITS.find((k) => k.id === s.kit).title],
    ['Use', USES.find((u) => u.id === s.use).title],
  ];
  cols.forEach(([k, v], i) => { doc.setTextColor(34); doc.text(k, 140 + i * 42, 16); doc.setTextColor(110); const fit = doc.splitTextToSize(v, 38); doc.text(fit.length > 1 ? `${fit[0].replace(/\s+\S*$/, '')}…` : fit[0], 140 + i * 42, 21); });
  doc.text(page, W - 14, 16, { align: 'right' });
}

function foot(doc) {
  doc.setFontSize(7);
  doc.setTextColor(130);
  doc.text('Prototype quote. Prices are sample estimates. The kit is made and supplied by FoodCloud partners, who confirm the final price.', 14, H - 8);
}

export function buildQuote(s, snapshot) {
  const sum = summarise(s);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [W, H] });
  const hl = HIGHLIGHTS.find((h) => h.id === s.highlight);
  const kit = KITS.find((k) => k.id === s.kit);

  // 1 cover
  head(doc, 'Pantry kit quote', '1/4', s);
  if (snapshot) {
    try { doc.addImage(snapshot, 'PNG', 110, 34, 174, 116, undefined, 'FAST'); } catch (e) { /* no image */ }
  }
  doc.setFontSize(10);
  doc.setTextColor(60);
  const facts = [
    ['Run', `${fmtM(sum.length)} long, ${sum.area.toFixed(1)} square metres of floor`],
    ...(s.role ? [['Asked by', ROLES.find((r) => r.id === s.role).title]] : []),
    s.use === 'pickup'
      ? ['Use', 'Pick-up pantry, a bank of lockers with a screen']
      : s.use === 'away'
      ? ['Use', `Pop-up ${s.popup === 'cart' ? 'cart' : ''}, on castors`.replace('  ', ' ')]
      : ['Room', `${s.room.w / 1000} × ${s.room.h / 1000} m, ${{ wall: 'against a wall', floating: 'standing free', mobile: 'on castors' }[s.placement]}`],
    ['Kit', s.use === 'pickup' ? `Powder-coated steel${s.lockerDoors === 'match' ? ', full powder coat' : ', light grey doors'}` : s.coat ? `${kit.title}, full powder coat` : `${kit.title}, ${s.frame.toLowerCase()} frame`],
    ['Highlight', hl.name],
    s.use === 'pickup'
      ? (() => { const dc = doorCount(s.modules, s.fridge); return ['Lockers', `${dc.total}: ${dc.S} small, ${dc.M} medium, ${dc.L} large`]; })()
      : ['Crates', `Space for ${sum.spaces}, ${sum.supplied || 'none'} supplied`],
    ['Estimate', `${euro(sum.low)}–${euro(sum.high).slice(1)}`],
    ['First build', `${buildTime(s).label}, estimate`],
  ];
  facts.forEach(([k, v], i) => {
    doc.setTextColor(140); doc.setFontSize(8); doc.text(k, 14, 40 + i * 12);
    doc.setTextColor(34); doc.setFontSize(11); doc.text(v, 14, 45.5 + i * 12);
  });
  doc.setFillColor(hl.hex);
  doc.rect(14, 140, 18, 3, 'F');
  foot(doc);

  // 2 drawings
  doc.addPage([W, H], 'landscape');
  head(doc, 'Drawings', '2/4', s);
  const totalMm = sum.mm.length;
  const sc = Math.min(150 / totalMm, 95 / 1900);
  const ox = 20, fy = 135;
  doc.setDrawColor(40); doc.setLineWidth(0.3);
  let x = ox;
  for (const m of s.modules) {
    const w = modW(m.type) * sc;
    const h = (MODULES[m.type].h + (((s.castors || s.placement === 'mobile') && m.type !== 'gap') || m.type === 'cart' ? 125 : 0)) * sc;
    if (m.type !== 'gap') {
      doc.rect(x, fy - h, w, h);
      if (m.type === 'locker' || m.type === 'lockerhub') {
        // doors between the plinth and the head, or the kiosk's screen
        const top = fy - (LOCKER.H - LOCKER.head) * sc, avail = (LOCKER.H - LOCKER.head - LOCKER.plinth) * sc, g = LOCKER.gap * sc;
        if (m.type === 'lockerhub') { doc.setDrawColor(hl.hex); doc.rect(x + w / 2 - 0.18 * 1000 * sc, fy - 1.565 * 1000 * sc, 0.36 * 1000 * sc, 0.45 * 1000 * sc); doc.setDrawColor(40); }
        else {
          const doors = LOCKER_COLUMNS[lockerCol(m, s.fridge)].doors, uh = (avail - g * (doors.length - 1)) / doors.reduce((t2, d) => t2 + DOOR_SIZES[d].u, 0);
          let y = top;
          for (const d of doors) { const dh = DOOR_SIZES[d].u * uh; doc.rect(x + 0.8, y, w - 1.6, dh); y += dh + g; }
        }
      }
      if (['high', 'low'].includes(m.type)) {
        doc.setDrawColor(hl.hex); doc.rect(x + 1, fy - h + 3, w - 2, 2); doc.setDrawColor(40);
      }
      doc.setFontSize(6.5); doc.setTextColor(110);
      doc.text(MODULES[m.type].name, x + w / 2, fy + 5, { align: 'center' });
    } else {
      doc.setLineDashPattern([1, 1], 0); doc.rect(x, fy - 2, w, 2); doc.setLineDashPattern([], 0);
    }
    x += w;
  }
  doc.setDrawColor(150); doc.line(ox - 4, fy, x + 4, fy);
  doc.setFontSize(9); doc.setTextColor(34);
  doc.text(fmtM(sum.length), (ox + x) / 2, fy + 13, { align: 'center' });
  doc.setFontSize(6.5); doc.setTextColor(130);
  doc.text(`${sum.mm.length} mm`, (ox + x) / 2, fy + 17, { align: 'center' });
  doc.setFontSize(8); doc.setTextColor(110); doc.text('Front', ox, 40);
  if (s.use === 'away') {
    // pop-up: the footprint only, no room
    const px = 178, py = 50;
    const fp = s.modules.filter((m) => m.type !== 'gap').map((m) => ({ w: modW(m.type), d: m.type === 'cart' ? CART.D : DEPTH }));
    const tw = fp.reduce((t, f) => t + f.w, 0), td = Math.max(...fp.map((f) => f.d), 1);
    const ps = sc; // same scale as the front drawing
    doc.setFontSize(8); doc.setTextColor(110); doc.text('Plan', px, 40);
    doc.setDrawColor(11, 79, 174); doc.setFillColor(221, 232, 247); doc.setLineWidth(0.3);
    let fx = px;
    for (const f of fp) { doc.rect(fx, py, f.w * ps, f.d * ps, 'FD'); fx += f.w * ps; }
    doc.setFontSize(9); doc.setTextColor(34);
    doc.text(`${tw} × ${td} mm footprint`, px, py + td * ps + 8);
    doc.setFontSize(6.5); doc.setTextColor(130);
    doc.text('On castors. Check the narrowest door or lift between storage and where you set up.', px, py + td * ps + 12);
  } else {
    // room plan: the room, the pantry where it sits, and anything drawn in the room
    const rx = 178, ry = 46, rs = Math.min(104 / s.room.w, 86 / s.room.h);
    doc.setFontSize(8); doc.setTextColor(110); doc.text('Room plan', rx, 40);
    doc.setDrawColor(200); doc.setLineWidth(0.1);
    for (let gx = 1000; gx < s.room.w; gx += 1000) doc.line(rx + gx * rs, ry, rx + gx * rs, ry + s.room.h * rs);
    for (let gy = 1000; gy < s.room.h; gy += 1000) doc.line(rx, ry + gy * rs, rx + s.room.w * rs, ry + gy * rs);
    doc.setDrawColor(40); doc.setLineWidth(0.5); doc.rect(rx, ry, s.room.w * rs, s.room.h * rs);
    doc.setLineWidth(0.25);
    for (const q of s.shapes || []) {
      doc.setDrawColor(242, 108, 167); doc.setLineDashPattern([1, 0.8], 0);
      if (q.kind === 'circle') doc.ellipse(rx + (q.x + q.w / 2) * rs, ry + (q.y + q.h / 2) * rs, q.w / 2 * rs, q.h / 2 * rs);
      else doc.rect(rx + q.x * rs, ry + q.y * rs, q.w * rs, q.h * rs);
      doc.setLineDashPattern([], 0);
    }
    doc.setDrawColor(11, 79, 174); doc.setFillColor(221, 232, 247);
    for (const r of planRects(s)) {
      if (r.m.type === 'gap') { doc.setLineDashPattern([0.8, 0.8], 0); doc.rect(rx + r.x * rs, ry + r.y * rs, r.w * rs, r.h * rs); doc.setLineDashPattern([], 0); }
      else doc.rect(rx + r.x * rs, ry + r.y * rs, r.w * rs, r.h * rs, 'FD');
    }
    const b = runBox(s);
    doc.setFontSize(9); doc.setTextColor(34);
    doc.text(`${s.room.w / 1000} × ${s.room.h / 1000} m room`, rx, ry + s.room.h * rs + 8);
    doc.setFontSize(6.5); doc.setTextColor(130);
    doc.text(`Pantry ${b.len} × ${b.d} mm. Grid lines every metre.`, rx, ry + s.room.h * rs + 12);
  }
  foot(doc);

  // 3 parts
  doc.addPage([W, H], 'landscape');
  head(doc, 'Parts list', '3/4', s);
  let y = 40;
  const runs = 1;
  const types = [...new Set(s.modules.map((m) => m.type))].filter((t) => t !== 'gap');
  doc.setFontSize(7.5);
  let col = 0;
  for (const t of types) {
    const n = s.modules.filter((m) => m.type === t).length * runs;
    const parts = partsFor(t, s.kit, s.modules.find((m) => m.type === t), s.fridge, s.signs);
    const blockH = 8 + parts.length * 5;
    if (y + blockH > H - 16) { col += 1; y = 40; }
    const cx = 14 + col * 92;
    doc.setTextColor(34); doc.setFontSize(9); doc.text(`${MODULES[t].name} × ${n}`, cx, y);
    doc.setFontSize(7.5); doc.setTextColor(90);
    parts.forEach(([name, q], i) => { doc.text(name, cx, y + 6 + i * 5); doc.text(String(q * n), cx + 84, y + 6 + i * 5, { align: 'right' }); });
    y += blockH + 6;
  }
  const extras = sum.lines.filter((l) => l.group !== 'Modules');
  if (extras.length) {
    if (y + 8 + extras.length * 5 > H - 16) { col += 1; y = 40; }
    const cx = 14 + col * 92;
    doc.setTextColor(34); doc.setFontSize(9); doc.text('Options and accessories', cx, y);
    doc.setFontSize(7.5); doc.setTextColor(90);
    extras.forEach((l, i) => { doc.text(l.name.length > 52 ? `${l.name.slice(0, 50)}…` : l.name, cx, y + 6 + i * 5); doc.text(String(l.qty), cx + 84, y + 6 + i * 5, { align: 'right' }); });
  }
  foot(doc);

  // 4 cost
  doc.addPage([W, H], 'landscape');
  head(doc, 'Cost estimate', '4/4', s);
  y = 40;
  doc.setFontSize(8);
  for (const l of sum.lines) {
    doc.setTextColor(60); doc.text(l.name.length > 70 ? `${l.name.slice(0, 68)}…` : l.name, 14, y);
    doc.text(`${l.qty} × ${euroExact(l.unit)}`, 145, y, { align: 'right' });
    doc.text(euroExact(l.total), 175, y, { align: 'right' });
    y += 5.2;
    if (y > H - 40) break;
  }
  doc.setDrawColor(200); doc.line(14, y, 175, y); y += 6;
  doc.setTextColor(34);
  doc.text('Parts', 14, y); doc.text(euroExact(sum.parts), 175, y, { align: 'right' }); y += 5.2;
  doc.text('Assembly and delivery, 15%', 14, y); doc.text(euroExact(sum.assembly), 175, y, { align: 'right' }); y += 5.2;
  doc.text('Total', 14, y); doc.text(euroExact(sum.total), 175, y, { align: 'right' }); y += 7;
  doc.setFontSize(12);
  doc.text('Estimate', 14, y); doc.text(`${euro(sum.low)}–${euro(sum.high).slice(1)}`, 175, y, { align: 'right' });
  doc.setFontSize(8); doc.setTextColor(90);
  const notes = [
    'Next steps',
    'Speak to a partner: the timber partner supplies OSB and plywood parts,',
    'the aluminium partner supplies the aluminium frames.',
    'Talk to FoodCloud about set-up, funding and stock.',
    '',
    'Not included: electrical work, stock, signage text.',
  ];
  notes.forEach((t, i) => { if (i === 0) { doc.setTextColor(34); doc.setFontSize(9); } else { doc.setTextColor(90); doc.setFontSize(8); } doc.text(t, 200, 44 + i * 6); });
  foot(doc);
  return doc;
}
