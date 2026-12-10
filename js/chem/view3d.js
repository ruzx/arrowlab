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
    box.append(el('p', 'meta', P.heading || ''), mol, el('div', 'row v3d-ctl', play, slide), read,
      el('p', 'meta small', t('legend3d')));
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
        v.render();
      });
    }
    slide.addEventListener('input', () => { stop(); go(+slide.value); });
    go(0);
  }
}
