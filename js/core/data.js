// Loads data/*.json once. Everything the games show comes from these files, built by tools/mech.py.
// loadData() reads the short list of mechanisms (data/index.json): enough for the home page and for planning a session.
// The structures and arrows of one mechanism come from data/mech/<id>.json, when it is shown: await loadMech(id).
const get = f => fetch(new URL(`../../data/${f}`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });
let data = null;
export function loadData() {
  return (data ||= (async () => {
    const [m, r, c, p] = await Promise.all([get('index.json'), get('reagents.json'), get('curriculum.json'), get('pka.json').catch(() => ({ acids: [] }))]);
    return { mechs: m.mechanisms, byId: new Map(m.mechanisms.map(x => [x.id, x])), reagents: r, curriculum: c, pka: p };
  })());
}

const mechs = new Map();
/** one whole mechanism; a failed download is tried again the next time it is asked for */
export function loadMech(id) {
  if (!mechs.has(id)) { const p = get(`mech/${id}.json`); mechs.set(id, p); p.catch(() => mechs.delete(id)); }
  return mechs.get(id);
}
