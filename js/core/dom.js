export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
export function button(text, cls, onClick) { const b = el('button', cls, text); b.type = 'button'; if (onClick) b.onclick = onClick; return b; }
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const wait = ms => new Promise(r => setTimeout(r, ms));
/** scroll just enough to see e above the bottom bar (the margins are in style.css); nothing moves if it is visible */
export const reveal = e => e.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
