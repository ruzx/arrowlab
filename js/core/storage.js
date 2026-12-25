// localStorage wrapper (never throws) + settings. Everything stays in this browser.
const PREFIX = 'arrowlab:';
export const store = {
  get(k, fb) { try { const v = localStorage.getItem(PREFIX + k); return v == null ? fb : JSON.parse(v); } catch { return fb; } },
  set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch { /* full or private mode */ } },
  del(k) { try { localStorage.removeItem(PREFIX + k); } catch { /* ignore */ } },
};
const DEFAULTS = { minutes: 15, start: 'first', theme: 'auto', newPerSession: 2, autoNext: true, askSure: true, sounds: true };
export const getSettings = () => ({ ...DEFAULTS, ...store.get('settings', {}) });
export const saveSettings = s => store.set('settings', s);
export function exportAll() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIX)) out[k] = localStorage.getItem(k); }
  return out;
}
export function importAll(obj) { for (const [k, v] of Object.entries(obj)) if (k.startsWith(PREFIX)) localStorage.setItem(k, v); }
export function resetAll() { Object.keys(exportAll()).forEach(k => localStorage.removeItem(k)); }
export function applyTheme() {
  const t = getSettings().theme;
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
}
