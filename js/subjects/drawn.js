// Pictures and question types for inorganic chemistry: electrons in d orbitals, and steps to put in order.
import { el, button, shuffle } from '../core/dom.js';
import { confidenceRow, finish, askSure } from '../games/confirm.js';
import { s } from './plot.js';
import { t } from '../strings.js';

export const GEO = { oct: { low: 3, names: ['t₂g', 'eg'] }, tet: { low: 2, names: ['e', 't₂'] } };
/** electrons in each of the five d orbitals (lower set first). strong: pair up below before using the upper set */
export function ground(n, geo = 'oct', strong = false) {
  const o = [0, 0, 0, 0, 0], low = GEO[geo].low, sets = strong ? [[0, low], [0, low], [low, 5], [low, 5]] : [[0, 5], [0, 5]];
  for (const [a, b] of sets) for (let k = a; k < b && n > 0; k++, n--) o[k]++;
  return o;
}
export const unpaired = o => o.filter(x => x === 1).length;
const sum = o => o.reduce((a, b) => a + b, 0), key = (o, geo) => [o.slice(0, GEO[geo].low), o.slice(GEO[geo].low)].map(a => [...a].sort().join('')).join('|');
export const same = (a, b, geo) => key(a, geo) === key(b, geo);
/** what is wrong with this filling: 'pair' (paired although an equal orbital is empty), 'spin' (the other spin state) or 'level' */
export function fault(o, n, geo, strong) {
  const L = GEO[geo].low; if (same(o, ground(n, geo, !strong), geo)) return 'spin';
  return [o.slice(0, L), o.slice(L)].some(a => a.includes(2) && a.includes(0)) ? 'pair' : 'level';
}

const arrow = (x, y, up) => { const d = up ? -1 : 1, m = y + 13 * d; return s('path', { d: `M${x} ${y - 13 * d}V${m}M${x - 5} ${m - 7 * d}L${x} ${m}L${x + 5} ${m - 7 * d}`, class: 'spin' }); };
const words = c => t(['fillEmpty', 'fillOne', 'fillPair'][c]);
/** one or two level diagrams side by side: {o: electrons, geo, gap, title} */
export function levels(...D) {
  const W = 380, H = 226, w = W / D.length, sw = D.length > 1 ? 44 : 66, svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vg', role: 'img' }), slots = [];
  svg.setAttribute('aria-label', D.map(d => `${d.title ? d.title + ': ' : ''}${GEO[d.geo || 'oct'].names.map((n, k) => { const L = GEO[d.geo || 'oct'].low; return n + ' ' + sum(k ? d.o.slice(L) : d.o.slice(0, L)); }).join(', ')}`).join('; '));
  D.forEach((d, j) => {
    const G = GEO[d.geo || 'oct'], gap = d.gap || 90, mid = j * w + w / 2 + 10, y0 = 190, y1 = y0 - gap;
    if (d.title) svg.append(s('text', { x: j * w + w / 2, y: 16, 'text-anchor': 'middle', class: 'axl' }, d.title));
    [[y0, 0, G.low], [y1, G.low, 5]].forEach(([y, a, b], k) => {
      svg.append(s('text', { x: j * w + 4, y: y + 4, class: 'axl' }, G.names[k]));
      for (let i = a; i < b; i++) { const x = mid + (i - a - (b - a - 1) / 2) * sw, g = s('g', { class: 'orb' }, s('rect', { x: x - sw / 2 + 2, y: y - 40, width: sw - 4, height: 50, rx: 8, class: 'orbhit' }), s('path', { d: `M${x - sw / 2 + 6} ${y}H${x + sw / 2 - 6}`, class: 'orbline' })), e = s('g'); g.append(e); svg.append(g);
        const put = c => { e.replaceChildren(...(c === 1 ? [arrow(x, y - 18, true)] : c === 2 ? [arrow(x - 8, y - 18, true), arrow(x + 8, y - 18, false)] : [])); }; put(d.o[i]); slots.push({ g, put, set: G.names[k] }); }
    });
  });
  return { svg, slots };
}
/** a row of boxes that add up: [[label, electrons], ...] */
export function blocks(list, total) {
  const W = 380, n = list.length, w = (W - 8) / n, svg = s('svg', { viewBox: `0 0 ${W} 120`, class: 'vg', role: 'img', 'aria-label': list.map(([a, k]) => `${a}: ${k}`).join(', ') + '. ' + total });
  list.forEach(([a, k], i) => svg.append(s('rect', { x: 4 + i * w + 2, y: 14, width: w - 4, height: 54, rx: 8, class: 'blk' }), s('text', { x: 4 + (i + 0.5) * w, y: 36, 'text-anchor': 'middle', class: 'axl' }, a), s('text', { x: 4 + (i + 0.5) * w, y: 57, 'text-anchor': 'middle', class: 'axl num' }, k)));
  svg.append(s('text', { x: W / 2, y: 100, 'text-anchor': 'middle', class: 'axl num' }, total)); return svg;
}
/** a catalytic cycle: species around a ring, arrows numbered 1, 2, 3 ... clockwise from the top */
export function cycle(names, middle = '') {
  const W = 380, H = 250, cx = 190, cy = 125, rx = 118, ry = 92, n = names.length, svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'vg', role: 'img', 'aria-label': names.map((x, k) => `${k + 1}. ${x}`).join(', ') });
  const P = a => [cx + rx * Math.sin(a), cy - ry * Math.cos(a)], st = 2 * Math.PI / n;
  for (let k = 0; k < n; k++) {
    const pts = Array.from({ length: 13 }, (_, i) => P(st * (k + 0.29 + 0.42 * i / 12))), [x, y] = pts[12], [u, v] = pts[11], a = Math.atan2(y - v, x - u), h = d => `L${x - 9 * Math.cos(a + d)} ${y - 9 * Math.sin(a + d)}`, [nx, ny] = P(st * (k + 0.5)), q = [cx + (nx - cx) * 0.78, cy + (ny - cy) * 0.78];
    svg.append(s('path', { d: 'M' + pts.map(p => p.map(z => z.toFixed(1)).join(' ')).join('L'), class: 'curve' }), s('path', { d: `M${x} ${y}${h(0.45)}${h(-0.45)}Z`, class: 'dirhead' }), s('text', { x: q[0], y: q[1] + 4, 'text-anchor': 'middle', class: 'axl num' }, k + 1));
  }
  names.forEach((x, k) => { const [a, b] = P(st * k); svg.append(s('text', { x: a, y: b + 5, 'text-anchor': 'middle', class: 'axl' }, x)); });
  if (middle) svg.append(s('text', { x: cx, y: cy + 4, 'text-anchor': 'middle' }, middle));
  return svg;
}

const box = svg => { const b = el('div', 'stage-mol'); b.append(svg); return b; };
const live = () => { const fb = el('div', 'say'); fb.setAttribute('aria-live', 'polite'); return fb; };

/** tap the orbitals until all electrons are in. q: {prompt, cond, n, geo, strong, explain, why: {pair, spin, level}} */
export function runFill(host, q) {
  return new Promise(resolve => {
    const o = [0, 0, 0, 0, 0], geo = q.geo || 'oct', D = levels({ o, geo, gap: q.gap }), read = el('p', 'read center'), fb = live(); let over = false;
    const conf = confidenceRow(submit), go = button(t('check'), 'btn primary', () => submit(2)), goRow = el('div', 'row mid dock', go);
    D.svg.setAttribute('role', 'group'); D.svg.classList.add('fill');
    const paint = () => { D.slots.forEach((x, k) => { x.put(o[k]); x.g.setAttribute('aria-label', `${x.set}: ${words(o[k])}`); }); const c = sum(o); read.textContent = t('fillCount', { k: c, n: q.n }); conf.hidden = c !== q.n || !askSure(); goRow.hidden = c !== q.n || askSure(); };
    D.slots.forEach((x, k) => {
      const tap = () => { if (over) return; o[k] = (o[k] + 1) % 3; paint(); };
      x.g.setAttribute('tabindex', '0'); x.g.setAttribute('role', 'button'); x.g.addEventListener('click', tap);
      x.g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tap(); } });
    });
    host.replaceChildren(el('h2', 'q', q.prompt), ...(q.cond ? [el('p', 'cond', q.cond)] : []), box(D.svg), read, el('p', 'meta center', t('fillHelp')), conf, goRow, fb); paint();
    function submit(cf) {
      over = true; conf.hidden = true; goRow.hidden = true; D.svg.classList.remove('fill'); D.slots.forEach(x => x.g.removeAttribute('tabindex'));
      const right = ground(q.n, geo, q.strong), ok = same(o, right, geo), say = { pair: 'Orbitals of the same height take one electron each before any pair forms. ', spin: q.strong ? 'This is the high-spin filling. ' : 'This is the low-spin filling. ', level: 'Fill the lower orbitals first. ' };
      finish(fb, ok, cf, [(ok ? '' : say[fault(o, q.n, geo, q.strong)]) + q.explain], resolve);
      if (!ok) fb.insertBefore(box(levels({ o: right, geo, gap: q.gap }).svg), fb.lastChild);
    }
  });
}

/** tap text cards in the right order. q: {prompt, cond, steps: [text in order], explain} */
export function runSteps(host, q) {
  return new Promise(resolve => {
    let cards = shuffle(q.steps.map((x, i) => ({ x, i }))); if (cards.every((c, k) => c.i === k)) cards = [...cards.slice(1), cards[0]];
    const picked = [], fb = live(), conf = confidenceRow(submit), list = el('div', 'opts order steps'), reset = button(t('orderReset'), 'btn ghost', () => { picked.length = 0; paint(); });
    for (const c of cards) { c.num = el('span', 'ordnum'); c.b = button('', 'opt', () => { const k = picked.indexOf(c); if (k >= 0) picked.splice(k, 1); else picked.push(c); paint(); }); c.b.append(c.num, c.x); list.append(c.b); }
    host.replaceChildren(el('h2', 'q', q.prompt), ...(q.cond ? [el('p', 'cond', q.cond)] : []), el('p', 'meta', t('stepsHelp')), list, el('div', 'row', reset), conf, fb); paint();
    function paint() {
      for (const c of cards) { const k = picked.indexOf(c); c.num.textContent = k >= 0 ? String(k + 1) : ''; c.b.classList.toggle('picked', k >= 0); c.b.setAttribute('aria-pressed', k >= 0); }
      conf.hidden = picked.length !== cards.length || !askSure(); if (picked.length === cards.length && !askSure()) submit(2);
    }
    function submit(cf) {
      reset.remove(); for (const c of cards) c.b.disabled = true;
      const ok = picked.every((c, k) => c.i === k); picked.forEach((c, k) => c.b.classList.add(c.i === k ? 'is-ok' : 'is-bad'));
      finish(fb, ok, cf, [(ok ? t('orderRight') : t('orderWrong')) + (ok ? ' ' + q.explain : '')], resolve);
      if (!ok) fb.insertBefore(el('div', null, el('ol', 'order-key', ...q.steps.map(x => el('li', null, x))), el('p', null, q.explain)), fb.lastChild);
    }
  });
}

/** a small table to fill in. q: {prompt, cols: [text], rows: [{name, pic}], values: ['E', 'Z'], right: [[value per column] per row], explain} */
export function runGrid(host, q) {
  return new Promise(resolve => {
    const fb = live(), conf = confidenceRow(submit), go = button(t('check'), 'btn primary', () => submit(2)), goRow = el('div', 'row mid dock', go), cells = [];
    const grid = el('div', 'ezgrid', el('span'), ...q.cols.map(c => el('b', null, c)));
    const paint = () => { for (const c of cells) { c.b.textContent = c.v ?? '?'; c.b.setAttribute('aria-label', `${q.rows[c.r].name} ${q.cols[c.k]}: ${c.v ?? '?'}`); } const all = cells.every(c => c.v); conf.hidden = !all || !askSure(); goRow.hidden = !all || askSure(); };
    q.rows.forEach((row, r) => { grid.append(box(row.pic())); q.cols.forEach((_, k) => { const c = { r, k, v: null }; c.b = button('?', 'btn cell', () => { c.v = q.values[(q.values.indexOf(c.v) + 1) % q.values.length]; paint(); }); cells.push(c); grid.append(c.b); }); });
    host.replaceChildren(el('h2', 'q', q.prompt), el('p', 'meta', t('gridHelp')), grid, conf, goRow, fb); paint();
    function submit(cf) {
      conf.hidden = true; goRow.hidden = true; let ok = true;
      for (const c of cells) { const w = q.right[c.r][c.k], good = c.v === w; ok &&= good; c.b.disabled = true; c.b.classList.add(good ? 'is-ok' : 'is-bad'); c.b.textContent = good ? `✓ ${w}` : `✗ ${c.v} → ${w}`; }
      finish(fb, ok, cf, [q.explain], resolve);
    }
  });
}
