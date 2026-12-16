// "Found a mistake?" button for every page. No server: the report goes out as an e-mail draft, a GitHub issue,
// or copied text. Settings come from the script tag:
//   <script src="report.js" data-to="name@example.org" data-repo="user/repo" defer></script>
// A page can add context (e.g. the current step) with: window.reportContext = () => 'step 2 of 3';
(function () {
  if (window.__reportButton) return;
  window.__reportButton = true;
  var me = document.currentScript || document.querySelector('script[src*="report.js"]');
  var TO = (me && me.dataset.to) || 'ruzal@kth.se';
  var REPO = (me && me.dataset.repo) || 'ruzx/ruzx.github.io';

  var css = '.rp-btn{position:fixed;right:12px;bottom:12px;z-index:9998;font:500 13px/1 system-ui,sans-serif;padding:9px 12px;border-radius:999px;' +
    'border:1px solid rgba(127,127,127,.45);background:rgba(250,250,250,.92);color:#333;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12)}' +
    '.rp-btn:hover,.rp-btn:focus-visible{background:#fff;outline:2px solid #2b59c3}' +
    '@media (prefers-color-scheme:dark){.rp-btn{background:rgba(40,44,46,.92);color:#ddd}}' +
    '.rp-dlg{max-width:440px;width:92vw;border:1px solid #bbb;border-radius:14px;padding:18px 18px 14px;font:15px/1.45 system-ui,sans-serif;color:#222;background:#fff}' +
    '@media (prefers-color-scheme:dark){.rp-dlg{background:#1e2224;color:#e8e8e8;border-color:#444}.rp-dlg textarea{background:#15181a;color:#eee}}' +
    '.rp-dlg::backdrop{background:rgba(0,0,0,.4)}.rp-dlg h2{font-size:18px;margin:0 0 6px}.rp-dlg p{margin:6px 0;font-size:14px;opacity:.85}' +
    '.rp-dlg textarea{width:100%;min-height:96px;font:inherit;padding:8px;border-radius:8px;border:1px solid #aaa;box-sizing:border-box}' +
    '.rp-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.rp-row button,.rp-row a{font:inherit;font-size:14px;padding:9px 12px;border-radius:9px;' +
    'border:1px solid #999;background:transparent;color:inherit;cursor:pointer;text-decoration:none}.rp-row .rp-main{background:#2b59c3;border-color:#2b59c3;color:#fff}' +
    '.rp-ok{font-size:13px;min-height:1.2em}@media print{.rp-btn{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // texts follow <html lang> (Swedish when the page is in Swedish, else English); the report itself stays in English
  var L = {
    en: { btn: '⚑ Found a mistake?', aria: 'Report a mistake on this page', h: 'Found a mistake?', p: 'Thank you! What is wrong? One sentence is enough. The page address is added automatically.',
      ph: 'e.g. step 2: the arrow should start at the lone pair on O', mail: 'Send by e-mail', copy: 'Copy text', gh: 'GitHub issue', x: 'Close',
      noMail: 'If no e-mail program opened, use "Copy text" and send it to ', copied: 'Copied. Paste it into an e-mail to ', sel: 'Select all and copy, then send to ' },
    sv: { btn: '⚑ Hittat ett fel?', aria: 'Rapportera ett fel på sidan', h: 'Hittat ett fel?', p: 'Tack! Vad är fel? En mening räcker. Sidans adress läggs till automatiskt.',
      ph: 't.ex. steg 2: pilen ska börja vid det fria paret på O', mail: 'Skicka med e-post', copy: 'Kopiera text', gh: 'GitHub-ärende', x: 'Stäng',
      noMail: 'Om inget e-postprogram öppnades: välj "Kopiera text" och skicka till ', copied: 'Kopierat. Klistra in i ett mejl till ', sel: 'Markera allt och kopiera, skicka sedan till ' }
  };
  function tr() { return L[(document.documentElement.lang || 'en').slice(0, 2)] || L.en; }

  function info(text) {
    var ctx = '';
    try { if (typeof window.reportContext === 'function') ctx = window.reportContext() || ''; } catch (e) { /* ignore */ }
    return (text || '(no description)') + '\n\n---\nPage: ' + document.title + '\n' + location.href +
      (ctx ? '\nWhere: ' + ctx : '') + '\nBrowser: ' + navigator.userAgent + '\nDate: ' + new Date().toISOString().slice(0, 10);
  }

  function open() {
    var d = document.createElement('dialog'); d.className = 'rp-dlg'; d.setAttribute('aria-labelledby', 'rp-h');
    var T = tr();
    d.innerHTML = '<h2 id="rp-h">' + T.h + '</h2><p>' + T.p + '</p>' +
      '<textarea id="rp-t" placeholder="' + T.ph + '"></textarea>' +
      '<div class="rp-row"><button type="button" class="rp-main" id="rp-mail">' + T.mail + '</button><button type="button" id="rp-copy">' + T.copy + '</button>' +
      '<a id="rp-gh" target="_blank" rel="noopener">' + T.gh + '</a><button type="button" id="rp-x">' + T.x + '</button></div><p class="rp-ok" id="rp-ok" aria-live="polite"></p>';
    document.body.appendChild(d);
    var t = d.querySelector('#rp-t'), ok = d.querySelector('#rp-ok');
    var title = function () { return 'Mistake: ' + document.title.slice(0, 80); };
    d.querySelector('#rp-mail').onclick = function () {
      location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(title()) + '&body=' + encodeURIComponent(info(t.value));
      ok.textContent = T.noMail + TO + '.';
    };
    d.querySelector('#rp-copy').onclick = function () {
      var s = info(t.value);
      (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(
        function () { ok.textContent = T.copied + TO + '.'; },
        function () { t.value = s; t.select(); ok.textContent = T.sel + TO + '.'; });
    };
    var gh = d.querySelector('#rp-gh');
    gh.onmouseenter = gh.onfocus = function () {
      gh.href = 'https://github.com/' + REPO + '/issues/new?title=' + encodeURIComponent(title()) + '&body=' + encodeURIComponent(info(t.value));
    };
    gh.onclick = gh.onmouseenter;
    d.querySelector('#rp-x').onclick = function () { d.close(); };
    d.addEventListener('close', function () { d.remove(); });
    d.showModal(); t.focus();
  }

  function add() {
    if (document.querySelector('.rp-btn')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'rp-btn'; b.onclick = open;
    var label = function () { var T = tr(); b.textContent = T.btn; b.setAttribute('aria-label', T.aria); };
    label(); document.body.appendChild(b);
    if (window.MutationObserver) new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();
