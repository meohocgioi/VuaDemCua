// Vườn sổ: mỗi sổ là một chậu cây, càng gần ngày đáo hạn cây càng lớn rồi ra quả vàng.
import { describe, openBooks } from './calc.js';
import { countdown, esc } from './format.js';
import { logo } from './ui.js';

const leaf = (x, y, dir, s, fill) => `<path transform="translate(${x} ${y}) scale(${dir * s} ${s})" d="M0 0C6-15 24-17 33-8 25 5 10 7 0 0z" fill="${fill}"/>`;
const fruit = (x, y, d) => `<g class="fruit" style="transform-origin:${x}px ${y - 9}px;animation-delay:${d}s"><circle cx="${x}" cy="${y}" r="9" fill="#ffc736" stroke="#e39a10" stroke-width="2.4"/><path d="M${x - 4} ${y - 4}q3-3 6-2" stroke="#fff6c9" stroke-width="2.2" stroke-linecap="round" fill="none"/></g>`;

function plant(p, due) {
  const base = 128, h = 20 + p * 76, top = base - h;
  const pairs = 1 + Math.floor(p * 4.2);
  const greens = ['#3fa35b', '#58bb63', '#7ccf6c'];
  let leaves = '';
  for (let i = 0; i < pairs; i++) {
    const y = base - 12 - ((h - 18) * i) / Math.max(1, pairs);
    const s = (0.62 + p * 0.42) * (1 - i * 0.09);
    leaves += leaf(60, y, 1, s, greens[i % 3]) + leaf(60, y - 5, -1, s, greens[(i + 1) % 3]);
  }
  const crown = p < 0.3
    ? leaf(60, top + 4, 1, 0.55, greens[2]) + leaf(60, top + 4, -1, 0.55, greens[1])
    : `<g>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="60" cy="${top - 9}" rx="6.5" ry="10" fill="${due ? '#ffd968' : '#ff9dba'}" transform="rotate(${a} 60 ${top})"/>`).join('')}<circle cx="60" cy="${top}" r="6" fill="${due ? '#ff8a3d' : '#ffd34d'}"/></g>`;
  const fruits = due ? fruit(34, top + 26, 0) + fruit(86, top + 32, -0.5) + fruit(42, top + 52, -1) + fruit(80, top + 58, -1.4) : p > 0.75 ? fruit(36, top + 30, 0) : '';
  return `<svg viewBox="0 0 120 130" aria-hidden="true"><g class="sway"><path d="M60 ${base}Q${57} ${base - h / 2} 60 ${top}" stroke="#3a8f50" stroke-width="5" stroke-linecap="round" fill="none"/>${leaves}${crown}${fruits}</g></svg>`;
}

export function gardenHTML(books, now) {
  const list = openBooks(books);
  if (!list.length) return '';
  const pots = list.map((b, i) => {
    const d = describe(b, now), due = d.status === 'due';
    const p = d.progress ?? 0.5;
    return `<button class="pot ${b.owner} ${due ? 'due' : ''}" data-book="${b.id}" style="--i:${i}" aria-label="Sổ ${esc(b.bank)}, ${d.end === null ? 'không kỳ hạn' : countdown(d.daysLeft)}">
      <span class="plant">${plant(p, due)}</span>
      <span class="clay">${logo(b.bank, 's')}</span>
      <b>${esc(b.bank)}</b><small>${d.end === null ? 'Không kỳ hạn' : due ? 'Có quả rồi!' : countdown(d.daysLeft)}</small></button>`;
  }).join('');
  return `<section class="block"><h2>Vườn sổ</h2><p class="hint">Mỗi sổ là một cây. Tới ngày đáo hạn cây sẽ ra quả vàng.</p>
    <div class="garden"><div class="pots">${pots}</div></div></section>`;
}
