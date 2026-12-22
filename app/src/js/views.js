// Ba trang chính: Hôm nay, Sổ, Lịch.
import { DAY, describe, floorDay, openBooks, summary, terms, vnNow } from './calc.js';
import { compact, countdown, date, dong, esc, pct, weekday } from './format.js';
import { logo, ownerTag, ownerName, scopePills } from './ui.js';
import { banksHTML } from './banks-chart.js';
import { chartHTML } from './chart.js';
import { levelOf, pigHead } from './pig.js';
import { canEdit, data } from './store.js';
import { ICON } from './icons.js';

export const inScope = (scope) => (scope === 'all' ? data.books : data.books.filter((b) => b.owner === scope));

const tile = (label, value, note = '', cls = '') => `<div class="tile ${cls}"><span>${label}</span><b class="amt">${value}</b>${note}</div>`;
const termText = (d) => (d.end === null ? 'Không kỳ hạn' : d.months ? `${d.months} tháng` : `${d.days} ngày`);

const emptyHTML = () => `<section class="block"><div class="card empty">
  <h2>Chưa có sổ nào</h2>
  ${canEdit()
    ? `<p>Thêm sổ đầu tiên, hoặc chuyển các sổ từ app cũ sang để khỏi nhập lại.</p><button class="btn" data-act="add">${ICON.plus}Thêm sổ</button><button class="btn soft" data-act="import">${ICON.load}Chuyển từ app cũ</button>`
    : '<p>Khi có sổ mới được thêm, sổ sẽ tự hiện ở đây.</p>'}</div></section>`;

export function homeHTML(scope) {
  const now = vnNow(), books = inScope(scope), s = summary(books, now);
  if (!data.books.length) return emptyHTML();
  const lv = levelOf(s.lifetime);
  const near = openBooks(books).map((b) => [b, describe(b, now)]).filter(([, d]) => d.end !== null && d.daysLeft <= 30);
  return `
  <section class="block first">
    ${scopePills(scope)}
    <div class="card total">
      <div class="total-h">Tổng lãi đã có từ trước đến nay</div>
      <div class="odo-l" id="odoTotal"></div>
      ${scope === 'all' ? `<div class="level"><div class="level-t"><span>${pigHead}${lv.name}</span>${lv.next ? `<span>${lv.next.name}</span>` : ''}</div>
        <div class="meter"><i style="--w:${Math.max(3, lv.progress * 100)}%"></i></div>
        ${lv.next ? `<p class="amt">Còn ${dong(lv.next.at - s.lifetime)} nữa là lên cấp</p>` : ''}</div>` : ''}
    </div>
  </section>
  ${near.length ? `<section class="block"><h2>Sắp đáo hạn</h2><div class="near">${near.map(([b, d]) => nearHTML(b, d)).join('')}</div></section>` : ''}
  <section class="block"><h2>Tiền lãi dự tính</h2><div class="tiles">
    ${tile('Tháng này', dong(s.monthExpected), `<div class="meter thin"><i style="--w:${s.monthExpected ? (s.month / s.monthExpected) * 100 : 0}%"></i></div><small>Đã có <em class="amt" data-live="month">${dong(s.month)}</em></small>`, 'wide')}
    ${tile('Mỗi ngày', dong(s.daily))}
    ${tile('Cả kỳ', dong(s.term))}
    ${tile('Tổng tiền gửi', dong(s.principal), `<small>${s.open} sổ, lãi suất trung bình ${pct(Math.round(s.rate * 100) / 100)}/năm</small>`, 'wide')}
  </div></section>
  ${banksHTML(books, now)}
  ${chartHTML(books, now)}`;
}

function nearHTML(b, d) {
  const due = d.status === 'due';
  return `<button class="card nearby ${due ? 'due' : ''}" data-book="${b.id}">${logo(b.bank)}
    <span class="grow"><b>${esc(b.bank)} ${ownerTag(b.owner)}</b><small>${weekday(d.end)}, ${date(d.end)}</small><small>Nhận về <span class="amt">${dong(b.principal + d.total)}</span></small></span>
    <span class="when">${d.daysLeft > 1 ? `<b>${d.daysLeft}</b>ngày nữa` : d.daysLeft === 1 ? '<b>Mai</b>đáo hạn' : d.daysLeft === 0 ? '<b>Hôm nay</b>đáo hạn' : '<b>Đã</b>đến hạn'}</span></button>`;
}

export function bookCard(b, now) {
  const d = describe(b, now);
  return `<button class="card book ${b.owner} ${d.status}" data-book="${b.id}">
    <span class="book-h">${logo(b.bank)}<span class="grow"><b>${esc(b.bank)}</b><small>${ownerTag(b.owner)}${b.note ? ` ${esc(b.note)}` : ''}</small></span>
      <span class="rate"><b>${pct(b.rate)}</b><small>mỗi năm</small></span></span>
    <span class="money"><small>Tiền gửi</small><b class="amt">${dong(b.principal)}</b></span>
    ${trackHTML(d)}
    <span class="cells">
      <span><small>Lãi mỗi ngày</small><b class="amt">${dong(d.daily)}</b></span>
      <span><small>Lãi tháng này</small><b class="amt">${dong(d.monthExpected)}</b></span>
      <span><small>Lãi cả kỳ</small><b class="amt">${d.total === null ? 'Không kỳ hạn' : dong(d.total)}</b></span>
      <span class="hot"><small>Đã có đến giờ</small><b class="amt" data-live="earned" data-id="${b.id}">${dong(d.earned)}</b></span>
    </span></button>`;
}

export function trackHTML(d) {
  if (d.end === null) return `<span class="track none"><span class="ends"><span><small>Ngày mở</small>${date(d.start)}</span><span><small>Kỳ hạn</small>Không kỳ hạn</span></span></span>`;
  const p = d.progress * 100;
  return `<span class="track ${d.status === 'due' ? 'done' : ''}"><span class="road"><i style="--w:${p}%"></i><span class="runner" style="--w:${p}%">${pigHead}</span></span>
    <span class="ends"><span><small>Ngày mở</small>${date(d.start)}</span><span class="mid"><b>${d.status === 'closed' ? 'Đã tất toán' : countdown(d.daysLeft)}</b><small>Kỳ hạn ${termText(d)}</small></span><span><small>Đáo hạn</small>${date(d.end)}</span></span></span>`;
}

export function booksHTML(scope) {
  const now = vnNow(), books = inScope(scope), open = openBooks(books);
  const closed = books.filter((b) => b.closed).sort((a, b) => (a.closed.date < b.closed.date ? 1 : -1));
  if (!data.books.length) return `${head('Sổ tiết kiệm')}${emptyHTML()}`;
  const s = summary(books, now);
  return `${head('Sổ tiết kiệm', `${s.open} sổ đang gửi, tổng <span class="amt">${dong(s.principal)}</span>`)}
  <section class="block first">${scopePills(scope)}
    <div class="books">${open.map((b) => bookCard(b, now)).join('') || `<p class="hint">${scope === 'all' ? 'Không còn sổ nào đang gửi.' : `${esc(ownerName(scope))} chưa có sổ nào đang gửi.`}</p>`}</div></section>
  ${closed.length ? `<section class="block"><h2>Đã tất toán</h2><div class="card list">${closed.map((b) => `<button class="row" data-book="${b.id}">${logo(b.bank, 's')}<span class="grow"><b>${esc(b.bank)} ${ownerTag(b.owner)}</b><small>Ngày ${date(terms(b).start)} đến ${date(Date.parse(b.closed.date))}</small></span><span class="gain amt">+${dong(b.closed.interest)}</span></button>`).join('')}</div></section>` : ''}`;
}

export const head = (title, sub = '') => `<header class="page-h"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`;

export function calendarHTML(scope, reminder) {
  const now = vnNow(), today = floorDay(now);
  const list = openBooks(inScope(scope)).map((b) => [b, describe(b, now)]).filter(([, d]) => d.end !== null);
  let month = '';
  const items = list.map(([b, d]) => {
    const e = new Date(d.end), m = `Tháng ${e.getUTCMonth() + 1}/${e.getUTCFullYear()}`;
    const sum = list.filter(([, x]) => new Date(x.end).getUTCMonth() === e.getUTCMonth() && new Date(x.end).getUTCFullYear() === e.getUTCFullYear()).reduce((t, [y, x]) => t + y.principal + x.total, 0);
    const sep = m === month ? '' : `<div class="mon"><b>${m}</b><span>nhận về <span class="amt">${compact(sum)}</span></span></div>`;
    month = m;
    return `${sep}<button class="ev ${d.status} ${d.end - today <= DAY ? 'hot' : ''}" data-book="${b.id}"><span class="leafday"><small>${['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][e.getUTCDay()]}</small><b>${e.getUTCDate()}</b></span>
      <span class="card">${logo(b.bank, 's')}<span class="grow"><b>${esc(b.bank)} ${ownerTag(b.owner)}</b><small>${countdown(d.daysLeft)}</small><small>Gốc và lãi <span class="amt">${dong(b.principal + d.total)}</span></small></span></span></button>`;
  }).join('');
  return `${head('Lịch đáo hạn', 'Các ngày tiền gửi và tiền lãi về')}
  <section class="block first">${reminder}</section>
  <section class="block">${scopePills(scope)}<div class="events">${items || '<p class="hint">Chưa có sổ nào có ngày đáo hạn.</p>'}</div></section>`;
}
