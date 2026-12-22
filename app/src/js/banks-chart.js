// Biểu đồ cột: đang gửi bao nhiêu tiền ở từng ngân hàng. Chạm vào cột để xem số đầy đủ.
import { openBooks, summary } from './calc.js';
import { compact, dong, esc, plain } from './format.js';
import { bankOf, logo } from './ui.js';

export function banksOf(books, now) {
  const groups = new Map();
  for (const b of openBooks(books)) {
    const key = bankOf(b.bank) ?? plain(b.bank); // "VCB" và "Vietcombank" là một
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  }
  return [...groups.values()].map((list) => {
    const s = summary(list, now);
    return { bank: list[0].bank, count: s.open, principal: s.principal, daily: s.daily };
  }).sort((a, b) => b.principal - a.principal);
}

// "300 triệu" thành "300tr" khi cột hẹp
const short = (n) => compact(n).replace(/\u00a0/g, '').replace('triệu', 'tr');
const pickHTML = (x) => `<span>${esc(x.bank)}, ${x.count} sổ</span><b class="amt">${dong(x.principal)}</b><small>Lãi mỗi ngày <span class="amt">${dong(x.daily)}</span></small>`;

export function banksHTML(books, now) {
  const list = banksOf(books, now);
  if (!list.length) return '';
  const max = list[0].principal;
  const cols = list.map((x, i) => `<button class="bk" data-col="${i}" aria-pressed="${i === 0}" aria-label="${esc(x.bank)}: ${dong(x.principal)}" style="--h:${x.principal / max};--i:${i}">
      <span class="col"><b class="amt"><span class="long">${compact(x.principal)}</span><span class="short">${short(x.principal)}</span></b><i></i></span>${logo(x.bank, 's')}<small>${esc(x.bank)}</small></button>`).join('');
  return `<section class="block" id="banks"><h2>Tiền gửi từng ngân hàng</h2>
    <div class="card"><div class="pick" id="bankPick">${pickHTML(list[0])}</div>
      <div class="bk-scroll"><div class="bk-row" style="--n:${list.length}">${cols}</div></div></div></section>`;
}

export function pickBank(root, books, now, i) {
  root.querySelectorAll('.bk').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.col === i)));
  root.querySelector('#bankPick').innerHTML = pickHTML(banksOf(books, now)[i]);
}
