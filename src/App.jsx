import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Tent, Boxes, Store, BrickWall, Columns2, Move, Snowflake, PackageOpen,
  Spline, Grid3x3, Layers, Trees, CircleDot, Lightbulb, Signpost, Box, ShoppingBag, Presentation,
  Thermometer, ShoppingCart, Rows3, Rows2, RectangleHorizontal, Refrigerator, Archive, Square, PanelLeft,
  LayoutGrid, Trash2, ArrowLeft, ArrowRight, Maximize2, X, SlidersHorizontal, Download, Handshake,
  MessageCircle, ArrowUpRight, Link2, Mail, Pencil, Check, PenLine, DraftingCompass, RotateCw, Shapes, Map as MapIcon, Warehouse, Truck, Euro, Palette, FileText, ChevronUp, ChevronDown, CornerDownLeft, Cloud, RotateCcw, Ruler, Tag, Minus, Plus, Package, Rows4, Tablet, DoorOpen,
} from 'lucide-react';
import Scene, { ModuleViewer } from './Scene.jsx';
import RoomPlan from './RoomPlan.jsx';
import { TENT, SHOP, TROLLEY, FOODTRUCK, FRIDGE, CUPBOARD, I_BENT, I_FRAME, I_OSB, I_PLY, I_CRATELID, I_CRATEOPEN, I_LABEL, I_TOTE, I_ABOARD, I_COOLBOX, I_LOGGER, CHECKLIST, CONVERSATION, LOCKER } from './icons.js';
const Svg = ({ src, className }) => <span className={'svgi' + (className ? ' ' + className : '')} dangerouslySetInnerHTML={{ __html: src }} />;
const KIT_ILLO = { alply: I_FRAME, hoop: I_BENT, grid: I_FRAME, osb: I_OSB, ply: I_PLY };
const ACC_ILLO = { crateGrey: I_CRATELID, crateDisplay: I_CRATEOPEN, labels: I_LABEL, totes: I_TOTE, aboard: I_ABOARD, coolbox: I_COOLBOX, logger: I_LOGGER };
const USE_ILLO = { away: TENT, standing: SHOP, pickup: LOCKER };
const ROLE_ILLO = { student: CONVERSATION, staff: CHECKLIST };
// Link back to the readiness assessment this builder follows on from
const ASSESSMENT_URL = 'https://www.alisonboland.com/foodcloud-readiness-assessmentv2.html';
import { LEVELS, PLACEMENTS, KITS, HIGHLIGHTS, MODULES, ACCESSORIES, MAX_CELLS, CELL, PRICE, PRESETS, USES, ROOM_DEFAULT, ROLES, POPUP_KIT, CART, CART_SECTIONS, CART_ADDONS, cartSpec, LOCKER_COLUMNS, DOOR_SIZES, lockerCol } from './data.js';
import { fillLayout, presetCells, cellsUsed, summarise, newId, syncIds, fmtM, euro, euroExact, partsFor, buildTime, layoutFor, fit, keepRun, shiftForAdd, placementOf, modW, runLen, snap, BANKS, lockerBank, doorCount } from './model.js';
const fmtW = (m) => (m < 1 ? `${m.toFixed(2)} m` : fmtM(m));
import { buildQuote } from './pdf.js';
import { MARK_D, WORD_D } from './logo.js';

function Mark({ className, size = 26 }) {
  return <svg className={className} width={size} height={size * 58 / 64} viewBox="0 0 64 58" aria-hidden="true"><path d={MARK_D} fill="currentColor" /></svg>;
}

const LEVEL_ICON = { 1: Tent, 2: Box, 3: Boxes, 4: Store };
const PLACE_ICON = { wall: BrickWall, floating: Columns2, mobile: Move };
const KIT_ICON = { hoop: Spline, grid: Grid3x3, osb: Layers, ply: Trees };
const MOD_ICON = { high: Rows3, low: Rows2, counter: RectangleHorizontal, fridge: Refrigerator, drawer: Archive, gap: Square, cart: ShoppingCart, locker: Rows4, lockerhub: Tablet };
const USE_ICON = { away: Tent, standing: Warehouse, pickup: Package };
const POPUPS = [
  { id: 'cart', title: 'Cart', line: 'Crate drawers, a lockable store and a worktop, on castors.', icon: ShoppingCart, illo: TROLLEY },
  { id: 'tent', title: 'Tent', line: 'A stall for outdoor sessions and events.', icon: Tent, talk: true, illo: TENT },
  { id: 'truck', title: 'Food truck', line: 'A van fitted out to visit campuses.', icon: Truck, talk: true, illo: FOODTRUCK },
];
// Tent and food truck are rentals for event teams: they open a talk-to-FoodCloud page, not the builder
const TALK = {
  tent: { title: 'Pop-up tent', illo: TENT, text: 'A gazebo stall with tables and crates, for outdoor sessions, freshers\u2019 fairs and events.' },
  truck: { title: 'Food truck', illo: FOODTRUCK, text: 'A van fitted out with shelving and a fridge, that visits campuses on a schedule.' },
};
// Options that aren't built yet open a short coming-soon page
const SOON = {
  standing: { title: 'Permanent pantry', illo: SHOP, text: 'Shelving that stays in place, with a fridge if you need one.' },
  pickup: { title: 'Pick-up pantry', illo: LOCKER, text: 'A pantry with no staff on hand. People collect food from lockers, like a parcel locker for food.' },
  tent: { title: 'Pop-up tent', illo: TENT, text: 'A stall for outdoor sessions and events.' },
  truck: { title: 'Food truck', illo: FOODTRUCK, text: 'A van fitted out to visit campuses.' },
};

const ACC_ICON = { crateGrey: Box, crateDisplay: PackageOpen, labels: Tag, totes: ShoppingBag, aboard: Presentation, logger: Thermometer, coolbox: Snowflake, trolley: ShoppingCart };
const KEYS = 'ABCDE';

const START = {
  stage: 'welcome', q: 0, role: null, use: null, popup: null, room: null, fridge: null, soon: null,
  kit: null, frame: 'Natural', highlight: 'blue', castors: false, lights: false, signs: true,
  accessories: {}, modules: [], name: '', run: { x: 0, y: 0, rot: 0 }, shapes: [],
  section: 'colour', visited: [], enquiry: null,
};
const Q_COUNT = 4;

// Keep the user's place across a refresh
const SAVE_KEY = 'fcs-builder-v1';
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && typeof saved === 'object') {
      const st = { ...START, ...saved };
      syncIds(st.modules);
      // Older saves kept the quote as its own stage
      if (st.stage === 'quote') { st.stage = 'build'; st.section = 'quote'; }
      if (st.stage === 'build' && !st.modules.length) { st.stage = 'q'; st.q = 0; }
      return st;
    }
  } catch {}
  return START;
}

// The workspace sections, in order. Room only shows for a permanent pantry.
const SECTIONS = [
  { id: 'room', title: 'Room', hint: 'Set the room size, then drag the pantry where it goes.' },
  { id: 'colour', title: 'Colour', hint: 'Frame and highlight colour.' },
  { id: 'layout', title: 'Layout', hint: 'What goes where, left to right.' },
  { id: 'fit', title: 'Fittings', hint: 'Castors, lights and signs.' },
  { id: 'extras', title: 'Extras', hint: 'Crates, bags and signs. All optional.' },
  { id: 'quote', title: 'Quote', hint: 'Your estimate, funding and next steps.' },
];
const sectionsFor = (s) => SECTIONS.filter((x) => x.id !== 'room' || s.use === 'standing');

// Each place in the tool has an address, so the browser Back button works
function routeOf(s) {
  if (s.stage === 'q') return `#/q/${s.q + 1}`;
  if (s.stage === 'talk') return `#/talk/${s.popup || 'tent'}`;
  if (s.stage === 'soon') return `#/soon/${s.soon || 'pickup'}`;
  if (s.stage === 'build') return `#/${s.section || 'colour'}`;
  return '#/';
}
function parseRoute(hash, s) {
  const parts = (hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
  if (!parts.length) return { stage: 'welcome' };
  if (parts[0] === 'q') return { stage: 'q', q: Math.max(0, Math.min(Q_COUNT - 1, (parseInt(parts[1], 10) || 1) - 1)) };
  if (parts[0] === 'talk') return { stage: 'talk', popup: parts[1] === 'truck' ? 'truck' : 'tent' };
  if (parts[0] === 'soon') return { stage: 'soon', soon: parts[1] || 'pickup' };
  if (SECTIONS.some((x) => x.id === parts[0])) return s.modules.length ? { stage: 'build', section: parts[0] } : { stage: 'q', q: 0 };
  return null;
}

// A build travels in a link: the settings, deflated and base64url-encoded
const SHARE_KEYS = ['role', 'use', 'popup', 'fridge', 'kit', 'frame', 'highlight', 'castors', 'lights', 'signs', 'accessories', 'modules', 'name', 'room', 'run', 'shapes', 'enquiry', 'bank', 'lockerDoors', 'coat', 'lockersOpen'];
async function encodeBuild(s) {
  const cfg = {};
  SHARE_KEYS.forEach((k) => { if (s[k] !== undefined && s[k] !== null) cfg[k] = s[k]; });
  const bytes = new TextEncoder().encode(JSON.stringify(cfg));
  let out = bytes;
  if (window.CompressionStream) out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let bin = ''; out.forEach((b) => { bin += String.fromCharCode(b); });
  return (window.CompressionStream ? 'z' : 'j') + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function decodeBuild(code) {
  const b64 = code.slice(1).replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  let raw = bytes;
  if (code[0] === 'z') raw = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const cfg = JSON.parse(new TextDecoder().decode(raw));
  const out = {};
  SHARE_KEYS.forEach((k) => { if (k in cfg) out[k] = cfg[k]; });
  return out;
}
async function shareUrl(s) {
  const code = await encodeBuild(s);
  return `${location.origin}${location.pathname}?b=${code}#/quote`;
}

// Everything the tool works out from the plan rather than asks
function derive(s) {
  if (!s.room) return { ...s, placement: s.use === 'away' ? 'mobile' : 'wall' };
  const placement = placementOf(s);
  return { ...s, placement };
}
// Room left for adding, and which module types this use allows
function space(s) {
  const f = fit(s);
  const allowed = (USES.find((u) => u.id === s.use) || USES[1]).types;
  const cellsLeft = MAX_CELLS - cellsUsed(s.modules);
  const fits = (t, extra = 0) => modW(t) <= f.spare + extra && MODULES[t].cells <= cellsLeft + (extra ? MODULES[t].cells : 0) + 1e-6;
  return { f, allowed, fits, canAdd: allowed.some((t) => fits(t)) };
}

function useWide() {
  const [wide, setWide] = useState(() => window.innerWidth >= 900);
  useEffect(() => { const f = () => setWide(window.innerWidth >= 900); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return wide;
}

function Logo({ light }) {
  return (
    <span className={`logo ${light ? 'light' : ''}`} role="img" aria-label="FoodCloud">
      <svg className="lm" viewBox="0 0 64 58" aria-hidden="true"><path d={MARK_D} fill="currentColor" /></svg>
      <svg className="wm" viewBox="73 27.5 139 21.5" aria-hidden="true"><path d={WORD_D} fill="currentColor" /></svg>
    </span>
  );
}

/* ---------------- Welcome and questions ---------------- */

/* Phone sheets: drag the header to make the sheet taller, or down to close */
function useSheetDrag(onClose) {
  const ref = useRef(null);
  const d = useRef(null);
  const onPointerDown = (e) => {
    if (e.target.closest('button') || !ref.current) return;
    const el = ref.current;
    const h = el.getBoundingClientRect().height;
    if (!el.dataset.base) el.dataset.base = h;
    d.current = { y: e.clientY, h, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!d.current) return;
    const el = ref.current;
    const dy = d.current.y - e.clientY;
    if (Math.abs(dy) > 4) d.current.moved = true;
    const max = window.innerHeight - 96;
    el.style.maxHeight = 'none';
    el.style.transition = 'none';
    el.style.height = `${Math.max(90, Math.min(max, d.current.h + dy))}px`;
  };
  const onPointerUp = () => {
    if (!d.current) return;
    const el = ref.current;
    const base = +el.dataset.base;
    const max = window.innerHeight - 96;
    const h = el.getBoundingClientRect().height;
    const moved = d.current.moved;
    d.current = null;
    el.style.transition = 'height .25s cubic-bezier(.22,1,.36,1)';
    if (!moved) { el.style.height = `${h < max - 4 ? max : base}px`; return; }
    if (h < base * 0.6 && onClose) { onClose(); return; }
    el.style.height = `${h > (base + max) / 2 ? max : base}px`;
  };
  return { ref, handle: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } };
}

function Welcome({ start, resume, resumeName }) {
  useEffect(() => { const k = (e) => e.key === 'Enter' && (resume || start)(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [start]);
  return (
    <div className="welcome">
      <Mark className="welcome-mark" size={720} />
      <div className="welcome-top">
        <Logo light />
        <a className="welcome-link" href={ASSESSMENT_URL} target="_blank" rel="noopener noreferrer">Readiness check <ArrowUpRight size={16} /></a>
      </div>
      <motion.div className="welcome-in" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <p className="eyebrow">Pantry kit builder</p>
        <h1>Build a pantry for your campus.</h1>
        <p className="lead">Four questions, then a 3D builder. You leave with a spec sheet and a cost estimate to take to whoever funds it.</p>
        {resume ? (
          <div className="resume">
            <button className="resume-card" onClick={resume}>
              <span className="resume-t"><span className="small">Saved on this device</span><strong>Continue {resumeName || 'your pantry'}</strong></span>
              <ArrowRight size={20} />
            </button>
            <button className="link light" onClick={start}>Or start a new pantry</button>
          </div>
        ) : (
          <>
            <div className="row-start">
              <button className="btn white wide" onClick={start}>Start</button>
            </div>
            <p className="small fade">Takes about two minutes</p>
          </>
        )}
      </motion.div>
    </div>
  );
}

function Choice({ k, icon: Icon, illo, title, sub, line, on, pick, soon, tag }) {
  return (
    <button className={`choice ${on ? 'on' : ''} ${soon ? 'soon' : ''} ${illo ? 'illo' : ''}`} onClick={pick}>
      {illo ? <span className="ci-illo"><Svg src={illo} /></span> : Icon && <span className="ci"><Icon size={22} strokeWidth={1.8} /></span>}
      <span className="choice-text"><span className="choice-t">{title}{soon ? <span className="choice-s">Coming soon</span> : sub && <span className={`choice-s${tag ? ' tag' : ''}`}>{sub}</span>}</span>{line && <span className="choice-l">{line}</span>}</span>
      <Check size={18} className="tick" style={{ opacity: on ? 1 : 0 }} />
    </button>
  );
}

function fitsLine(mods) {
  const n = {};
  mods.forEach((m) => { n[m.type] = (n[m.type] || 0) + 1; });
  const parts = Object.entries(n).map(([t, c]) => `${c === 1 ? 'a' : c} ${MODULES[t].name.toLowerCase()}${c > 1 ? 's' : ''}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] || 'nothing yet';
}

function RoomInputs({ s, set, onDone }) {
  const r = s.room || ROOM_DEFAULT;
  const [w, setW] = useState(String(r.w / 1000));
  const [h, setH] = useState(String(r.h / 1000));
  const metres = (v) => Math.min(30, Math.max(1, parseFloat(String(v).replace(',', '.')) || 0));
  const ok = parseFloat(String(w).replace(',', '.')) >= 1 && parseFloat(String(h).replace(',', '.')) >= 1;
  const submit = (e) => { e.preventDefault(); if (!ok) return; set({ room: { w: snap(metres(w) * 1000), h: snap(metres(h) * 1000) } }); onDone(); };
  return (
    <form className="room-form" onSubmit={submit}>
      <div className="sizes">
        <label>Width (m)<input type="number" min="1" max="30" step="0.1" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></label>
        <span>×</span>
        <label>Length (m)<input type="number" min="1" max="30" step="0.1" inputMode="decimal" value={h} onChange={(e) => setH(e.target.value)} /></label>
      </div>
      <p className="small muted">The pantry starts against the width wall. You can move and turn it on the plan.</p>
      <div className="ok-row"><button className="btn" type="submit" disabled={!ok}>OK <Check size={18} /></button></div>
    </form>
  );
}

function Questions({ s, set, finish, home }) {
  const [dir, setDir] = useState(1);
  const [blink, setBlink] = useState(null);
  const go = useCallback((n) => { setDir(n > s.q ? 1 : -1); if (n >= Q_COUNT) finish(); else if (n >= 0) set({ q: n }); }, [s.q, set, finish]);
  const pick = (patch, n) => { set(patch); setBlink(JSON.stringify(patch)); setTimeout(() => { setBlink(null); go(n); }, 380); };
  const soonPage = (id) => { setBlink(id); setTimeout(() => { setBlink(null); set({ stage: 'soon', soon: id }); }, 380); };
  // A permanent pantry skips the pop-up question
  const pickUse = (u) => (u.soon ? (set({ use: u.id }), soonPage(u.id)) : u.id === 'standing' || u.id === 'pickup' ? pick({ use: u.id, popup: null }, 3) : pick({ use: u.id }, 2));
  const talkPage = (id) => { setBlink(id); setTimeout(() => { setBlink(null); set({ stage: 'talk', popup: id }); }, 380); };
  const pickPopup = (p) => (p.talk ? (set({ popup: p.id }), talkPage(p.id)) : p.soon ? (set({ popup: p.id }), soonPage(p.id)) : pick({ popup: p.id }, 3));
  useEffect(() => {
    const k = (e) => {
      if (e.target.tagName === 'INPUT') return;
      const key = e.key.toUpperCase();
      if (!key || key.length !== 1) return;
      if (s.q === 0 && 'AB'.includes(key)) pick({ role: ROLES['AB'.indexOf(key)].id }, 1);
      else if (s.q === 1 && 'ABC'.includes(key)) pickUse(USES['ABC'.indexOf(key)]);
      else if (s.q === 2 && 'ABC'.includes(key)) pickPopup(POPUPS['ABC'.indexOf(key)]);
      else if (s.q === 3 && (key === 'Y' || key === 'N')) pick({ fridge: key === 'Y' }, 4);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const variants = {
    enter: (d) => ({ opacity: 0, y: d > 0 ? 60 : -60 }),
    center: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
    exit: (d) => ({ opacity: 0, y: d > 0 ? -60 : 60, transition: { duration: 0.3 } }),
  };
  const away = s.use === 'away';
  return (
    <div className="form">
      <div className="progress"><span style={{ width: `${((s.q + 1) / Q_COUNT) * 100}%` }} /></div>
      <div className="form-top">
        <Logo />
        <span className="step">
          <button className="link back" onClick={() => (s.q === 3 && s.use !== 'away' ? go(1) : s.q > 0 ? go(s.q - 1) : home())}><ArrowLeft size={16} /> Back</button>
          <span className="muted">{s.q + 1} of {Q_COUNT}</span>
        </span>
      </div>
      <AnimatePresence mode="wait" custom={dir}>
        <motion.div key={s.q} className="fq" custom={dir} variants={variants} initial="enter" animate="center" exit="exit">
          {s.q === 0 && (
            <>
              <h2 className="qt">Are you staff or a student?</h2>
              <p className="qh">It sets which funding routes we show.</p>
              <div className="choices">
                {ROLES.map((r, i) => <Choice key={r.id} k={KEYS[i]} illo={ROLE_ILLO[r.id]} title={r.title} line={r.line} on={s.role === r.id || blink === JSON.stringify({ role: r.id })} pick={() => pick({ role: r.id }, 1)} />)}
              </div>
            </>
          )}
          {s.q === 1 && (
            <>
              <h2 className="qt">What kind of pantry?</h2>
              <p className="qh">This sets what it starts from. You can add to it after.</p>
              <div className="choices">
                {USES.map((u, i) => <Choice key={u.id} k={KEYS[i]} illo={USE_ILLO[u.id]} title={u.title} line={u.line} soon={u.soon} on={s.use === u.id || blink === u.id || blink === JSON.stringify({ use: u.id })} pick={() => pickUse(u)} />)}
              </div>
            </>
          )}
          {s.q === 2 && (
            <>
              <h2 className="qt">What kind of pop-up?</h2>
              <p className="qh">You can build a cart. The tent and food truck are rented, through FoodCloud.</p>
              <div className="choices">
                {POPUPS.map((p, i) => <Choice key={p.id} k={KEYS[i]} illo={p.illo} title={p.title} line={p.line} soon={p.soon} sub={p.talk ? 'Rental, for event teams' : undefined} tag={p.talk} on={s.popup === p.id || blink === p.id || blink === JSON.stringify({ popup: p.id })} pick={() => pickPopup(p)} />)}
              </div>
            </>
          )}
          {s.q === 3 && (
            <>
              <h2 className="qt">Will you hold chilled food?</h2>
              <p className="qh">Chilled food is kept at 0 to 5 °C, with readings logged.</p>
              <div className="choices">
                <Choice k="Y" illo={FRIDGE} title="Yes" line={s.use === 'standing' ? 'Adds a fridge bay to the shelving' : s.use === 'pickup' ? 'Adds a chilled locker column' : 'Adds a cool box to the cart'} on={s.fridge === true} pick={() => pick({ fridge: true }, 4)} />
                <Choice k="N" illo={CUPBOARD} title="No" line="Shelf-stable food for now" on={s.fridge === false} pick={() => pick({ fridge: false }, 4)} />
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// What each rental includes, shown under the photos
const TALK_FACTS = {
  tent: ['3 × 3 m gazebo with weighted legs', 'Two folding tables and display crates', 'No power needed'],
  truck: ['Shelving and a plug-in fridge on board', 'Driven by the FoodCloud events team', 'Needs a parking space near footfall'],
};
function Talk({ s, set, toBuild }) {
  const it = TALK[s.popup] || TALK.tent;
  const other = s.popup === 'truck' ? 'tent' : 'truck';
  const [sent, setSent] = useState(false);
  const hasBuild = s.modules.length > 0;
  const back = () => (hasBuild ? toBuild('extras') : set({ stage: 'q', q: 2 }));
  const cart = () => (hasBuild ? toBuild('extras') : set({ stage: 'q', q: 3, use: 'away', popup: 'cart' }));
  const mine = s.use === 'standing' ? 'pantry' : 'cart';
  const submit = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const enq = { kind: s.popup, from: f.get('from') || '', to: f.get('to') || '' };
    set({ enquiry: [...(s.enquiry || []).filter((x) => x.kind !== s.popup), enq] });
    setSent(true);
  };
  return (
    <div className="form">
      <div className="form-top">
        <Logo />
        <span className="step"><button className="link back" onClick={back}><ArrowLeft size={16} /> {hasBuild ? 'Back to your pantry' : 'Back'}</button></span>
      </div>
      <motion.div key={s.popup} className="talk-page" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <div className="talk-media" aria-label={`Photos of the ${it.title.toLowerCase()}, coming soon`}>
          <div className="ph ph-main"><span className="soon-illo"><Svg src={it.illo} /></span><span className="ph-cap">Photo coming soon</span></div>
          <div className="ph-row"><div className="ph" /><div className="ph" /><div className="ph" /></div>
          <ul className="talk-facts">{(TALK_FACTS[s.popup] || TALK_FACTS.tent).map((t) => <li key={t}><Check size={16} /> {t}</li>)}</ul>
        </div>
        <div className="talk-side">
          <p className="eyebrow pink">Rental, for event teams</p>
          <h2 className="qt">{it.title}</h2>
          {!sent ? (
            <>
              <p className="qh">{it.text} It's rented rather than bought. Tell FoodCloud when and where, and the events team replies within two working days.</p>
              <form className="talk-form" onSubmit={submit}>
                <div className="field-row">
                  <label className="field"><span>Name</span><input name="name" required /></label>
                  <label className="field"><span>Email</span><input name="email" type="email" required /></label>
                </div>
                <div className="field-row">
                  <label className="field"><span>Campus or team</span><input name="campus" required /></label>
                  <label className="field"><span>You are</span>
                    <select name="role" defaultValue={s.role || ''}><option value="" disabled>Choose</option>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
                  </label>
                </div>
                <div className="field-row">
                  <label className="field"><span>From</span><input name="from" type="date" /></label>
                  <label className="field"><span>To</span><input name="to" type="date" /></label>
                </div>
                <label className="field"><span>Note</span><textarea name="note" rows={3} placeholder={s.fridge ? 'You said you hold chilled food.' : ''} /></label>
                <button className="btn" type="submit"><MessageCircle size={18} /> Send enquiry</button>
                <p className="small muted">In the prototype nothing is sent.</p>
              </form>
              <button className="link talk-alt" onClick={cart}>{hasBuild ? `Back to your ${mine}` : 'Build a pop-up cart instead'} <ArrowRight size={16} /></button>
            </>
          ) : (
            <div className="talk-next" role="status">
              <p className="qh"><strong>Enquiry saved.</strong> The events team will come back to you about the {it.title.toLowerCase()}. It stays on your pantry's quote and link.</p>
              <p className="talk-next-h">What next</p>
              <button className="next-card" onClick={cart}>
                <span className="ci-illo sm"><Svg src={TROLLEY} /></span>
                <span className="t-text"><strong>{hasBuild ? `Back to your ${mine}` : 'Build a cart to go with it'}</strong><span className="small muted db">Most events also use a cart for stock and sign-up.</span></span>
                <ArrowRight size={18} />
              </button>
              <button className="next-card" onClick={() => { setSent(false); set({ popup: other }); }}>
                <span className="ci-illo sm"><Svg src={TALK[other].illo} /></span>
                <span className="t-text"><strong>Need the {TALK[other].title.toLowerCase()} too?</strong><span className="small muted db">{TALK[other].text}</span></span>
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function Soon({ s, set, home }) {
  const it = SOON[s.soon] || SOON.standing;
  const fromPopup = s.soon === 'tent' || s.soon === 'truck';
  const back = () => set({ stage: 'q', q: fromPopup ? 2 : 1 });
  const cart = () => set({ stage: 'q', q: 3, use: 'away', popup: 'cart', soon: null });
  return (
    <div className="form">
      <div className="progress"><span style={{ width: `${((fromPopup ? 3 : 2) / Q_COUNT) * 100}%` }} /></div>
      <div className="form-top">
        <Logo />
        <span className="step"><button className="link back" onClick={back}><ArrowLeft size={16} /> Back</button></span>
      </div>
      <motion.div className="fq soon-page" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        <span className="soon-illo"><Svg src={it.illo} /></span>
        <p className="eyebrow pink">Coming soon</p>
        <h2 className="qt">{it.title}</h2>
        <p className="qh">{it.text} It isn't ready yet. It will be a standard kit rather than a builder.</p>
        <p className="qh">For now, you can build a pop-up cart.</p>
        <div className="soon-btns">
          <button className="btn" onClick={cart}>Build a pop-up cart</button>
          <button className="btn ghost" onClick={back}>Back to the choices</button>
        </div>
      </motion.div>
    </div>
  );
}

function startExtras(s) {
  return s.use === 'away' ? { aboard: 1, ...(s.fridge ? { coolbox: 1 } : {}) } : {};
}

/* ---------------- Builder pieces ---------------- */

function ModuleMenu({ s, set, m, close, view, remove }) {
  const sp = space(s);
  const idx = s.modules.findIndex((x) => x.id === m.id);
  const canBe = (t) => t === m.type || (modW(t) <= sp.f.spare + modW(m.type) && MODULES[t].cells <= MAX_CELLS - cellsUsed(s.modules) + MODULES[m.type].cells + 1e-6);
  const room = sp.f.spare;
  const patch = (p) => set({ modules: s.modules.map((x) => (x.id === m.id ? { ...x, ...p } : x)) });
  const move = (d) => { const mods = [...s.modules]; const j = idx + d; if (j < 0 || j >= mods.length) return; [mods[idx], mods[j]] = [mods[j], mods[idx]]; set({ modules: mods }); };
  const Icon = MOD_ICON[m.type];
  return (
    <div className="menu">
      <div className="menu-h"><Icon size={18} /><strong>{m.type === 'locker' ? 'Locker column' : MODULES[m.type].name}</strong><button className="ic" onClick={close} aria-label="Close"><X size={16} /></button></div>
      <div className="menu-types">
        {sp.allowed.map((t) => { const I = MOD_ICON[t]; return (
          <button key={t} className={m.type === t ? 'on' : ''} disabled={!canBe(t)} onClick={() => patch({ type: t })} title={MODULES[t].name}>
            <I size={18} /><span>{MODULES[t].name}</span>
          </button>
        ); })}
      </div>
      {['high', 'low'].includes(m.type) ? (
        <div className="seg sm">
          {[['display', 'Crates on tray'], ['open', 'Open tray']].map(([id, l]) => <button key={id} className={m.preset === id ? 'on' : ''} onClick={() => patch({ preset: id })}>{l}</button>)}
        </div>
      ) : m.type === 'cart' ? <CartOptions s={s} m={m} patch={patch} /> : m.type === 'locker' ? <LockerOptions s={s} m={m} patch={patch} /> : m.type === 'lockerhub' ? <p className="menu-note">The kiosk people use to open their locker: a screen, a keypad and a QR code for the app. Every bank needs one.</p> : <p className="menu-note">{sp.allowed.some((t) => !canBe(t)) ? 'Wider modules don’t fit the room here. Move or turn the pantry on the room plan.' : 'No tray options for this module.'}</p>}
      <div className="menu-actions">
        <button className="ic" onClick={() => move(-1)} disabled={idx === 0} aria-label="Move left" title="Move left"><ArrowLeft size={18} /></button>
        <button className="ic" onClick={() => move(1)} disabled={idx === s.modules.length - 1} aria-label="Move right" title="Move right"><ArrowRight size={18} /></button>
        <button className="ic" onClick={view} aria-label="View on its own" title="View on its own"><Maximize2 size={18} /></button>
        <button className="ic danger" onClick={() => { remove(m.id); close(); }} aria-label="Remove" title="Remove"><Trash2 size={18} /></button>
      </div>
    </div>
  );
}

// The cart's three sections, left to right, and its add-ons
function CartOptions({ s, m, patch }) {
  const c = cartSpec(m, s.fridge);
  const types = Object.entries(CART_SECTIONS).filter(([, d]) => d.needs !== 'fridge' || s.fridge);
  const setSec = (i, v) => patch({ sections: c.sections.map((x, j) => (j === i ? v : x)) });
  return (
    <div className="cart-opts">
      {['Left', 'Middle', 'Right'].map((l, i) => (
        <label key={l} className="cart-sec">
          <span>{l}</span>
          <select value={c.sections[i]} onChange={(e) => setSec(i, e.target.value)}>
            {types.map(([id, d]) => <option key={id} value={id}>{d.name}</option>)}
          </select>
        </label>
      ))}
      <label className="cart-chk"><input type="checkbox" checked={c.shelves} onChange={(e) => patch({ shelves: e.target.checked })} /> Fold-out side shelves · {euroExact(CART_ADDONS.shelves)}</label>
      <label className="cart-chk"><input type="checkbox" checked={c.handle} onChange={(e) => patch({ handle: e.target.checked })} /> Push handle · {euroExact(CART_ADDONS.handle)}</label>
    </div>
  );
}

// A locker column's doors, picked by size; each option shows its doors top to bottom
function DoorStack({ doors }) {
  return <span className="door-stack" aria-hidden="true">{doors.map((d, i) => <span key={i} className={d === 'screen' ? 'scr' : ''} style={{ flexGrow: d === 'screen' ? 3 : DOOR_SIZES[d].u }} />)}</span>;
}
function LockerOptions({ s, m, patch }) {
  const cur = lockerCol(m, s.fridge);
  const types = Object.entries(LOCKER_COLUMNS).filter(([, d]) => d.needs !== 'fridge' || s.fridge);
  return (
    <div className="locker-opts">
      {types.map(([id, d]) => (
        <button key={id} className={`locker-opt ${cur === id ? 'on' : ''}`} onClick={() => patch({ column: id })}>
          <DoorStack doors={d.doors} />
          <span className="t-text"><span className="kit-n">{d.name}</span><span className="small muted db">{d.line} · {euroExact(d.price)}</span></span>
        </button>
      ))}
    </div>
  );
}

function AddMenu({ s, set, side, close }) {
  const sp = space(s);
  const add = (type) => {
    const m = { id: newId(), type, preset: 'display', ...(type === 'locker' ? { column: 'mixed' } : {}) };
    const modules = side === 'left' ? [m, ...s.modules] : [...s.modules, m];
    const run = keepRun({ ...s, modules }, shiftForAdd(s.run, side, modW(type)));
    set({ modules, run });
    close();
  };
  return (
    <div className="menu">
      <div className="menu-h"><Plus size={18} /><strong>Add on the {side}</strong><button className="ic" onClick={close} aria-label="Close"><X size={16} /></button></div>
      <div className="menu-types">
        {sp.allowed.map((t) => { const I = MOD_ICON[t]; return (
          <button key={t} disabled={!sp.fits(t)} onClick={() => add(t)}><I size={18} /><span>{MODULES[t].name}</span><span className="mt-w">{(modW(t) / 1000).toFixed(2)} m</span></button>
        ); })}
      </div>
      <p className="menu-note">{(sp.f.spare / 1000).toFixed(2)} m left along this wall{sp.allowed.some((t) => !sp.fits(t)) ? '. Move or turn the pantry on the room plan for more.' : '.'}</p>
    </div>
  );
}

function Toggle({ icon: Icon, label, on, set, note, locked }) {
  return (
    <button className="toggle" role="switch" aria-checked={on} disabled={locked} onClick={() => set(!on)}>
      <Icon size={18} className="t-icon" />
      <span className="t-text"><span>{label}</span>{note && <span className="small muted db">{note}</span>}</span>
      <span className={`sw ${on ? 'on' : ''}`}><span /></span>
    </button>
  );
}

function StylePanel({ s, set }) {
  const kit = KITS.find((k) => k.id === s.kit);
  return (
    <div className="opts">
      <section>
        <h3>Kit</h3>
        {s.use === 'standing' ? (
          <div className="kit-list">
            {KITS.map((k) => (
              <button key={k.id} className={`kit-opt ${s.kit === k.id ? 'on' : ''}`} onClick={() => set({ kit: k.id, frame: k.frames.includes(s.frame) ? s.frame : k.frames[0] })}>
                <span className="kit-illo"><Svg src={KIT_ILLO[k.id]} /></span>
                <span className="t-text"><span className="kit-n">{k.title}</span><span className="small muted db">{k.line}</span></span>
              </button>
            ))}
          </div>
        ) : s.use === 'pickup' ? (
          <p className="kit-spec"><span className="kit-illo"><Svg src={LOCKER} /></span><span><strong>Powder-coated steel</strong><span className="small muted db">The shell, plinth and fascia take the highlight colour. The canopy carries the FoodCloud logo.</span></span></p>
        ) : (
          <p className="kit-spec"><span className="kit-illo"><Svg src={KIT_ILLO[kit.id]} /></span><span><strong>{kit.title}</strong><span className="small muted db">The pop-up kit comes in one material.</span></span></p>
        )}
      </section>
      {s.use === 'pickup' && (
        <section>
          <h3>Doors</h3>
          <div className="seg">{[['light', 'Light grey'], ['match', 'Full powder coat']].map(([id, l]) => <button key={id} className={(s.lockerDoors === 'match' ? 'match' : 'light') === id ? 'on' : ''} onClick={() => set({ lockerDoors: id, coat: id === 'match' })}>{l}</button>)}</div>
          <p className="small muted">{s.lockerDoors === 'match' ? 'Shell, doors, kiosk and canopy all in the colour below.' : 'Chilled doors are pink when the doors are light.'}</p>
        </section>
      )}
      {s.use !== 'pickup' && <section>
        <h3>Finish</h3>
        <div className="seg">{[[false, kit.title], [true, 'Full powder coat']].map(([id, l]) => <button key={l} className={!!s.coat === id ? 'on' : ''} onClick={() => set({ coat: id })}>{l}</button>)}</div>
        {s.coat && <p className="small muted">Frame, panels and shelves all in the colour below.</p>}
      </section>}
      {s.use !== 'pickup' && !s.coat && <section>
        <h3>Frame</h3>
        <div className="seg">{kit.frames.map((f) => <button key={f} className={s.frame === f ? 'on' : ''} onClick={() => set({ frame: f })}>{f}</button>)}</div>
      </section>}
      <section>
        <h3>{s.use === 'pickup' || s.coat ? 'Colour' : 'Highlight colour'}</h3>
        <div className="swatches">
          {HIGHLIGHTS.map((h) => <button key={h.id} className={`swatch ${s.highlight === h.id ? 'on' : ''}`} style={{ '--c': h.hex }} onClick={() => set({ highlight: h.id })}><span className="dot" />{h.name}</button>)}
        </div>
      </section>
    </div>
  );
}

function LayoutPanel({ s, set, sum, select, remove, selectedId, openRoom, restart }) {
  const move = (idx, d) => { const mods = [...s.modules]; const j = idx + d; if (j < 0 || j >= mods.length) return; [mods[idx], mods[j]] = [mods[j], mods[idx]]; set({ modules: mods }); };
  return (
    <div className="opts">
      {s.use === 'pickup' ? (() => { const dc = doorCount(s.modules, s.fridge); return (
        <>
          <section>
            <div className="stats">
              <span><Rows4 size={16} /><strong>{dc.total}</strong> lockers</span>
              <span className="small muted">{dc.S} small · {dc.M} medium · {dc.L} large</span>
            </div>
          </section>
          <section>
            <h3>Bank size</h3>
            <div className="seg">{Object.entries(BANKS).map(([id, b]) => <button key={id} className={s.bank === id ? 'on' : ''} onClick={() => set({ bank: id, modules: lockerBank(id, s.fridge) })}>{b.name} · {b.cols.length + (s.fridge ? 1 : 0)}</button>)}</div>
            <p className="small muted">Number of columns, with the kiosk in the middle. Tap a column to change its door sizes, or add one with +.</p>
          </section>
          <section>
            <Toggle icon={DoorOpen} label="Show doors open" on={s.lockersOpen !== false} set={(v) => set({ lockersOpen: v })} note="Opens a collection locker, a chilled locker and the drop-off hatch on the model." />
          </section>
        </>
      ); })() : (
      <section>
        <div className="stats">
          <span><LayoutGrid size={16} /><strong>{sum.area.toFixed(1)} m²</strong></span>
          <span><Box size={16} /><strong>{sum.spaces}</strong> crate spaces</span>
        </div>
      </section>
      )}
      {s.use !== 'pickup' && <section>
        <h3>Placement</h3>
        <p className="place-read">{{ wall: 'Against a wall', floating: 'Standing free', mobile: 'Moves on castors' }[s.placement]}</p>
        <p className="small muted">{s.use === 'away' ? 'A pop-up on castors, wheeled out for each session.' : 'Set by where it sits in the room. Move it in the Room section.'}</p>
      </section>}
      <section>
        <h3>Modules, left to right</h3>
        {s.modules.length === 0 && <p className="small muted">Nothing here. Use Undo, or Start again.</p>}
        {s.modules.map((m, idx) => { const I = MOD_ICON[m.type]; return (
          <div key={m.id} className={`mrow ${selectedId === m.id ? 'sel' : ''}`}>
            <button className="mrow-main" onClick={() => select(m.id)}><span className="ci sm"><I size={17} /></span><span>{m.type === 'locker' ? LOCKER_COLUMNS[lockerCol(m, s.fridge)].name : MODULES[m.type].name}</span></button>
            <button className="ic" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Move left"><ArrowLeft size={16} /></button>
            <button className="ic" onClick={() => move(idx, 1)} disabled={idx === s.modules.length - 1} aria-label="Move right"><ArrowRight size={16} /></button>
            <button className="ic danger" onClick={() => remove(m.id)} aria-label={`Remove ${MODULES[m.type].name}`}><Trash2 size={16} /></button>
          </div>
        ); })}
      </section>
      {restart && <section className="restart-sec">{restart}</section>}
    </div>
  );
}

function FittingsPanel({ s, set }) {
  return (
    <div className="opts">
      <section>
        {s.use !== 'pickup' && <Toggle icon={CircleDot} label="Castors" on={s.castors} set={(v) => set({ castors: v })} note={`${s.use === 'away' ? 'On by default for a pop-up. ' : ''}${euroExact(PRICE.castors)} per unit. Carts always have castors.`} />}
        {s.use === 'pickup' ? (
          <>
            <Toggle icon={Lightbulb} label="Lights" on={s.lights} set={(v) => set({ lights: v })} note={`LED downlight in the canopy · ${euroExact(PRICE.lockerLights)} per column. Runs off the bank's own supply.`} />
          </>
        ) : (
          <>
        <Toggle icon={Lightbulb} label="Lights" on={s.lights} set={(v) => set({ lights: v })} note={`LED strip under the top of each bay and cart · ${euroExact(PRICE.lights)} each. Carts run on a rechargeable battery; bays need a socket.`} />
        <Toggle icon={Signpost} label="Signs" on={s.signs} set={(v) => set({ signs: v })} note={`Plain sign board in the highlight colour · ${euroExact(PRICE.sign)} each`} />
          </>
        )}
      </section>
    </div>
  );
}

function ExtrasPage({ s, set, back, next }) {
  const step = (a, d) => set({ accessories: { ...s.accessories, [a.id]: Math.max(0, Math.min(a.max || 20, (s.accessories[a.id] || 0) + d)) } });
  const hasFridge = s.modules.some((m) => m.type === 'fridge');
  const list = ACCESSORIES.filter((a) => a.needs !== 'fridge' || hasFridge);
  const picked = list.filter((a) => s.accessories[a.id] > 0);
  const items = picked.reduce((t, a) => t + s.accessories[a.id], 0);
  const extra = picked.reduce((t, a) => t + a.price * s.accessories[a.id], 0);
  return (
    <motion.div className="xpage" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
      <div className="xpage-in">
        <div className="quote-top"><button className="link back" onClick={back}><ArrowLeft size={16} /> Back to builder</button><Logo /></div>
        <p className="eyebrow pink">Before your quote</p>
        <h1 className="qh1">Add extras</h1>
        <p className="muted xlead">Add any you need. Everything here is optional.</p>
        <div className="xgrid">
          {list.map((a) => {
            const I = ACC_ICON[a.id]; const il = ACC_ILLO[a.id]; const n = s.accessories[a.id] || 0;
            return (
              <div key={a.id} className={`xt ${n ? 'on' : ''}`}>
                <button className="xt-main" onClick={() => { if (!n) step(a, 1); }} aria-label={n ? `${a.name}, ${n} added` : `Add ${a.name}`}>
                  {il ? <span className="ci xt-illo"><Svg src={il} /></span> : <span className="ci"><I size={20} strokeWidth={1.8} /></span>}
                  <span className="xt-n">{a.name}</span>
                  <span className="xt-p">{a.unit} · {euroExact(a.price)}{a.max ? <span className="nw"> · up to {a.max}</span> : ''}</span>
                </button>
                {n ? (
                  <div className="xt-step">
                    <button onClick={() => step(a, -1)} aria-label={`Fewer: ${a.name}`}><Minus size={15} /></button>
                    <span>{n}</span>
                    <button onClick={() => step(a, 1)} disabled={n >= (a.max || 20)} aria-label={`More: ${a.name}`}><Plus size={15} /></button>
                  </div>
                ) : (
                  <span className="xt-plus" aria-hidden="true"><Plus size={17} /></span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="xbar">
        <span className={`xcart ${items ? 'has' : ''}`} role="status" aria-label={items ? `${items} ${items === 1 ? 'extra' : 'extras'} added, ${euroExact(extra)}` : 'No extras added'}>
          <ShoppingCart size={22} strokeWidth={1.8} />
          {items > 0 && <span className="xcart-n">{items}</span>}
        </span>
        <button className="btn big" onClick={next}>See quote <ArrowRight size={20} /></button>
      </div>
    </motion.div>
  );
}

function ExtrasList({ s, set, goTalk }) {
  const step = (a, d) => set({ accessories: { ...s.accessories, [a.id]: Math.max(0, Math.min(a.max || 20, (s.accessories[a.id] || 0) + d)) } });
  const hasFridge = s.modules.some((m) => m.type === 'fridge');
  const list = ACCESSORIES.filter((a) => a.needs !== 'fridge' || hasFridge);
  return (
    <div className="opts">
      <section>
        {list.map((a) => {
          const I = ACC_ICON[a.id]; const il = ACC_ILLO[a.id]; const n = s.accessories[a.id] || 0;
          return (
            <div key={a.id} className={`xrow ${n ? 'on' : ''}`}>
              {il ? <span className="xrow-illo"><Svg src={il} /></span> : <span className="ci sm"><I size={17} /></span>}
              <span className="t-text"><span className="xrow-n">{a.name}</span><span className="small muted db">{a.unit} · {euroExact(a.price)}</span></span>
              {n ? (
                <span className="xrow-step">
                  <button onClick={() => step(a, -1)} aria-label={`Fewer: ${a.name}`}><Minus size={14} /></button>
                  <span>{n}</span>
                  <button onClick={() => step(a, 1)} disabled={n >= (a.max || 20)} aria-label={`More: ${a.name}`}><Plus size={14} /></button>
                </span>
              ) : (
                <button className="xrow-add" onClick={() => step(a, 1)} aria-label={`Add ${a.name}`}><Plus size={16} /></button>
              )}
            </div>
          );
        })}
      </section>
      <section>
        <h3>For events</h3>
        <p className="small muted">Rented through FoodCloud, alongside your cart.</p>
        {['tent', 'truck'].map((k) => {
          const asked = (s.enquiry || []).some((x) => x.kind === k);
          return (
            <button key={k} className="xrow xrow-rent" onClick={() => goTalk(k)}>
              <span className="xrow-illo"><Svg src={TALK[k].illo} /></span>
              <span className="t-text"><span className="xrow-n">{TALK[k].title}</span><span className="small muted db">{asked ? 'Enquiry saved' : 'Rental, ask FoodCloud'}</span></span>
              <ArrowRight size={16} />
            </button>
          );
        })}
      </section>
    </div>
  );
}

function SetupPanel({ s, set, setChilled, changeType }) {
  const [confirm, setConfirm] = useState(false);
  const UI = USE_ICON[s.use];
  return (
    <div className="setup">
      <div className="setup-row">
        <span className="setup-l">You are</span>
        <div className="seg xs">{ROLES.map((r) => <button key={r.id} className={s.role === r.id ? 'on' : ''} onClick={() => set({ role: r.id })}>{r.title}</button>)}</div>
      </div>
      <div className="setup-row pt">
        <span className="setup-l">Pantry</span>
        <span className="setup-v"><UI size={15} /> {s.use === 'away' ? 'Pop-up cart' : s.use === 'pickup' ? 'Pick-up lockers' : 'Permanent'}</span>
        <button className="ic sm" onClick={() => setConfirm(!confirm)} aria-expanded={confirm} aria-label="Change pantry type" title="Change pantry type"><Pencil size={14} /></button>
      </div>
      {confirm && (
        <div className="setup-confirm">
          <span className="small">A new pantry type starts a new layout. Your other answers stay.</span>
          <span className="confirm-row"><button className="btn ghost small-btn" onClick={() => setConfirm(false)}>Cancel</button><button className="btn small-btn" onClick={() => { setConfirm(false); changeType(); }}>Change type</button></span>
        </div>
      )}
      <div className="setup-row">
        <span className="setup-l">Chilled food</span>
        <button className={`sw ${s.fridge ? 'on' : ''}`} role="switch" aria-checked={!!s.fridge} aria-label="Chilled food" onClick={() => setChilled(!s.fridge)}><span /></button>
      </div>
    </div>
  );
}

function RoomSection({ s, setRoom, rotateRun, planTool, setPlanTool, setSelShape }) {
  const [k, setK] = useState(0);
  return (
    <div className="opts">
      <section>
        <h3>Room size</h3>
        <RoomInputs key={k} s={s} set={setRoom} onDone={() => setK(k + 1)} />
      </section>
      <section>
        <h3>On the plan</h3>
        <p className="small muted">Drag the shelving to where it goes. It sits against the nearest wall.</p>
        <div className="room-acts">
          <button className="btn ghost small-btn" onClick={rotateRun}><RotateCw size={16} /> Turn it</button>
          <button className={`btn ghost small-btn ${planTool === 'shape' ? 'on' : ''}`} onClick={() => { setPlanTool(planTool === 'shape' ? 'move' : 'shape'); setSelShape(null); }} aria-pressed={planTool === 'shape'}><Shapes size={16} /> {planTool === 'shape' ? 'Drawing: drag on the plan' : 'Mark something in the room'}</button>
        </div>
        <p className="small muted">Mark pillars, doors and tables. The pantry turns red if it overlaps one.</p>
      </section>
    </div>
  );
}

function QuotePanel({ s, goTalk }) {
  return (
    <div className="opts">
      <section>
        <p className="small muted">Sample prices. FoodCloud's partners make the kit and confirm the final price, usually within 12% of the estimate below.</p>
        <Enquiries s={s} goTalk={goTalk} />
      </section>
      <QuoteAccordions s={s} first="fund" />
    </div>
  );
}

/* ---------------- Quote ---------------- */

// Download the PDF quote; the picture is taken from the live 3D view when there is one
function useDownload(s, getSnap) {
  const [msg, setMsg] = useState('');
  const [dl, setDl] = useState(undefined);
  useEffect(() => {
    let live = true;
    if (!window.claude?.use) { setDl(null); return undefined; }
    window.claude.use('downloads').then((d) => live && setDl(d)).catch(() => live && setDl(null));
    return () => { live = false; };
  }, []);
  const download = async () => {
    let img = null;
    try { img = getSnap(); } catch { img = null; }
    const doc = buildQuote(s, img);
    const name = `${(s.name || 'Pantry kit').replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, ' ').trim() || 'Pantry kit'} quote.pdf`;
    if (dl) {
      try { await dl.save({ filename: name, data: doc.output('blob') }); setMsg('Quote saved.'); }
      catch (e) { setMsg(e?.code === 'declined' ? 'Download cancelled.' : 'The quote could not be saved here. Open the page in a browser to download it.'); }
    } else {
      try { const a2 = document.createElement('a'); a2.href = doc.output('bloburl'); a2.download = name; a2.click(); setMsg('Quote downloaded.'); }
      catch { setMsg('Downloads are not available in this view.'); }
    }
  };
  return { download, msg, ready: dl !== undefined };
}

function Enquiries({ s, goTalk }) {
  if (!s.enquiry || !s.enquiry.length) return null;
  return (
    <div className="enq">
      {s.enquiry.map((e) => (
        <button key={e.kind} className="enq-row" onClick={() => goTalk && goTalk(e.kind)}>
          <span><strong>Rental enquiry: {TALK[e.kind].title.toLowerCase()}</strong>{e.from && <span className="small muted db">{e.from}{e.to && e.to !== e.from ? ` to ${e.to}` : ''}</span>}</span>
          <span className="badge">Pending</span>
        </button>
      ))}
    </div>
  );
}

// Share the build as a link, or email it to yourself
function ShareRow({ s }) {
  const [note, setNote] = useState('');
  const copy = async () => {
    try { const url = await shareUrl(s); await navigator.clipboard.writeText(url); setNote('Link copied. Anyone with it can open this pantry.'); }
    catch { setNote('Could not copy here. Try from a browser.'); }
  };
  const email = async () => {
    try { const url = await shareUrl(s); location.href = `mailto:?subject=${encodeURIComponent(`${s.name || 'Campus pantry'}: pantry kit`)}&body=${encodeURIComponent(`Here's the pantry I built:\n\n${url}`)}`; } catch {}
  };
  return (
    <div className="share">
      <div className="share-row">
        <button className="btn ghost small-btn" onClick={copy}><Link2 size={16} /> Copy link</button>
        <button className="btn ghost small-btn" onClick={email}><Mail size={16} /> Email it</button>
      </div>
      {note && <p className="small muted" role="status">{note}</p>}
    </div>
  );
}


function Accordion({ icon: Icon, title, meta, open, toggle, children }) {
  return (
    <div className={`acc-item ${open ? 'open' : ''}`}>
      <button className="acc-head" onClick={toggle} aria-expanded={open}>
        <span className="ci sm"><Icon size={17} /></span>
        <span className="acc-title">{title}</span>
        {meta && <span className="acc-meta">{meta}</span>}
        <ChevronDown size={18} className="chev" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="acc-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            <div className="acc-in">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuoteAccordions({ s, first = 'parts' }) {
  const sum = summarise(s);
  const bt = buildTime(s);
  const [open, setOpen] = useState(first);
  const [pmsg, setPmsg] = useState('');
  const [fmsg, setFmsg] = useState('');
  const UI = USE_ICON[s.use];
  const tog = (id) => setOpen(open === id ? null : id);
  return (
    <div className="accs">
            <Accordion icon={Ruler} title="Your pantry" meta={fmtM(sum.length)} open={open === 'pantry'} toggle={() => tog('pantry')}>
              <dl className="facts-list">
                <div><dt>Run</dt><dd>{fmtM(sum.length)} long, {sum.area.toFixed(1)} m² of floor <span className="mm">{sum.mm.length} × {sum.mm.depth} mm</span></dd></div>
                <div><dt>Kit</dt><dd>{KITS.find((k) => k.id === s.kit).title}, {s.frame.toLowerCase()} frame, {HIGHLIGHTS.find((h) => h.id === s.highlight).name.toLowerCase()} highlight</dd></div>
                {s.role && <div><dt>Asked by</dt><dd>{ROLES.find((r) => r.id === s.role).title}</dd></div>}
                <div><dt>Use</dt><dd><span className="lvl"><UI size={15} /> {USES.find((u) => u.id === s.use).title}{s.use === 'away' && s.popup === 'cart' ? ' cart, on castors' : ''}</span></dd></div>
                {s.use === 'standing' && <div><dt>Room</dt><dd>{s.room.w / 1000} × {s.room.h / 1000} m, {{ wall: 'against a wall', floating: 'standing free', mobile: 'on castors' }[s.placement]}</dd></div>}
                <div><dt>Crates</dt><dd>Space for {sum.spaces}, {sum.supplied ? `${sum.supplied} supplied` : 'none supplied'}<span className="mm">Add crates on the extras page.</span></dd></div>
                <div><dt>First build</dt><dd>{bt.label}<span className="mm">Estimate. Later builds are quicker.</span></dd></div>
              </dl>
            </Accordion>
            <Accordion icon={FileText} title="Parts and cost" meta={`Total ${euroExact(sum.total)}`} open={open === 'parts'} toggle={() => tog('parts')}>
              <table className="lines"><tbody>
                {sum.lines.map((l, i) => <tr key={i}><td>{l.name}<span className="mm">{l.qty} × {euroExact(l.unit)}</span></td><td className="n">{euroExact(l.total)}</td></tr>)}
                <tr className="sub"><td>Parts</td><td className="n">{euroExact(sum.parts)}</td></tr>
                <tr className="sub"><td>Assembly and delivery, 15%</td><td className="n">{euroExact(sum.assembly)}</td></tr>
                <tr className="tot"><td>Total</td><td className="n">{euroExact(sum.total)}</td></tr>
              </tbody></table>
              <p className="small muted">The estimate is this total give or take 12%, because partners set their own prices.</p>
            </Accordion>
            <Accordion icon={Euro} title="Funding" meta={s.role ? `For ${s.role === 'staff' ? 'staff' : 'students'}` : undefined} open={open === 'fund'} toggle={() => tog('fund')}>
              <Funding role={s.role} />
            </Accordion>
            <Accordion icon={Handshake} title="Speak to a partner" open={open === 'partner'} toggle={() => tog('partner')}>
              <p className="small muted">Example partners for the prototype.</p>
              {[['Timber partner', 'Cuts and supplies the OSB and plywood parts', ['osb', 'ply', 'alply'], Trees], ['Aluminium partner', 'Makes and supplies the aluminium frames', ['hoop', 'grid', 'alply'], Spline], ['Funding partner', 'Grants and sponsorship for campus pantries', null, Handshake]].map(([n, l, kits, I]) => (
                <div key={n} className="partner">
                  <I size={20} className="t-icon" />
                  <span className="t-text"><strong>{n}</strong><span className="small muted db">{l}{kits && kits.includes(s.kit) ? ' · matches your kit' : ''}</span></span>
                  <button className="btn ghost small-btn" onClick={() => setPmsg(`In the prototype nothing is sent. A real enquiry to the ${n.toLowerCase()} would include your quote.`)}>Enquire</button>
                </div>
              ))}
              {pmsg && <p className="note" role="status">{pmsg}</p>}
            </Accordion>
            <Accordion icon={MessageCircle} title="Talk to FoodCloud" open={open === 'fc'} toggle={() => tog('fc')}>
              <form onSubmit={(e) => { e.preventDefault(); e.currentTarget.reset(); setFmsg('In the prototype nothing is sent. A real request would reach the FoodCloud team with your quote.'); }}>
                <label className="field"><span>Name</span><input required /></label>
                <label className="field"><span>Campus</span><input required /></label>
                <label className="field"><span>Email</span><input type="email" required /></label>
                <label className="field"><span>Note</span><textarea rows={3} /></label>
                <button className="btn full" type="submit">Send to FoodCloud</button>
                {fmsg && <p className="note" role="status">{fmsg}</p>}
              </form>
            </Accordion>
          </div>
  );
}

function Quote({ s, set, snapshot, back, goTalk }) {
  const sum = summarise(s);
  const { download, msg, ready } = useDownload(s, () => snapshot || null);
  return (
    <motion.div className="quote" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
      <div className="quote-top"><button className="link back" onClick={back}><ArrowLeft size={16} /> Back to builder</button><Logo /></div>
      <div className="quote-grid">
        <div className="quote-left">
          <p className="eyebrow pink">Your pantry</p>
          <h1 className="qh1">{s.name || 'Campus pantry'}</h1>
          {snapshot && <img className="snap" src={snapshot} alt="Isometric view of the finished layout" />}
        </div>
        <div className="quote-right">
          <div className="estimate">
            <span className="muted">Estimate</span>
            <strong>{euroExact(sum.total)}</strong>
            <span className="small muted">Sample prices. FoodCloud's partners make the kit and confirm the final price, usually within 12% of this.</span>
            <label className="field"><span>Pantry name, for the quote</span><input value={s.name} maxLength={60} placeholder="For example, Trinity pantry" onChange={(e) => set({ name: e.target.value })} /></label>
            <Enquiries s={s} goTalk={goTalk} />
            <button className="btn big full" onClick={download} disabled={!ready}><Download size={20} /> Download quote</button>
            {msg && <p className="note" role="status">{msg}</p>}
            <ShareRow s={s} />
          </div>
          <QuoteAccordions s={s} />
        </div>
      </div>
    </motion.div>
  );
}

// Funding routes found in the Beta 2 research, split by who applies
const FUNDS = {
  student: [
    ['College funds', 'Apply to your own college. TU Dublin\u2019s Green-Campus call has a \u20ac20,000 pool, Trinity\u2019s EDI Fund gives \u20ac10,000 a year, and UCC\u2019s Alumni Fund pays for equipment.'],
    ['EU Solidarity Project', 'Five or more people aged 18\u201330 get \u20ac630 a month for two to 12 months, through L\u00e9argas.'],
    ['Stop Hunger Ireland', 'Sodexo\u2019s competition with Enactus, for student food projects at Irish universities.'],
  ],
  staff: [
    ['College budgets', 'Apply to student services, sustainability or alumni budgets. DCU\u2019s Student Life pays for its pantry.'],
  ],
  both: [
    ['Top-up funds', 'Lidl Green Fund (\u20ac100,000 in 2026), Tesco Community Fund, and council waste prevention grants of up to \u20ac1,500.'],
    ['Larger grants', 'Circular Economy Innovation Grants, about \u20ac45,000 a project.'],
  ],
};
function Funding({ role }) {
  const own = role ? FUNDS[role] : [...FUNDS.student, ...FUNDS.staff];
  return (
    <div className="funds">
      {[...own, ...FUNDS.both].map(([t, l]) => <div key={t} className="fund"><strong>{t}</strong><span className="small muted db">{l}</span></div>)}
      <p className="small muted">Check dates and amounts with each fund before applying.</p>
    </div>
  );
}

function Toast({ t, close }) {
  return (
    <div className="toast" role="status">
      <span>{t.text}</span>
      {t.undo && <button onClick={t.undo}>Undo</button>}
      <button className="ic" onClick={close} aria-label="Dismiss"><X size={16} /></button>
    </div>
  );
}

/* ---------------- App ---------------- */

export default function App() {
  const [raw, setS] = useState(loadState);
  useEffect(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(raw)); } catch {} }, [raw]);
  const s = useMemo(() => derive(raw), [raw]);
  const set = useCallback((patch) => setS((p) => ({ ...p, ...patch })), []);
  // Keep the address bar in step with where you are, and follow the Back button
  useEffect(() => {
    const r = routeOf(raw);
    if (location.hash !== r) {
      if (!location.hash || location.hash === '#') history.replaceState(null, '', location.pathname + location.search + r);
      else history.pushState(null, '', location.pathname + location.search + r);
    }
  }, [raw.stage, raw.q, raw.section, raw.popup, raw.soon]);
  useEffect(() => {
    const f = () => setS((p) => { const r = parseRoute(location.hash, p); return r ? { ...p, ...r } : p; });
    window.addEventListener('popstate', f);
    return () => window.removeEventListener('popstate', f);
  }, []);
  // Open a shared build from a link
  useEffect(() => {
    const code = new URLSearchParams(location.search).get('b');
    if (!code) return;
    decodeBuild(code).then((cfg) => {
      syncIds(cfg.modules);
      setS({ ...START, ...cfg, stage: cfg.modules && cfg.modules.length ? 'build' : 'welcome', section: 'quote', visited: [] });
    }).catch(() => {}).finally(() => history.replaceState(null, '', location.pathname + '#/quote'));
  }, []);
  const [savedNote, setSavedNote] = useState(false);
  useEffect(() => { if (raw.stage !== 'build') return undefined; setSavedNote(true); const t = setTimeout(() => setSavedNote(false), 1200); return () => clearTimeout(t); }, [raw]);
  const [selectedId, select] = useState(null);
  const [addAt, setAddAt] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [view, setView] = useState('3d');
  const [planTool, setPlanTool] = useState('move');
  const [selShape, setSelShape] = useState(null);
  const [roomEdit, setRoomEdit] = useState(false);
  const [lines, setLines] = useState(false);
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const wide = useWide();
  const [tab, setTab] = useState(null);
  const [dtab, setDtab] = useState('layout');
  const glRef = useRef(null);
  const sum = useMemo(() => summarise(s), [s]);

  const finish = useCallback(() => {
    setS((st) => {
      const use = st.use || 'standing';
      const room = st.room || ROOM_DEFAULT;
      const modules = layoutFor(use, room.w, !!st.fridge);
      const len = runLen(modules);
      const run = use === 'away'
        ? { x: snap((room.w - len) / 2), y: snap((room.h - 700) / 2), rot: 0 }
        : { x: snap((room.w - len) / 2), y: 0, rot: 0 };
      const next = { ...st, use, room, kit: POPUP_KIT, fridge: !!st.fridge, modules, accessories: startExtras({ use, fridge: st.fridge }), castors: use === 'away', bank: use === 'pickup' ? 'medium' : undefined, lights: use === 'pickup' ? true : st.lights, shapes: [], section: use === 'standing' ? 'room' : 'colour', visited: [] };
      return { ...next, run: keepRun(next, run) };
    });
    setView(raw.use === 'standing' ? 'room' : '3d');
    setLoading(true);
    setTimeout(() => { set({ stage: 'build' }); setLoading(false); }, 900);
  }, [set, raw.use]);
  const captureRef = useRef(null);
  const [quoting, setQuoting] = useState(false);
  const extrasOpen = false;
  const setExtrasOpen = (v) => set({ section: v ? 'extras' : 'layout' });
  // Move to a workspace section, marking the one you leave as visited
  const goSection = useCallback((id) => {
    select(null); setAddAt(null); setSelShape(null);
    setS((p) => ({ ...p, stage: 'build', section: id, visited: p.visited.includes(p.section) ? p.visited : [...p.visited, p.section] }));
    if (id === 'room') setView('room'); else setView((v) => (v === 'room' ? '3d' : v));
  }, []);
  const goTalk = (k) => set({ stage: 'talk', popup: k });
  const openExtras = () => { if (!s.modules.length) return; select(null); setAddAt(null); setTab(null); set({ section: 'extras' }); };
  const grab = () => { try { return captureRef.current ? captureRef.current(1500, 1000) : glRef.current?.domElement.toDataURL('image/png'); } catch { return null; } };
  const toQuote = () => {
    select(null); setAddAt(null); setTab(null); setQuoting(true);
    setTimeout(() => {
      setSnapshot(grab());
      setTimeout(() => { set({ section: 'quote' }); setQuoting(false); }, 500);
    }, 300);
  };
  // Chilled food can be switched in place: the cool box and chilled section follow
  const setChilled = (v) => {
    setS((p) => {
      const acc = { ...p.accessories };
      if (p.use === 'away') { if (v) acc.coolbox = Math.max(1, acc.coolbox || 0); else delete acc.coolbox; }
      let modules = p.modules;
      if (p.use === 'standing') {
        if (v && !modules.some((m) => m.type === 'fridge')) modules = [...modules, { id: newId(), type: 'fridge', preset: 'display' }];
        if (!v) modules = modules.filter((m) => m.type !== 'fridge');
      } else if (p.use === 'pickup') {
        if (v && !modules.some((m) => m.type === 'locker' && m.column === 'chilled')) {
          const at = modules.findIndex((m) => m.type === 'lockerhub') + 1;
          modules = [...modules.slice(0, at), { id: newId(), type: 'locker', preset: 'display', column: 'chilled' }, ...modules.slice(at)];
        }
        if (!v) modules = modules.filter((m) => !(m.type === 'locker' && m.column === 'chilled'));
      } else if (v) {
        modules = modules.map((m) => (m.type === 'cart' && !(m.sections || []).includes('chilled') ? { ...m, sections: cartSpec(m, true).sections.map((x, i) => (i === 2 ? 'chilled' : x)) } : m));
      }
      const next = { ...p, fridge: v, accessories: acc, modules };
      return { ...next, run: keepRun(next) };
    });
    clearTimeout(toastT.current);
    setToast({ text: s.use === 'pickup' ? (v ? 'Chilled locker column added' : 'Chilled locker column removed') : v ? (s.use === 'away' ? 'Cool box and chilled section added' : 'Fridge bay added') : (s.use === 'away' ? 'Cool box removed' : 'Fridge bay removed'), undo: () => { setChilled(!v); setToast(null); } });
    toastT.current = setTimeout(() => setToast(null), 6000);
  };
  const selected = s.modules.find((m) => m.id === selectedId);
  const [toast, setToast] = useState(null);
  const toastT = useRef(null);
  const remove = (id) => {
    const idx = s.modules.findIndex((x) => x.id === id);
    const m = s.modules[idx];
    set({ modules: s.modules.filter((x) => x.id !== id) });
    if (selectedId === id) select(null);
    clearTimeout(toastT.current);
    // Undo puts back only this module, where it was, keeping later changes
    setToast({ text: `${MODULES[m.type].name} removed`, undo: () => { setS((p) => { const mods = [...p.modules]; mods.splice(Math.min(idx, mods.length), 0, m); return { ...p, modules: mods }; }); setToast(null); } });
    toastT.current = setTimeout(() => setToast(null), 9000);
  };
  const [confirmRestart, setConfirmRestart] = useState(false);
  const restart = () => { setConfirmRestart(false); clearTimeout(toastT.current); setToast(null); setS({ ...START, stage: 'q' }); select(null); setAddAt(null); setTab(null); setSelShape(null); };
  const empty = s.modules.length === 0;
  // Escape closes the top-most thing
  useEffect(() => {
    const k = (e) => {
      if (e.key !== 'Escape') return;
      if (viewer) setViewer(null);
      else if (confirmRestart) setConfirmRestart(false);
      else if (extrasOpen && !quoting) setExtrasOpen(false);
      else if (selectedId || addAt) { select(null); setAddAt(null); }
      else if (tab) setTab(null);
      else if (selShape) setSelShape(null);
      else if (roomEdit) setRoomEdit(false);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  // Move focus into a bay or add menu when it opens
  useEffect(() => {
    if (!selectedId && !addAt) return;
    const t = setTimeout(() => { const el = document.querySelector('.side.bay button:not([disabled])'); if (el) el.focus({ preventScroll: true }); }, 320);
    return () => clearTimeout(t);
  }, [selectedId, addAt]);

  const { download, msg: dlMsg, ready: dlReady } = useDownload(s, grab);
  const [confirmType, setConfirmType] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  useEffect(() => {
    if (wide || s.stage !== 'build' || s.section !== 'quote' || snapshot !== null) return undefined;
    const t = setTimeout(() => setSnapshot(grab() || ''), 900);
    return () => clearTimeout(t);
  }, [wide, s.stage, s.section, snapshot]);
  const bottomRef = useRef(null);
  const [bottomH, setBottomH] = useState(0);
  useEffect(() => {
    const el = bottomRef.current;
    if (!el || !window.ResizeObserver) return undefined;
    const ro = new ResizeObserver(() => setBottomH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [s.stage]);
  const sideDrag = useSheetDrag(() => setTab(null));
  const bayDrag = useSheetDrag(() => { select(null); setAddAt(null); });
  const hasBuild = s.modules.length > 0;
  if (s.stage === 'welcome') {
    return <Welcome start={() => setS({ ...START, stage: 'q', q: 0 })}
      resume={hasBuild ? () => { set({ stage: 'build', section: s.section || 'colour' }); setView(s.section === 'room' ? 'room' : '3d'); } : null} resumeName={s.name} />;
  }
  if (s.stage === 'q') {
    return (
      <>
        <Questions s={s} set={set} finish={finish} home={() => set({ stage: 'welcome' })} />
        <AnimatePresence>{loading && (
          <motion.div className="loader" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Logo light /><span>Building your pantry</span><span className="bar-load"><span /></span>
          </motion.div>
        )}</AnimatePresence>
      </>
    );
  }
  if (s.stage === 'soon') return <Soon s={s} set={set} />;
  if (s.stage === 'talk') return <Talk s={s} set={set} toBuild={goSection} />;
  // Phones show the quote as its own page; after a reload the picture is taken again first
  const phoneQuote = !wide && s.section === 'quote';
  if (phoneQuote && snapshot !== null) return <Quote s={s} set={set} snapshot={snapshot} back={() => set({ section: 'layout' })} goTalk={goTalk} />;

  const sp = space(s);
  const UI = USE_ICON[s.use];
  const setRoom = (p) => setS((st) => { const next = { ...st, ...p }; return { ...next, run: keepRun(next), shapes: st.shapes.map((q) => ({ ...q, x: Math.min(q.x, Math.max(0, p.room.w - q.w)), y: Math.min(q.y, Math.max(0, p.room.h - q.h)) })) }; });
  const shapeSel = s.shapes.find((q) => q.id === selShape);
  const rotateRun = () => {
    const b = { len: runLen(s.modules), d: 700 };
    const along = s.run.rot % 180 === 0;
    const cx = s.run.x + (along ? b.len : b.d) / 2, cy = s.run.y + (along ? b.d : b.len) / 2;
    const rot = (s.run.rot + 90) % 360;
    const w = rot % 180 === 0 ? b.len : b.d, h = rot % 180 === 0 ? b.d : b.len;
    const wall = rot % 180 === 0 ? s.room.w : s.room.h;
    if (b.len > wall) {
      clearTimeout(toastT.current);
      setToast({ text: `Too long to turn: ${fmtM(b.len / 1000)} won't fit the ${fmtM(wall / 1000)} wall` });
      toastT.current = setTimeout(() => setToast(null), 4000);
      return;
    }
    set({ run: keepRun(s, { rot, x: snap(cx - w / 2), y: snap(cy - h / 2) }) });
  };
  const restartEl = (
    <span className="restart-wrap">
      <button className="btn ghost small-btn" onClick={() => setConfirmRestart(!confirmRestart)} aria-expanded={confirmRestart}>Start again</button>
      {confirmRestart && (
        <span className="confirm" role="dialog" aria-label="Start again?">
          <strong>Start again?</strong>
          <span className="small muted">This clears your pantry and takes you back to the questions.</span>
          <span className="confirm-row"><button className="btn ghost small-btn" onClick={() => setConfirmRestart(false)}>Cancel</button><button className="btn small-btn" onClick={restart} autoFocus>Start again</button></span>
        </span>
      )}
    </span>
  );
  const bayMenu = (selected || addAt) ? (
    <motion.aside ref={wide ? undefined : bayDrag.ref} key={selected ? `m${selected.id}` : `a${addAt}`} className={`side ${wide ? 'float' : 'sheet'} bay`} aria-label={selected ? 'Module options' : 'Add a module'} initial={wide ? { x: 30, opacity: 0 } : { y: 40, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} exit={wide ? { x: 30, opacity: 0 } : { y: 40, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
      {!wide && <div className="grab" {...bayDrag.handle} aria-hidden="true"><span /></div>}
      {selected ? <ModuleMenu s={s} set={set} m={selected} close={() => select(null)} view={() => setViewer(selected)} remove={remove} /> : <AddMenu s={s} set={set} side={addAt} close={() => setAddAt(null)} />}
    </motion.aside>
  ) : null;
  const sideEl = (
          <motion.aside ref={wide ? undefined : sideDrag.ref} key={tab} className={`side ${wide ? 'float' : 'sheet'}`} initial={wide ? { x: 30, opacity: 0 } : { y: 40, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1 }} exit={wide ? { x: 30, opacity: 0 } : { y: 40, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
            {!wide && <div className="grab" {...sideDrag.handle} aria-hidden="true"><span /></div>}
            <div className="side-h" {...(wide ? {} : sideDrag.handle)}><strong>{tab === 'setup' ? 'Your setup' : (SECTIONS.find((x) => x.id === tab) || {}).title}</strong><button className="ic" onClick={() => setTab(null)} aria-label="Close"><X size={18} /></button></div>
            {tab === 'setup' && <div className="opts"><section><SetupPanel s={s} set={set} setChilled={setChilled} changeType={() => { setTab(null); set({ stage: 'q', q: 1 }); }} /></section><section className="restart-sec">{restartEl}</section></div>}
            {tab === 'room' && <RoomSection s={s} setRoom={setRoom} rotateRun={rotateRun} planTool={planTool} setPlanTool={setPlanTool} setSelShape={setSelShape} />}
            {tab === 'colour' && <StylePanel s={s} set={set} />}
            {tab === 'layout' && <LayoutPanel s={s} set={set} sum={sum} remove={remove} selectedId={selectedId} select={(id) => { select(id); setAddAt(null); setTab(null); }} />}
            {tab === 'fit' && <FittingsPanel s={s} set={set} />}
            {tab === 'extras' && <ExtrasList s={s} set={set} goTalk={goTalk} />}
          </motion.aside>
  );
  const shapeTools = shapeSel && (
    <div className="shape-tools">
      <div className="seg">
        {[['rect', 'Box'], ['circle', 'Round'], ['triangle', 'Triangle']].map(([k, l]) => (
          <button key={k} className={(shapeSel.kind || 'rect') === k ? 'on' : ''} onClick={() => set({ shapes: s.shapes.map((q) => (q.id === selShape ? { ...q, kind: k } : q)) })}>{l}</button>
        ))}
      </div>
      <button className="ic danger" onClick={() => { set({ shapes: s.shapes.filter((q) => q.id !== selShape) }); setSelShape(null); }} aria-label="Delete shape"><Trash2 size={18} /></button>
      <button className="ic" onClick={() => setSelShape(null)} aria-label="Done"><Check size={18} /></button>
    </div>
  );
  const spaceChip = (
    <span className={`space ${(sp.f.over && s.use === 'standing') || sp.f.hit ? 'warn' : ''}`} role="status">
      <Ruler size={15} />
      {s.use !== 'standing' ? <span><strong>{fmtM(sp.f.used / 1000)}</strong> long</span>
        : sp.f.over ? <span><strong>{fmtM(sp.f.used / 1000)}</strong> won't fit {fmtM(sp.f.axis / 1000)}</span>
        : <span><strong>{fmtM(sp.f.used / 1000)}</strong> of {fmtM(sp.f.axis / 1000)}<span className="hide-sm"> wall</span></span>}
      {sp.f.hit && <span className="space-hit">Overlaps a shape</span>}
    </span>
  );
  const viewsEl = (
    <div className="seg views">
      {[...(s.use === 'standing' ? [['room', 'Room']] : []), ['3d', '3D'], ['front', 'Front'], ['side', 'Side']].map(([id, l]) => {
        const I = { room: MapIcon, '3d': Box, front: Square, side: PanelLeft }[id];
        return <button key={id} className={view === id ? 'on' : ''} onClick={() => setView(id)} aria-label={l}><I size={15} /><span className="hide-sm">{l}</span></button>;
      })}
      <span className="vsep" />
      {view === 'room' ? (
        <>
          <button onClick={rotateRun} aria-label="Turn the pantry" title="Turn the pantry"><RotateCw size={16} /><span className="hide-sm">Turn</span></button>
          <button className={planTool === 'shape' ? 'on pink' : ''} onClick={() => { setPlanTool(planTool === 'shape' ? 'move' : 'shape'); setSelShape(null); }} aria-pressed={planTool === 'shape'} aria-label="Draw a shape" title="Draw something already in the room"><Shapes size={16} /><span className="hide-sm">Shape</span></button>
          <button onClick={() => setRoomEdit(true)} aria-label="Room size" title="Change the room size"><Ruler size={16} /><span className="hide-sm">{s.room.w / 1000} × {s.room.h / 1000} m</span></button>
        </>
      ) : (
        <button className={lines ? 'on' : ''} onClick={() => setLines(!lines)} aria-pressed={lines} aria-label="Lines"><DraftingCompass size={16} /><span className="hide-sm">Lines</span></button>
      )}
    </div>
  );
  const roomTools = (
    <span className="roomtools">
      <button className="pill" onClick={rotateRun} aria-label="Turn the pantry" title="Turn the pantry"><RotateCw size={16} /><span>Turn</span></button>
      <button className={`pill ${planTool === 'shape' ? 'on' : ''}`} onClick={() => { setPlanTool(planTool === 'shape' ? 'move' : 'shape'); setSelShape(null); }} aria-pressed={planTool === 'shape'} title="Draw something already in the room"><Shapes size={16} /><span>Shape</span></button>
      <button className="pill" onClick={() => setRoomEdit(true)} title="Change the room size"><MapIcon size={16} /><span>{s.room.w / 1000} × {s.room.h / 1000} m</span></button>
    </span>
  );
  const roomEditEl = (
    <AnimatePresence>
      {roomEdit && (
        <motion.div className="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRoomEdit(false)}>
          <motion.div className="modal-in room-card" initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }} onClick={(e) => e.stopPropagation()}>
            <button className="ic x" onClick={() => setRoomEdit(false)} aria-label="Close"><X size={18} /></button>
            <h2>Room size</h2>
            <p className="muted">Measure wall to wall.</p>
            <RoomInputs s={s} set={setRoom} onDone={() => setRoomEdit(false)} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  const overlays = (
    <>
      {roomEditEl}
      <AnimatePresence>
        {extrasOpen && <ExtrasPage s={s} set={set} back={() => setExtrasOpen(false)} next={toQuote} />}
      </AnimatePresence>
      <AnimatePresence>
        {quoting && (
          <motion.div className="loader" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Logo light /><span>Preparing your quote</span><span className="bar-load"><span /></span>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {viewer && (
          <motion.div className="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setViewer(null)}>
            <motion.div className="modal-in" initial={{ y: 30 }} animate={{ y: 0 }} exit={{ y: 30 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-3d"><ModuleViewer m={viewer} s={s} lines={lines} /></div>
              <div className="modal-info">
                <button className="ic x" onClick={() => setViewer(null)} aria-label="Close"><X size={18} /></button>
                <h2>{MODULES[viewer.type].name}</h2>
                <p className="muted">{`${(modW(viewer.type) / 1000).toFixed(2)} m wide`}{viewer.type === 'cart' ? `, ${(CART.top / 1000).toFixed(2)} m to the worktop` : MODULES[viewer.type].h ? `, ${(MODULES[viewer.type].h / 1000).toFixed(1)} m high` : ''}</p>
                <ul className="plist">{partsFor(viewer.type, s.kit, viewer, s.fridge, s.signs).map(([n, q]) => <li key={n}><span>{n}</span><span>{q}</span></li>)}</ul>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
  const selectFromPlan = (id) => { select(id); setAddAt(null); setSelShape(null); };

  if (wide) {
    const inspectorOpen = !!(selected || addAt || shapeSel);
    const secs = sectionsFor(s);
    const cur = secs.find((x) => x.id === s.section) || secs[0];
    const idx = secs.indexOf(cur);
    const nextSec = secs.at(idx + 1);
    return (
      <motion.div className="builder wide ws" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
        <header className="topbar">
          <div className="tb-left">
            <button className="tb-logo" onClick={() => set({ stage: 'welcome' })} aria-label="FoodCloud, back to the start page"><Logo /></button>
            <span className="tb-sep" />
            <label className="tb-name"><span className="sr">Pantry name</span><input value={s.name} maxLength={60} placeholder="Untitled pantry" onChange={(e) => set({ name: e.target.value })} /><Pencil size={14} /></label>
          </div>
          <div className="tb-right">
            <span className={`saved ${savedNote ? 'on' : ''}`} role="status"><Check size={14} /> Saved on this device</span>
            <ShareRow s={s} />
          </div>
        </header>
        <aside className="rail" aria-label="Your pantry">
          <div className="rail-in">
            <p className="rail-h">Your setup</p>
            <SetupPanel s={s} set={set} setChilled={setChilled} changeType={() => set({ stage: 'q', q: 1 })} />
            <p className="rail-h">Sections</p>
            <nav className="secnav" aria-label="Sections">
              {secs.map((x, i) => (
                <button key={x.id} className={`${x.id === cur.id ? 'on' : ''} ${s.visited.includes(x.id) && x.id !== cur.id ? 'done' : ''}`} aria-current={x.id === cur.id ? 'step' : undefined} onClick={() => goSection(x.id)}>
                  <span className="sn">{s.visited.includes(x.id) && x.id !== cur.id ? <Check size={13} /> : i + 1}</span>{x.title}
                </button>
              ))}
            </nav>
          </div>
          <div className="rail-foot">{restartEl}</div>
        </aside>
        <main className="stage">
          <div className="stage-body">
            <div className="canvas">
              <Scene captureRef={captureRef} lines={lines} canAdd={sp.canAdd} hidePlus inset={inspectorOpen ? 360 : 0} insetB={0} insetT={56} s={s} selectedId={selectedId}
                onSelect={(id) => { select(id); setAddAt(null); setSelShape(null); }} view={view === 'room' ? '3d' : view} glRef={glRef}
                addAt={addAt} onAdd={(side) => { setAddAt(side); select(null); setSelShape(null); }} menu={null} addMenu={null} />
            </div>
            {view === 'room' && (
              <RoomPlan s={s} set={set} selectedId={selectedId} onSelect={selectFromPlan}
                onAdd={(side) => { setAddAt(side); select(null); setSelShape(null); }} canAdd={sp.canAdd}
                tool={planTool} setTool={setPlanTool} selShape={selShape} setSelShape={(id) => { setSelShape(id); if (id) { select(null); setAddAt(null); } }}
                insets={{ t: 56, b: 0, r: inspectorOpen ? 360 : 0, side: 56 }} />
            )}
            <div className="stage-float tl">{viewsEl}</div>
            <div className="stage-float bl">{spaceChip}</div>
            {toast && <div className="stage-toast"><Toast t={toast} close={() => setToast(null)} /></div>}
            <AnimatePresence mode="wait">
              {inspectorOpen && (
                <motion.aside key={selected ? `m${selected.id}` : addAt ? `a${addAt}` : `s${selShape}`} className="inspector" aria-label="Selected item"
                  initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
                  {selected ? <ModuleMenu s={s} set={set} m={selected} close={() => select(null)} view={() => setViewer(selected)} remove={remove} />
                    : addAt ? <AddMenu s={s} set={set} side={addAt} close={() => setAddAt(null)} />
                    : (
                      <div className="menu">
                        <div className="menu-h"><Shapes size={18} /><strong>Shape in the room</strong><button className="ic" onClick={() => setSelShape(null)} aria-label="Close"><X size={16} /></button></div>
                        <p className="small muted">Mark anything already there: a pillar, a door swing, a table. The pantry turns red if it overlaps.</p>
                        {shapeTools}
                        <p className="small muted">{shapeSel.w} × {shapeSel.h} mm. Drag to move, pull a corner to resize.</p>
                      </div>
                    )}
                </motion.aside>
              )}
            </AnimatePresence>
          </div>
        </main>
        <aside className="wpanel" aria-label={cur.title}>
          <div className="panel-h">
            <p className="eyebrow pink">Step {idx + 1} of {secs.length}</p>
            <h2>{cur.title}</h2>
            <p className="small muted">{cur.hint}</p>
          </div>
          <div className="panel-body">
            <AnimatePresence mode="wait">
              <motion.div key={cur.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                {cur.id === 'room' && <RoomSection s={s} setRoom={setRoom} rotateRun={rotateRun} planTool={planTool} setPlanTool={setPlanTool} setSelShape={setSelShape} />}
                {cur.id === 'colour' && <StylePanel s={s} set={set} />}
                {cur.id === 'layout' && <LayoutPanel s={s} set={set} sum={sum} remove={remove} selectedId={selectedId} select={(id) => { select(id); setAddAt(null); setSelShape(null); }} />}
                {cur.id === 'fit' && <FittingsPanel s={s} set={set} />}
                {cur.id === 'extras' && <ExtrasList s={s} set={set} goTalk={goTalk} />}
                {cur.id === 'quote' && <QuotePanel s={s} set={set} goTalk={goTalk} />}
                {nextSec && <button className="link next-link" onClick={() => goSection(nextSec.id)}>Next: {nextSec.title} <ArrowRight size={16} /></button>}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="panel-foot">
            <AnimatePresence initial={false}>
              {partsOpen && (
                <motion.div className="parts" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}>
                  <table className="lines"><tbody>
                    {sum.lines.map((l, i) => <tr key={i}><td>{l.name}<span className="mm">{l.qty} × {euroExact(l.unit)}</span></td><td className="n">{euroExact(l.total)}</td></tr>)}
                    <tr className="sub"><td>Assembly and delivery, 15%</td><td className="n">{euroExact(sum.assembly)}</td></tr>
                  </tbody></table>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="price-row">
              <span className="price"><span className="small muted">Estimate</span><strong>{empty ? 'Add a module' : euroExact(sum.total)}</strong></span>
              <button className="link sm" onClick={() => setPartsOpen(!partsOpen)} aria-expanded={partsOpen}>Parts and cost ({sum.lines.length}) {partsOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</button>
            </div>
            {cur.id === 'quote'
              ? <button className="btn big full" onClick={download} disabled={!dlReady || empty}><Download size={20} /> Download quote</button>
              : <button className="btn big full" onClick={() => goSection('quote')} disabled={empty}>Review quote <ArrowRight size={20} /></button>}
            {dlMsg && cur.id === 'quote' && <p className="small muted" role="status">{dlMsg}</p>}
          </div>
        </aside>
        {overlays}
      </motion.div>
    );
  }

  // Phones: full-screen view, top bar, one docked bottom panel at a time, app bar at the bottom
  const shapeSheet = shapeSel ? (
    <motion.aside key={`s${selShape}`} className="side sheet bay" aria-label="Shape" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
      <div className="menu">
        <div className="menu-h"><Shapes size={18} /><strong>Shape in the room</strong><button className="ic" onClick={() => setSelShape(null)} aria-label="Close"><X size={16} /></button></div>
        {shapeTools}
        <p className="small muted">{shapeSel.w} × {shapeSel.h} mm. Drag to move, pull a corner to resize.</p>
      </div>
    </motion.aside>
  ) : null;
  const sheet = tab ? sideEl : bayMenu || shapeSheet;
  return (
    <motion.div className="builder" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
      <div className="canvas">
        <Scene captureRef={captureRef} lines={lines} canAdd={sp.canAdd} hidePlus inset={0} insetB={bottomH} insetT={64} s={s} selectedId={selectedId} onSelect={(id) => { select(id); setAddAt(null); if (id) { setTab(null); setSelShape(null); } }} view={view === 'room' ? '3d' : view} glRef={glRef}
          addAt={addAt} onAdd={(side) => { setAddAt(side); select(null); setTab(null); }} menu={null} addMenu={null} />
      </div>
      {view === 'room' && (
        <RoomPlan s={s} set={set} selectedId={selectedId} onSelect={(id) => { selectFromPlan(id); if (id) setTab(null); }}
          onAdd={(side) => { setAddAt(side); select(null); setTab(null); setSelShape(null); }} canAdd={sp.canAdd}
          tool={planTool} setTool={setPlanTool} selShape={selShape} setSelShape={(id) => { setSelShape(id); if (id) { select(null); setAddAt(null); setTab(null); } }}
          insets={{ t: 60, b: bottomH, r: 0, side: 46 }} />
      )}

      <div className="ov topbar-m">
        <div className="tm-row">
          <Logo />
          {spaceChip}
          <span className="tm-right">
            <button className="cost" onClick={toQuote} disabled={empty} title={empty ? 'Add a module to get a quote' : 'See the quote'}>
              <span className="cost-ic"><Euro size={16} /></span>
              <span className="cost-t"><span className="cost-l">Estimate</span><strong>{empty ? 'Add a module' : euroExact(sum.total)}</strong></span>
            </button>
          </span>
        </div>
      </div>

      <div ref={bottomRef} className={`ov bottom ${sheet ? 'docked' : ''}`}>
        <AnimatePresence mode="wait">{sheet}</AnimatePresence>
        {toast && <Toast t={toast} close={() => setToast(null)} />}
        {!sheet && viewsEl}
        <nav className="appbar" aria-label="Builder">
          {[['setup', 'Setup', SlidersHorizontal], ...sectionsFor(s).map((x) => [x.id, x.title, { room: MapIcon, colour: Palette, layout: LayoutGrid, fit: Lightbulb, extras: ShoppingBag, quote: FileText }[x.id]])].map(([id, l, I]) => (
            <button key={id} className={tab === id ? 'on' : ''} disabled={id === 'quote' && empty} onClick={() => { if (id === 'quote') { toQuote(); return; } const open = tab !== id; setTab(open ? id : null); if (open && id !== 'setup') goSection(id); else { select(null); setAddAt(null); setSelShape(null); } }}>
              <I size={21} strokeWidth={1.8} /><span>{l}</span>
            </button>
          ))}
        </nav>
      </div>
      {overlays}
    </motion.div>
  );
}
