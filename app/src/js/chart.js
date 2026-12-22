// Biểu đồ cột: tiền lãi sinh ra trong từng tháng, từ 5 tháng trước đến 6 tháng tới.
import { earnedBetween, monthStart } from './calc.js';
import { dong, esc, tiny } from './format.js';
import { logo, ownerTag } from './ui.js';

const label = (ms) => { const d = new Date(ms); return { m: d.getUTCMonth() + 1, y: d.getUTCFullYear() }; };

export function monthsOf(books, now) {
  return Array.from({ length: 12 }, (_, i) => {
    const from = monthStart(now, i - 5), to = monthStart(now, i - 4);
    const parts = books.map((b) => ({ b, v: earnedBetween(b, from, to) })).filter((x) => x.v >= 0.5).sort((a, b) => b.v - a.v);
    return { ...label(from), total: parts.reduce((s, x) => s + x.v, 0), parts, kind: i < 5 ? 'past' : i === 5 ? 'now' : 'next' };
  });
}
const step = (max) => { const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

export function chartHTML(books, now, picked = 5) {
  const list = monthsOf(books, now);
  const max = Math.max(...list.map((x) => x.total));
  if (max <= 0) return '';
  const s = step(max), top = Math.ceil(max / s) * s;
  const ticks = [];
  for (let v = 0; v <= top + s / 2; v += s) ticks.push(v);
  const bars = list.map((x, i) => `<button class="bar ${x.kind}" data-month="${i}" aria-pressed="${i === picked}" aria-label="Tháng ${x.m}/${x.y}: ${dong(x.total)}">
      <span class="col"><i style="height:${(x.total / top) * 100}%;--i:${i}"></i></span><small>T${x.m}</small></button>`).join('');
  return `<section class="block" id="chart"><h2>Tiền lãi từng tháng</h2>
    <div class="card">
      <div class="pick" id="pick">${pickHTML(list[picked])}</div>
      <div class="chart"><div class="grid" aria-hidden="true">${ticks.map((v) => `<span class="amt" style="bottom:${(v / top) * 100}%">${v ? tiny(v) : 0}</span>`).join('')}</div><div class="bars">${bars}</div></div>
      <div class="parts" id="parts">${partsHTML(list[picked])}</div>
    </div></section>`;
}
const pickHTML = (x) => `<span>Tháng ${x.m}/${x.y}${x.kind === 'now' ? ', dự tính cả tháng' : x.kind === 'next' ? ', dự tính' : ''}</span><b class="amt">${dong(x.total)}</b>`;
const partsHTML = (x) => (x.parts.length ? x.parts.map(({ b, v }) => `<div class="part">${logo(b.bank, 'xs')}<span>${esc(b.bank)} ${ownerTag(b.owner)}</span><b class="amt">${dong(v)}</b></div>`).join('') : '<p class="hint">Tháng này không có sổ nào sinh lãi.</p>');

export function pickMonth(root, books, now, i) {
  const x = monthsOf(books, now)[i];
  root.querySelectorAll('.bar').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.month === i)));
  root.querySelector('#pick').innerHTML = pickHTML(x);
  root.querySelector('#parts').innerHTML = partsHTML(x);
}
