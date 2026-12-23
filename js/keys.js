// Keyboard play on the practice page: 1–9 pick an answer (or how sure you are), Enter continues, H asks for a hint.
// It only clicks what is on the screen, so the games know nothing about it.
const shown = (sel) => [...document.querySelectorAll('#stage ' + sel)].filter(b => !b.disabled && b.getClientRects().length);
export function setupKeys() {
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (/^[1-9]$/.test(e.key)) {
      const sure = shown('.conf button'), lists = [...document.querySelectorAll('#stage .opts')].filter(l => l.querySelector('.opt:not(:disabled)'));
      const b = sure.length ? sure[e.key - 1] : lists.length ? lists[lists.length - 1].querySelectorAll('.opt')[e.key - 1] : null;
      if (b && !b.disabled) { e.preventDefault(); b.click(); }
    } else if (e.key === 'Enter' && !e.target.closest?.('button,a,summary,[role=button]')) {
      const b = shown('.dock .btn.primary')[0] || shown('.done-box .btn.primary')[0];
      if (b) { e.preventDefault(); b.click(); }
    } else if (e.key.toLowerCase() === 'h') shown('.dock .hintbtn')[0]?.click();
  });
}
