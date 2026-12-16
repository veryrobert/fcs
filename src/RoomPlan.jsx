import React, { useEffect, useRef, useState } from 'react';
import { MODULES } from './data.js';
import { planRects, runBox, fit, keepRun, snap } from './model.js';

// Room plan: the room as a 100 mm grid, the pantry run placed in it, and shapes for
// anything already in the room. Same look as the floor plan tool. All sizes in mm.

const GRID = 100;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const SHORT = { high: 'High', low: 'Low', counter: 'Counter', fridge: 'Fridge', drawer: 'Drawers', gap: 'Gap', cart: 'Cart', table: 'Table', vanrack: 'Racking', vanfridge: 'Fridge' };
const FILL = { high: '#dde8f7', low: '#e6eefa', counter: '#eef3fb', fridge: '#ffffff', drawer: '#e6eefa', gap: '#ffffff', cart: '#fde8f1', table: '#fde8f1', vanrack: '#dde8f7', vanfridge: '#ffffff' };

export default function RoomPlan({ s, set, selectedId, onSelect, onAdd, canAdd, tool, setTool, selShape, setSelShape, insets }) {
  const svg = useRef(null);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [draft, setDraft] = useState(null);   // {run} or {shapes} while a finger is down
  const drag = useRef(null);
  // Fit to the box the plan sits in (the whole screen on phones, the stage on desktop)
  useEffect(() => {
    const el = svg.current; if (!el) return undefined;
    const f = () => { const r = el.getBoundingClientRect(); if (r.width && r.height) setSize({ w: r.width, h: r.height }); };
    f();
    const ro = new ResizeObserver(f); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const room = s.room;
  const run = draft?.run || s.run;
  const shapes = draft?.shapes || s.shapes;
  const view = { ...s, run, shapes };
  const rects = planRects(view);
  const box = runBox(view);
  const f = fit(view);

  // Fit the room into the space left by the top bar, bottom bar and any side panel
  const side = insets.side ?? 24;
  const top = insets.t + 24, bottom = insets.b + 24, left = side, right = insets.r + side;
  const scale = Math.max(0.001, Math.min((size.w - left - right) / room.w, (size.h - top - bottom) / room.h));
  const mmPx = 1 / scale;
  const x0 = -(left + (size.w - left - right - room.w * scale) / 2) * mmPx;
  const y0 = -(top + (size.h - top - bottom - room.h * scale) / 2) * mmPx;
  const px = (n) => n * mmPx;

  const toPlan = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  };

  // ---- pointer handling ----
  const down = (e) => {
    const p = toPlan(e);
    svg.current.setPointerCapture(e.pointerId);
    const t = e.target.closest('[data-kind]');
    const kind = t?.dataset.kind;
    if (kind === 'plus') { drag.current = { type: 'plus', side: t.dataset.side }; return; }
    if (kind === 'corner') { drag.current = { type: 'resize', id: +t.dataset.id, corner: t.dataset.corner, start: p, orig: shapes.find((q) => q.id === +t.dataset.id) }; return; }
    if (kind === 'shape') { const id = +t.dataset.id; drag.current = { type: 'shape', id, start: p, orig: shapes.find((q) => q.id === id), moved: false }; return; }
    if (kind === 'module') { drag.current = { type: 'run', id: t.dataset.id, start: p, orig: s.run, moved: false }; return; }
    drag.current = tool === 'shape' ? { type: 'draw', x0: p.x, y0: p.y, x1: p.x, y1: p.y, moved: false } : { type: 'empty' };
  };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const p = toPlan(e);
    if (d.start && Math.hypot(p.x - d.start.x, p.y - d.start.y) > 8 * mmPx) d.moved = true;
    if (d.type === 'run' && d.moved) {
      setDraft({ run: keepRun(s, { ...d.orig, x: snap(d.orig.x + p.x - d.start.x), y: snap(d.orig.y + p.y - d.start.y) }) });
    } else if (d.type === 'shape' && d.moved) {
      const o = d.orig;
      const q = { ...o, x: clamp(snap(o.x + p.x - d.start.x), 0, room.w - o.w), y: clamp(snap(o.y + p.y - d.start.y), 0, room.h - o.h) };
      setDraft({ shapes: s.shapes.map((x) => (x.id === o.id ? q : x)) });
    } else if (d.type === 'resize') {
      const o = d.orig, c = d.corner, q = { ...o };
      const dx = p.x - d.start.x, dy = p.y - d.start.y;
      if (c.includes('w')) { q.x = clamp(snap(o.x + dx), 0, o.x + o.w - GRID); q.w = o.x + o.w - q.x; }
      if (c.includes('e')) q.w = clamp(snap(o.x + o.w + dx), o.x + GRID, room.w) - o.x;
      if (c.includes('n')) { q.y = clamp(snap(o.y + dy), 0, o.y + o.h - GRID); q.h = o.y + o.h - q.y; }
      if (c.includes('s')) q.h = clamp(snap(o.y + o.h + dy), o.y + GRID, room.h) - o.y;
      setDraft({ shapes: s.shapes.map((x) => (x.id === o.id ? q : x)) });
    } else if (d.type === 'draw') {
      d.x1 = p.x; d.y1 = p.y;
      if (Math.hypot(p.x - d.x0, p.y - d.y0) > 10 * mmPx) d.moved = true;
      setDraft({ drawing: drawRect(d) });
    }
  };
  const up = () => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    if (d.type === 'plus') onAdd(d.side);
    else if (d.type === 'run') { if (d.moved && draft?.run) set({ run: draft.run }); else { setSelShape(null); onSelect(d.id); } }
    else if (d.type === 'shape') { if (d.moved && draft?.shapes) set({ shapes: draft.shapes }); onSelect(null); setSelShape(d.id); }
    else if (d.type === 'resize') { if (draft?.shapes) set({ shapes: draft.shapes }); }
    else if (d.type === 'draw') {
      if (d.moved) { const r = drawRect(d); const id = Date.now(); set({ shapes: [...s.shapes, { id, kind: 'rect', ...r }] }); setSelShape(id); setTool('move'); }
      else { onSelect(null); setSelShape(null); }
    } else { onSelect(null); setSelShape(null); }
    setDraft(null);
  };
  function drawRect(d) {
    const xa = snap(clamp(Math.min(d.x0, d.x1), 0, room.w)), xb = snap(clamp(Math.max(d.x0, d.x1), 0, room.w));
    const ya = snap(clamp(Math.min(d.y0, d.y1), 0, room.h)), yb = snap(clamp(Math.max(d.y0, d.y1), 0, room.h));
    return { x: xa, y: ya, w: Math.max(GRID, xb - xa), h: Math.max(GRID, yb - ya) };
  }

  // ---- drawing ----
  const grid = [];
  for (let x = GRID; x < room.w; x += GRID) grid.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={room.h} stroke="#0b4fae" strokeOpacity={x % 1000 ? 0.1 : 0.22} strokeWidth={px(1)} />);
  for (let y = GRID; y < room.h; y += GRID) grid.push(<line key={`y${y}`} x1={0} y1={y} x2={room.w} y2={y} stroke="#0b4fae" strokeOpacity={y % 1000 ? 0.1 : 0.22} strokeWidth={px(1)} />);

  const bad = f.over || f.hit;
  const runCol = bad ? '#d7261e' : '#0b4fae';
  // the front edge of the run, where people stand
  const front = {
    0: [box.x, box.y + box.h, box.x + box.w, box.y + box.h],
    180: [box.x, box.y, box.x + box.w, box.y],
    90: [box.x, box.y, box.x, box.y + box.h],
    270: [box.x + box.w, box.y, box.x + box.w, box.y + box.h],
  }[run.rot];
  // + buttons beyond each end of the run (left = first module)
  const gapPx = px(30);
  const ends = {
    0: { left: [box.x - gapPx, box.y + box.h / 2], right: [box.x + box.w + gapPx, box.y + box.h / 2] },
    180: { left: [box.x + box.w + gapPx, box.y + box.h / 2], right: [box.x - gapPx, box.y + box.h / 2] },
    90: { left: [box.x + box.w / 2, box.y - gapPx], right: [box.x + box.w / 2, box.y + box.h + gapPx] },
    270: { left: [box.x + box.w / 2, box.y + box.h + gapPx], right: [box.x + box.w / 2, box.y - gapPx] },
  }[run.rot];
  const vertical = run.rot % 180 !== 0;

  const corners = (b, id) => ['nw', 'ne', 'se', 'sw'].map((c) => {
    const cx = c.includes('w') ? b.x : b.x + b.w, cy = c.includes('n') ? b.y : b.y + b.h;
    return (
      <g key={c}>
        <circle cx={cx} cy={cy} r={px(7)} fill="#fff" stroke="#f26ca7" strokeWidth={px(1.2)} />
        <circle data-kind="corner" data-id={id} data-corner={c} cx={cx} cy={cy} r={px(22)} fill="transparent" />
      </g>
    );
  });

  return (
    <svg ref={svg} className="roomplan" viewBox={`${x0} ${y0} ${size.w * mmPx} ${size.h * mmPx}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={`Room plan, ${room.w / 1000} by ${room.h / 1000} metres, with the pantry run`}>
      <defs>
        <pattern id="stripes" patternUnits="userSpaceOnUse" width={px(7)} height={px(7)} patternTransform="rotate(45)">
          <rect width={px(7)} height={px(7)} fill="#fde8f1" />
          <line x1="0" y1="0" x2="0" y2={px(7)} stroke="#f26ca7" strokeOpacity=".55" strokeWidth={px(1.5)} />
        </pattern>
      </defs>
      <rect x={0} y={0} width={room.w} height={room.h} fill="#fff" />
      {grid}
      <rect x={0} y={0} width={room.w} height={room.h} fill="none" stroke="#0b4fae" strokeOpacity=".45" strokeWidth={px(1.5)} />

      {shapes.map((q) => {
        const on = q.id === selShape;
        const look = { fill: 'url(#stripes)', stroke: '#f26ca7', strokeOpacity: on ? 1 : 0.6, strokeWidth: px(1) };
        const el = q.kind === 'circle' ? <ellipse cx={q.x + q.w / 2} cy={q.y + q.h / 2} rx={q.w / 2} ry={q.h / 2} {...look} />
          : q.kind === 'triangle' ? <polygon points={`${q.x + q.w / 2},${q.y} ${q.x + q.w},${q.y + q.h} ${q.x},${q.y + q.h}`} {...look} />
          : <rect x={q.x} y={q.y} width={q.w} height={q.h} rx={px(4)} {...look} />;
        return (
          <g key={q.id}>
            <rect data-kind="shape" data-id={q.id} x={q.x} y={q.y} width={q.w} height={q.h} fill="transparent" />
            <g pointerEvents="none">{el}</g>
            {on && <text x={q.x + q.w / 2} y={q.y - px(10)} fontSize={px(12)} textAnchor="middle" fill="#f26ca7" fontFamily="Poppins, sans-serif">{q.w} × {q.h} mm</text>}
            {on && corners(q, q.id)}
          </g>
        );
      })}

      {/* the pantry run */}
      {rects.map(({ m, x, y, w, h }) => {
        const on = m.id === selectedId;
        const fs = Math.min(px(12), (vertical ? h : w) / 6);
        return (
          <g key={m.id}>
            <rect data-kind="module" data-id={m.id} x={x} y={y} width={w} height={h} rx={px(3)}
              fill={on ? '#0b4fae' : FILL[m.type]} fillOpacity={on ? 0.22 : 1} stroke={runCol} strokeOpacity={on ? 1 : 0.7}
              strokeWidth={px(on ? 2 : 1)} strokeDasharray={m.type === 'gap' ? `${px(5)} ${px(4)}` : undefined} style={{ cursor: 'grab' }} />
            <text x={x + w / 2} y={y + h / 2} fontSize={fs} textAnchor="middle" dominantBaseline="central" fill="#13233f" fontFamily="Poppins, sans-serif" pointerEvents="none"
              transform={vertical ? `rotate(-90 ${x + w / 2} ${y + h / 2})` : undefined}>{SHORT[m.type]}</text>
          </g>
        );
      })}
      {rects.length > 0 && <line x1={front[0]} y1={front[1]} x2={front[2]} y2={front[3]} stroke="#f26ca7" strokeWidth={px(3)} strokeLinecap="round" pointerEvents="none" />}
      {rects.length > 0 && <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke={runCol} strokeWidth={px(bad ? 2 : 1)} pointerEvents="none" />}

      {canAdd && rects.length > 0 && Object.entries(ends).map(([side, [cx, cy]]) => (
        <g key={side} data-kind="plus" data-side={side} style={{ cursor: 'pointer' }} role="button" aria-label={`Add a module on the ${side}`}>
          <circle cx={cx} cy={cy} r={px(22)} fill="transparent" />
          <circle cx={cx} cy={cy} r={px(15)} fill="#fff" stroke="#0b4fae" strokeOpacity=".25" strokeWidth={px(1)} />
          <path d={`M${cx - px(6)} ${cy}H${cx + px(6)}M${cx} ${cy - px(6)}V${cy + px(6)}`} stroke="#0b4fae" strokeWidth={px(2)} strokeLinecap="round" />
        </g>
      ))}

      {draft?.drawing && (
        <rect x={draft.drawing.x} y={draft.drawing.y} width={draft.drawing.w} height={draft.drawing.h} fill="#f26ca7" fillOpacity=".12" stroke="#f26ca7" strokeDasharray={`${px(6)} ${px(5)}`} strokeWidth={px(1)} />
      )}

      {/* room size along two walls */}
      <text x={room.w / 2} y={-px(10)} fontSize={px(12)} textAnchor="middle" fill="#5d6b82" fontFamily="Poppins, sans-serif">{(room.w / 1000).toFixed(1)} m</text>
      <text x={-px(10)} y={room.h / 2} fontSize={px(12)} textAnchor="middle" fill="#5d6b82" fontFamily="Poppins, sans-serif" transform={`rotate(-90 ${-px(10)} ${room.h / 2})`}>{(room.h / 1000).toFixed(1)} m</text>
    </svg>
  );
}
