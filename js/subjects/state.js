// What the student does with each subject, and the dots per topic. Same storage as the rest of Arrow Lab.
import * as srs from '../core/srs.js';
import { store } from '../core/storage.js';
/** 'learn' new things and reviews · 'keep' reviews only · 'off' paused · 'new' not started (a subject starts with its first answer) */
export const mode = id => store.get('subjects', {})[id] ?? (id === 'org' || Object.keys(store.get('srs', {})).some(k => k.startsWith(id + ':')) ? 'learn' : 'new');
export const setMode = (id, m) => store.set('subjects', { ...store.get('subjects', {}), [id]: m });
export const active = id => ['learn', 'keep'].includes(mode(id));
/** dots only go up; they are stored per topic, so a page can show them without loading the questions */
export const topicDots = (id, concept) => store.get('best', {})[`${id}:${concept}`] || 0;
export function remember(s, concept) {
  const its = s.items.filter(i => i.concept === concept), k = `${s.id}:${concept}`, best = store.get('best', {});
  const v = Math.floor(its.reduce((a, i) => a + srs.level(i.id), 0) / its.length + (its.some(i => srs.seen(i.id)) ? 0.5 : 0));
  if (v > (best[k] || 0)) { best[k] = v; store.set('best', best); }
}
