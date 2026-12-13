// Loads data/*.json once. Everything the games show comes from these files, built by tools/mech.py.
let cache = null;
export async function loadData() {
  if (cache) return cache;
  const get = f => fetch(new URL(`../../data/${f}`, import.meta.url)).then(r => r.json());
  const [m, r, c, k] = await Promise.all([get('mechanisms.json'), get('reagents.json'), get('curriculum.json'), get('pka.json').catch(() => ({ acids: [] }))]);
  cache = { mechs: m.mechanisms, byId: new Map(m.mechanisms.map(x => [x.id, x])), reagents: r, curriculum: c, pka: k };
  return cache;
}
