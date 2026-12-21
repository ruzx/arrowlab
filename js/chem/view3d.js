// "See it in 3D": the computed reaction path (GFN2-xTB, from the mechanism-video kit) in a rotatable viewer.
// 3Dmol.js is loaded only when the student opens the panel, so the game itself stays light.
import { el, button } from '../core/dom.js';
import { t } from '../strings.js';

let lib = null;
const load3Dmol = () => lib || (lib = new Promise((ok, bad) => {
  if (window.$3Dmol) return ok(window.$3Dmol);
  const s = document.createElement('script');
  s.src = new URL('../vendor/3Dmol-min.js', import.meta.url).href;
  s.onload = () => ok(window.$3Dmol); s.onerror = () => { lib = null; bad(new Error('3Dmol')); };
  document.head.append(s);
}));

export function view3d(host, id) {
  const box = el('div', 'v3d');
  const open = button('⟲ ' + t('see3d'), 'btn ghost', async () => {
    open.disabled = true;
    try {
      const [P, $3Dmol] = await Promise.all([fetch(new URL(`../../data/paths/${id}.json`, import.meta.url)).then(r => r.json()), load3Dmol()]);
      open.remove(); build(P, $3Dmol);
    } catch { open.disabled = false; box.append(el('p', 'meta', t('no3d'))); }
  });
  box.append(open); host.append(box);

  function build(P, $3Dmol) {
    const n = P.frames.length, F0 = P.frames[0], FN = P.frames[n - 1];
    const mol = el('div', 'v3d-mol'), slide = el('input'), read = el('p', 'meta v3d-read');
    Object.assign(slide, { type: 'range', min: 0, max: n - 1, value: 0, step: 1 });
    slide.setAttribute('aria-label', t('pathPos'));
    let timer = null, frame = 0;
    const play = button(t('play'), 'btn', () => {
      if (timer) return stop();
      if (frame >= n - 1) go(0);
      play.textContent = t('pause');
      timer = setInterval(() => (frame >= n - 1 ? stop() : go(frame + 1)), 220);
    });
    const stop = () => { clearInterval(timer); timer = null; play.textContent = t('play'); };
    // Orbitals (only for paths that have them): fetched the first time the student asks, never pre-cached.
    let orbMode = 'off', O = null;
    const orbNote = el('p', 'meta small v3d-orb');
    const orbSel = el('select');
    orbSel.setAttribute('aria-label', t('orbShow'));
    const orbRow = P.orbitals ? el('label', 'row v3d-ctl', t('orbShow') + ' ', orbSel) : null;
    if (orbRow) {
      orbSel.append(new Option(t('orbOff'), 'off'), new Option(t('orbBonds'), 'bonds'));
      orbSel.addEventListener('change', async () => {
        orbMode = orbSel.value;
        if (orbMode !== 'off' && !O) {
          orbSel.disabled = true;
          try { O = await fetch(new URL(`../../data/paths/${id}.orbitals.json`, import.meta.url)).then(r => r.json()); }
          catch { orbMode = 'off'; orbSel.value = 'off'; orbNote.textContent = t('no3d'); }
          orbSel.disabled = false;
          if (O && O.fmo && ![...orbSel.options].some(o => o.value === 'fmo')) orbSel.append(new Option(t('orbFmo'), 'fmo'));
        }
        if (orbMode === 'fmo') { stop(); frame = 0; }
        go(frame);
      });
    }
    box.append(el('p', 'meta', P.heading || ''), mol, el('div', 'row v3d-ctl', play, slide), orbRow, read, orbNote,
      el('p', 'meta small', t('legend3d')), P.tsImag ? el('p', 'meta small', t('tsChecked', { f: P.tsImag })) : null);
    const dist = (F, b) => Math.hypot(...[0, 1, 2].map(k => F[b.a][k] - F[b.b][k]));
    const v = $3Dmol.createViewer(mol, { backgroundAlpha: 0 });
    v.addModelsAsFrames(P.xyz, 'xyz');
    v.setStyle({}, { stick: { radius: 0.13, colorscheme: 'Jmol' }, sphere: { scale: 0.24, colorscheme: 'Jmol' } });
    v.zoomTo(); v.zoom(1.15);
    function go(i) {
      frame = Math.max(0, Math.min(n - 1, i)); slide.value = frame;
      const F = P.frames[frame];
      read.textContent = (P.bonds || []).map(b => `${b.label} ${dist(F, b).toFixed(2)} Å`).join(' · ') + (frame === P.ts ? '  ‡' : '');
      const r = v.setFrame(frame);
      (r && r.then ? r : Promise.resolve()).then(() => {
        v.removeAllShapes();
        for (const b of P.bonds || []) {          // partial bonds: dashed, blue forming / orange breaking
          const d = dist(F, b), full = dist(b.kind === 'forming' ? FN : F0, b);
          if (d > full * 1.08 && d < full * 1.45) {
            const pt = k => ({ x: F[k][0], y: F[k][1], z: F[k][2] });
            v.addCylinder({ start: pt(b.a), end: pt(b.b), radius: 0.09, dashed: true, dashLength: 0.18, gapLength: 0.14,
              color: b.kind === 'forming' ? '#3b82f6' : '#e8812f', fromCap: 1, toCap: 1 });
          }
        }
        drawOrbitals();
        v.render();
      });
    }
    // Each mesh: base64 little-endian Int16 vertex coordinates in 0.01 Å, base64 Uint16 triangle indices.
    const cache = new Map();
    const b64 = (str, T) => { const b = Uint8Array.from(atob(str), c => c.charCodeAt(0)); return new T(b.buffer, 0, b.length / T.BYTES_PER_ELEMENT); };
    function shape(m) {
      if (!m) return null;
      if (cache.has(m)) return cache.get(m);
      const V = b64(m.v, Int16Array), Fc = b64(m.f, Uint16Array), nv = V.length / 3;
      const vert = [], nrm = Array.from({ length: nv }, () => ({ x: 0, y: 0, z: 0 }));
      for (let i = 0; i < nv; i++) vert.push({ x: V[3 * i] / 100, y: V[3 * i + 1] / 100, z: V[3 * i + 2] / 100 });
      for (let i = 0; i < Fc.length; i += 3) {       // face normals summed onto the corners: smooth shading
        const [a, b, c] = [vert[Fc[i]], vert[Fc[i + 1]], vert[Fc[i + 2]]];
        const u = [b.x - a.x, b.y - a.y, b.z - a.z], w = [c.x - a.x, c.y - a.y, c.z - a.z];
        const n = { x: u[1] * w[2] - u[2] * w[1], y: u[2] * w[0] - u[0] * w[2], z: u[0] * w[1] - u[1] * w[0] };
        for (const k of [Fc[i], Fc[i + 1], Fc[i + 2]]) { nrm[k].x += n.x; nrm[k].y += n.y; nrm[k].z += n.z; }
      }
      const out = { vertexArr: vert, normalArr: nrm, faceArr: Array.from(Fc) };
      cache.set(m, out); return out;
    }
    // Two shades per orbital so the two phases (+ and −) stay apart without relying on colour alone: the legend names them.
    const SHADE = { formed: ['#2563eb', '#93c5fd'], broken: ['#c2410c', '#fdba74'], other: ['#7c3aed', '#c4b5fd'],
      homo: ['#15803d', '#86efac'], lumo: ['#b91c1c', '#fca5a5'] };
    function drawOrbitals() {
      if (!O || orbMode === 'off') { orbNote.textContent = ''; return; }
      const add = (pair, col) => pair && pair.forEach((m, k) => { const sh = shape(m); if (sh) v.addCustom({ ...sh, color: col[k], opacity: 0.8 }); });
      if (orbMode === 'bonds') {
        (O.frames[frame] || []).forEach((pair, i) => add(pair, SHADE[O.orbitals[i].kind] || SHADE.other));
        orbNote.textContent = O.orbitals.map(o => `${t(o.kind === 'formed' ? 'orbForm' : o.kind === 'broken' ? 'orbBreak' : 'orbOther')}: ${o.label}`).join(' · ')
          + '. ' + t('orbPhase');
      } else {
        if (frame !== 0) { orbNote.textContent = t('orbFmoStart'); return; }
        O.fmo.forEach(f => add(f.mesh, SHADE[/LUMO/.test(f.name) ? 'lumo' : 'homo']));
        orbNote.textContent = O.fmo.map(f => `${f.name} (${t(/LUMO/.test(f.name) ? 'orbRed' : 'orbGreen')}, ${f.energy} eV)`).join(' · ') + '. ' + t('orbFmoNote');
      }
    }
    slide.addEventListener('input', () => { stop(); go(+slide.value); });
    go(0);
  }
}
