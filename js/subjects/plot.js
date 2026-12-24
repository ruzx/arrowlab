// Draws voltammograms as SVG and handles "tap on the curve". Colours come from the game's style.css.
const NS = 'http://www.w3.org/2000/svg';
const W = 380, H = 264, L = 46, Rr = 12, T = 14, B = 42;
export const s = (tag, at = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); for (const c of kids) e.append(c); return e; };
const num = (v, d) => v.toFixed(d).replace('-', '−').replace(/^−(0(\.0+)?)$/, '$1');
export const volt = v => num(v, 3) + ' V';
function ticks(lo, hi, want) {
  const raw = (hi - lo) / want, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(m => m * p).find(x => x >= raw);
  const out = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return { out, d: Math.max(0, -Math.floor(Math.log10(st) + 1e-9)) };
}
/** curves: [{E, i, turn, cls?, label?}]; opts: {ylab, marks:[{E,i,text}], ref (dashed curve), arrows, yr:[lo,hi], alt} */
export function plot(curves, o = {}) {
  const all = [...curves, ...(o.ref ? [o.ref] : [])];
  let x0 = Infinity, x1 = -Infinity, y0 = 0, y1 = 0;
  for (const c of all) for (let k = 0; k < c.E.length; k++) { x0 = Math.min(x0, c.E[k]); x1 = Math.max(x1, c.E[k]); y0 = Math.min(y0, c.i[k]); y1 = Math.max(y1, c.i[k]); }
  const pad = (y1 - y0) * 0.1 || 1; y0 -= y0 < 0 ? pad : 0; y1 += pad;
  if (o.yr) [y0, y1] = o.yr;
  if (o.xr) [x0, x1] = o.xr;
  const X = e => L + (e - x0) / (x1 - x0) * (W - L - Rr), Y = i => T + (y1 - i) / (y1 - y0) * (H - T - B);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vg', role: 'img', 'aria-label': o.alt || (o.xlab != null ? `${o.ylab} against ${o.xlab}` : 'Voltammogram: current against potential') });
  const tx = ticks(x0, x1, 5), ty = ticks(y0, y1, 4);
  for (const v of tx.out) svg.append(s('line', { x1: X(v), x2: X(v), y1: T, y2: H - B, class: 'grid' }), s('text', { x: X(v), y: H - B + 15, 'text-anchor': 'middle' }, num(v, tx.d)));
  for (const v of ty.out) svg.append(s('line', { x1: L, x2: W - Rr, y1: Y(v), y2: Y(v), class: v === 0 ? 'zero' : 'grid' }), s('text', { x: L - 5, y: Y(v) + 4, 'text-anchor': 'end' }, num(v, ty.d)));
  svg.append(s('text', { x: (L + W - Rr) / 2, y: H - 8, 'text-anchor': 'middle', class: 'axl' }, o.xlab || 'E / V vs Ag/AgCl'),
    s('text', { x: 11, y: (T + H - B) / 2, 'text-anchor': 'middle', transform: `rotate(-90 11 ${(T + H - B) / 2})`, class: 'axl' }, o.ylab || 'i / µA'));
  const path = c => { let d = ''; const st = Math.max(1, Math.floor(c.E.length / 700)); for (let k = 0; k < c.E.length; k += st) d += (k ? 'L' : 'M') + X(c.E[k]).toFixed(1) + ' ' + Y(c.i[k]).toFixed(1); return d; };
  if (o.ref) svg.append(s('path', { d: path(o.ref), class: 'curve ref' }));
  curves.forEach((c, k) => {
    if (c.cls === 'dots') { c.E.forEach((e, j) => svg.append(s('circle', { cx: X(e), cy: Y(c.i[j]), r: 4.5, class: 'dirhead' }))); return; }
    svg.append(s('path', { d: path(c), class: 'curve ' + (c.cls || ''), style: curves.length > 1 && !curves.some(q => q.cls) ? `opacity:${0.4 + 0.6 * (k + 1) / curves.length}` : '' }));
    if (c.turn && o.arrows !== false && k === curves.length - 1) for (const q of [Math.round(c.turn * 0.22), Math.round(c.turn * 1.25)]) {     // scan direction
      const st = Math.round(c.turn / 60), ax = X(c.E[q]), ay = Y(c.i[q]), an = Math.atan2(Y(c.i[q + st]) - Y(c.i[q - st]), X(c.E[q + st]) - X(c.E[q - st])) * 180 / Math.PI;
      svg.append(s('path', { d: 'M-6 -5L6 0L-6 5Z', class: 'dirhead', transform: `translate(${ax} ${ay}) rotate(${an})` }));
    }
    if (c.label) { const m = c.i.indexOf(Math.max(...c.i)); svg.append(s('text', { x: X(c.E[m]) + 8, y: Y(c.i[m]) + 3, class: 'clab' }, c.label)); }
  });
  const layer = s('g'); svg.append(layer);
  const mark = (E, i, text, cls = '', below = false, side = '') => {
    const g = s('g', { class: 'mk ' + cls });
    if (i == null) g.append(s('line', { x1: X(E), x2: X(E), y1: T, y2: H - B }));
    const px = X(E), py = i == null ? T + 12 : Y(i);
    if (i != null) g.append(s('circle', { cx: px, cy: py, r: 6 }));
    if (text) { const end = side ? side === 'l' : px > W * 0.62; const ty2 = i == null ? (below ? H - B - 8 : T + 10) : Math.max(T + 9, Math.min(H - B - 5, py + (below ? 19 : -11))); g.append(s('text', { x: px + (end ? -9 : 9), y: ty2, 'text-anchor': end ? 'end' : 'start' }, text)); }
    layer.append(g); return g;
  };
  for (const m of o.marks || []) mark(m.E, m.i ?? null, m.text, m.cls || '', m.below ?? (m.i < 0), m.side);
  const at = ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: p.x, y: p.y, E: Math.max(x0, Math.min(x1, x0 + (p.x - L) / (W - L - Rr) * (x1 - x0))) }; };
  return { svg, X, Y, mark, at, x0, x1 };
}

/** Hammett plot: {pts: [[group, σ, log(k/kH)]], line: [[σ, y], ...], yr?} (src/reagents.json questions) */
export function hammett(q) {
  const ys = [...q.pts.map(p => p[2]), ...q.line.map(p => p[1])], lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.15 || 1;
  const rises = x => { const k = Math.max(1, q.line.findIndex(p => p[0] >= x)); return q.line[k][1] > q.line[k - 1][1]; };      // keep the label off the line
  return plot([{ E: q.line.map(p => p[0]), i: q.line.map(p => p[1]) }], { xlab: 'σ', ylab: 'log(k / kH)', xr: [-0.5, 1], yr: q.yr || [lo - pad, hi + pad],
    marks: q.pts.map(([text, E, i]) => ({ E, i, text, below: rises(E), side: 'r' })), alt: 'Hammett plot. ' + q.pts.map(p => `${p[0]}: σ ${p[1]}, log(k/kH) ${p[2]}`).join('; ') }).svg;
}

/** Potential against time: the triangle of a CV, or the staircase with pulses of a DPV. */
export function program(kind) {
  const svg = s('svg', { viewBox: '0 0 380 150', class: 'vg', role: 'img', 'aria-label': kind === 'cv' ? 'Potential rises steadily, turns, and falls back' : 'Potential rises in small steps, with a short pulse on each step; current is sampled before and at the end of each pulse' });
  svg.append(s('text', { x: 14, y: 70, class: 'axl', transform: 'rotate(-90 14 70)', 'text-anchor': 'middle' }, 'potential'), s('text', { x: 205, y: 144, class: 'axl', 'text-anchor': 'middle' }, 'time'), s('path', { d: 'M30 10V125H370', class: 'zero', fill: 'none' }));
  if (kind === 'cv') svg.append(s('path', { d: 'M40 112L200 28L360 112', class: 'curve' }), s('text', { x: 200, y: 20, 'text-anchor': 'middle' }, 'the scan turns here'), s('text', { x: 88, y: 62, 'text-anchor': 'middle' }, 'forward'), s('text', { x: 312, y: 62, 'text-anchor': 'middle' }, 'back'));
  else {
    let d = 'M40 112', y = 112, x = 40;
    for (let k = 0; k < 4; k++) { d += `H${x + 48}V${y - 42}H${x + 72}V${y - 12}`; if (k === 1) svg.append(s('circle', { cx: x + 44, cy: y, r: 4.5, class: 'dirhead' }), s('text', { x: x + 40, y: y + 17, 'text-anchor': 'middle' }, '① before'), s('circle', { cx: x + 68, cy: y - 42, r: 4.5, class: 'dirhead' }), s('text', { x: x + 66, y: y - 51, 'text-anchor': 'middle' }, '② end of pulse')); x += 72; y -= 12; }
    svg.append(s('path', { d: d + 'H365', class: 'curve' }));
  }
  return svg;
}
