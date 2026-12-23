export function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const had = !!navigator.serviceWorker.controller; let reloading = false;
  // a new version took over: on the home page reload at once; during practice offer it, so no answer is lost
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    if (!had || reloading) return;
    if (!document.body.classList.contains('playing')) { reloading = true; location.reload(); return; }
    const { t } = await import('./strings.js');
    const bar = document.createElement('div'); bar.className = 'swbar'; bar.setAttribute('role', 'status');
    const b = document.createElement('button'); b.className = 'btn primary'; b.type = 'button'; b.textContent = t('swReload');
    b.addEventListener('click', () => { reloading = true; location.reload(); });
    bar.append(t('swNew') + ' ', b); document.body.append(bar);
  });
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: new URL('../', import.meta.url).pathname, updateViaCache: 'none' })
    .then((r) => r.update()).catch((e) => console.warn('SW failed', e));
}
export function setupInstallButton(btn) {
  if (!btn) return; let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; btn.hidden = false; });
  btn.addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; btn.hidden = true; });
}
