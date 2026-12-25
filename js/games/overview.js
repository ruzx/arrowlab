// After a mechanism: all its structures with their names and arrows. Tap one to see it large and replay its step.
import { Scene } from '../chem/scene.js';
import { el, button } from '../core/dom.js';
import { arrowList } from './arrowlist.js';

/** stage and say belong to the page; play(sc, step) draws the arrows one after the other and returns them */
export function overview(mech, stage, play) {
  const list = el('div', 'opts opts-mol map'), note = el('div', 'say'); let turn = 0;
  mech.states.forEach((s, i) => {
    const step = mech.steps[i], b = button('', 'opt', async () => {
      const me = ++turn; list.querySelectorAll('.opt').forEach(x => x.classList.toggle('picked', x === b));
      const sc = new Scene(stage, s, { lpKeep: mech.lpKeep }); note.replaceChildren(el('p', null, el('b', null, step ? step.title : s.label), step ? ' · ' + step.explain : ''));
      stage.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (!step) return;
      const drawn = await play(sc, step, s); if (me !== turn) return;
      sc.number(drawn); note.append(arrowList(sc, drawn, s, true));
    }), box = el('div', 'optmol');
    b.append(box, el('span', 'maplab', `${i + 1}. ${s.label || ''}`), ...(step ? [el('span', 'meta', '→ ' + step.title)] : []));
    b.setAttribute('aria-label', `${i + 1}. ${s.label || ''}${step ? ', ' + step.title : ''}`);
    list.append(b); b.draw = () => { const sc = new Scene(box, s, { compact: true, lpKeep: mech.lpKeep }); if (step) sc.number(step.arrows.map(a => sc.arrow(a))); };
  });
  stage.after(note);
  return { list, draw: () => list.querySelectorAll('.opt').forEach(b => b.draw()) };
}
