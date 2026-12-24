// The tree of fields and subfields, and what each address opens. Content files load only when practice starts.
//   #/analytical                                 one field        #/analytical/chromatography      one subfield
//   #/analytical/electrochemistry/cv             some topics      #/analytical/chromatography/resolution   one topic
//   #/organic, #/organic/mechanisms, #/organic/reagents           #/organic/mechanisms/sn2         one mechanism
// The field name can be left out: #/electrochemistry/cv
import { CATALOG } from './catalog.js';          // names, levels and topics, written by tools/subjects.mjs
import { STATUS } from './on.js';
export const SLUG = { ste: 'shape', cal: 'calibration', chr: 'chromatography', spe: 'spectroscopy', tit: 'titrations', ms: 'mass-spectrometry', ec: 'electrochemistry', kin: 'rates', thm: 'thermodynamics', qua: 'quantum', pmk: 'polymerization', pmp: 'polymer-properties', cpx: 'complexes', omc: 'organometallic' };
const FILE = { ste: 'shape', cal: 'calibration', chr: 'chromatography', spe: 'spectroscopy', tit: 'titrations', ms: 'massspec', ec: 'echem', kin: 'kinetics', thm: 'thermo', qua: 'quantum', pmk: 'polymerization', pmp: 'polymers', cpx: 'complexes', omc: 'organomet' };
const ALL = [{ id: 'stereochemistry', name: 'Stereochemistry', subjects: ['ste'] },
  { id: 'analytical', name: 'Analytical chemistry', subjects: ['cal', 'chr', 'spe', 'tit', 'ms', 'ec'] },
  { id: 'physical', name: 'Physical chemistry', subjects: ['kin', 'thm', 'qua'] },
  { id: 'polymer', name: 'Polymer chemistry', subjects: ['pmk', 'pmp'] },
  { id: 'inorganic', name: 'Inorganic chemistry', subjects: ['cpx', 'omc'] }];
const shown = id => STATUS[id] === 'on' || STATUS[id] === 'draft';
export const FIELDS = ALL.map(f => ({ ...f, subjects: f.subjects.filter(shown) })).filter(f => f.subjects.length);
export const SUBJECTS = FIELDS.flatMap(f => f.subjects);
export const isDraft = id => STATUS[id] === 'draft';
export const info = id => CATALOG[id];
export const load = async ids => (await Promise.all(ids.map(id => import(`./${FILE[id]}.js`)))).map(m => m.default);
export const fieldOf = id => FIELDS.find(f => f.subjects.includes(id));

/** address -> null (unknown), {home}, {organic: 'all' | 'mechanisms' | 'reagents', open?} or {name, subjects, topics, path, up} */
export function resolve(hash) {
  let p; try { p = decodeURIComponent(hash).replace(/^#?\/?/, '').toLowerCase().split('/').filter(Boolean); } catch { return null; }
  if (!p.length) return { home: true, path: '' };
  if (p[0] === 'organic' || p[0] === 'mechanisms' || p[0] === 'reagents') {
    if (p[0] === 'organic') p.shift();
    if (!p.length) return { organic: 'all', path: 'organic' };
    if (!['mechanisms', 'reagents'].includes(p[0]) || p.length > 2) return null;
    return { organic: p[0], open: p[1], path: 'organic/' + p[0] };
  }
  const f = FIELDS.find(f => f.id === p[0]); if (f) p.shift();
  if (f && !p.length) return { name: f.name, subjects: f.subjects, topics: null, path: f.id };
  const id = SUBJECTS.find(k => SLUG[k] === p[0] && (!f || f.subjects.includes(k))); if (!id) return null;
  const S = info(id), base = `${fieldOf(id).id}/${SLUG[id]}`;
  if (p.length === 1) return { name: S.name, subjects: [id], topics: null, path: base, up: fieldOf(id).id };
  if (p.length > 2) return null;
  const g = S.groups?.[p[1]], c = S.concepts.find(c => c.id === p[1]);
  return g ? { name: g.name, subjects: [id], topics: g.topics, path: `${base}/${p[1]}`, up: base } : c ? { name: c.name, subjects: [id], topics: [c.id], path: `${base}/${c.id}`, up: base } : null;
}
