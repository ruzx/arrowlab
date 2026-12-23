// Loads data/*.json once. Everything the games show comes from these files, built by tools/mech.py.
// loadData({ lite: true }) reads data/index.json instead of mechanisms.json: enough for the home page, a tenth of the size.
const cache = {};
export function loadData({ lite = false } = {}) {
  const k = lite ? 'lite' : 'full';
  if (cache.full) return cache.full;
  return (cache[k] ||= (async () => {
    const get = f => fetch(new URL(`../../data/${f}`, import.meta.url)).then(r => r.json());
    const [m, r, c, p] = await Promise.all([get(lite ? 'index.json' : 'mechanisms.json'), get('reagents.json'), get('curriculum.json'), get('pka.json').catch(() => ({ acids: [] }))]);
    return { mechs: m.mechanisms, byId: new Map(m.mechanisms.map(x => [x.id, x])), reagents: r, curriculum: c, pka: p, lite };
  })());
}
