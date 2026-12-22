// Các mảnh giao diện dùng lại ở nhiều trang.
import { BANKS, LOGO_COLS, LOGO_ROWS } from './banks.js';
import { esc, plain } from './format.js';
import { data } from './store.js';
import { ICON } from './icons.js';

const index = new Map();
for (const b of BANKS) for (const k of [b[0], ...b[3]]) index.set(plain(k), b);
export const bankOf = (name) => index.get(plain(name)) || null;
export { BANKS };

const TINTS = ['#e0588a', '#3b82e0', '#1f9d74', '#d9772b', '#7d62d6', '#c2912a'];
const tint = (s) => TINTS[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) % TINTS.length];
const initials = (s) => { const w = s.trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : s.slice(0, 2)).toUpperCase(); };

export function logo(name, cls = '') {
  const i = bankOf(name)?.[2] ?? -1;
  if (i < 0) return `<span class="logo ${cls}" style="background:${tint(name)}">${esc(initials(name))}</span>`;
  const x = ((i % LOGO_COLS) / (LOGO_COLS - 1)) * 100, y = (Math.floor(i / LOGO_COLS) / (LOGO_ROWS - 1)) * 100;
  return `<span class="logo img ${cls}" style="background-position:${x}% ${y}%"></span>`;
}
export const ownerName = (o) => data.names[o];
export const ownerTag = (o) => `<span class="own ${o}">${esc(ownerName(o))}</span>`;

export function scopePills(scope) {
  return `<div class="pills" role="tablist">${[['all', 'Cả nhà'], ['vo', ownerName('vo')], ['chong', ownerName('chong')]]
    .map(([v, l]) => `<button role="tab" aria-selected="${scope === v}" data-scope="${v}">${esc(l)}</button>`).join('')}</div>`;
}

let toastTimer;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// Tấm trượt từ dưới lên. body là HTML; mount(el, close) gắn sự kiện.
const stack = [];
export const sheetOpen = () => stack.length > 0;
export function sheet({ title, body, foot = '', cls = '', mount, onClose }) {
  const back = document.activeElement;
  const el = document.createElement('div');
  el.className = `sheet ${cls}`;
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><div class="grab"><i></i></div>
    <div class="panel-h"><h2>${esc(title)}</h2><button class="round" data-close aria-label="Đóng">${ICON.close}</button></div>
    <div class="panel-b">${body}</div>${foot ? `<div class="panel-f">${foot}</div>` : ''}</div>`;
  document.body.append(el);
  document.documentElement.classList.add('lock');
  const panel = el.firstElementChild;
  let gone = false;
  const close = () => {
    if (gone) return; gone = true;
    stack.splice(stack.indexOf(close), 1);
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
    if (!stack.length) document.documentElement.classList.remove('lock');
    onClose?.(); back?.focus?.({ preventScroll: true });
  };
  stack.push(close);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) close(); });
  // Kéo phần đầu xuống để đóng.
  let y0 = null, dy = 0;
  const grip = [panel.querySelector('.grab'), panel.querySelector('.panel-h')];
  for (const g of grip) {
    g.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; g.setPointerCapture(e.pointerId); panel.style.transition = 'none'; });
    g.addEventListener('pointermove', (e) => { if (y0 !== null) { dy = Math.max(0, e.clientY - y0); panel.style.transform = `translateY(${dy}px)`; } });
    const end = () => { if (y0 === null) return; y0 = null; panel.style.transition = ''; if (dy > 90) close(); else panel.style.transform = ''; dy = 0; };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  }
  mount?.(el, close);
  panel.focus({ preventScroll: true });
  return close;
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') stack.at(-1)?.(); });

export function ask({ title, text, ok, danger = false }) {
  return new Promise((resolve) => {
    let answer = false;
    sheet({
      title, cls: 'small', body: `<p>${esc(text)}</p>`,
      foot: `<button class="btn soft" data-close>Để sau</button><button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(ok)}</button>`,
      mount: (el, close) => { el.querySelector('[data-ok]').onclick = () => { answer = true; close(); }; },
      onClose: () => resolve(answer),
    });
  });
}

// Khoá nút trong lúc chờ máy chủ; lỗi thì báo và giữ nguyên những gì đã nhập.
export async function busy(btn, work) {
  if (btn.disabled) return false;
  btn.disabled = true; btn.classList.add('wait');
  try { await work(); return true; } catch (e) { toast(e.message || 'Có lỗi, bạn thử lại nhé'); return false; } finally { btn.disabled = false; btn.classList.remove('wait'); }
}
