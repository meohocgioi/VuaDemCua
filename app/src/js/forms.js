// Xem chi tiết sổ và các thao tác của người quản lý: thêm, sửa, tái tục, tất toán, xoá, chuyển dữ liệu cũ.
import { addMonths, describe, floorDay, isDay, isoDay, parseDay, terms, vnNow } from './calc.js';
import { compact, countdown, date, dong, esc, num, pct, plain } from './format.js';
import { BANKS, ask, bankOf, busy, logo, ownerName, ownerTag, sheet, toast } from './ui.js';
import { cleanBook, newId, readBackup } from './model.js';
import { canEdit, data, save } from './store.js';
import { trackHTML } from './views.js';
import { coinRain, confetti, ding } from './fx.js';
import { ICON } from './icons.js';

const digits = (s) => Number(String(s).replace(/\D/g, '')) || 0;
const rateOf = (s) => Number(String(s).trim().replace(',', '.')) || 0;
const party = () => { confetti(); ding(4); };

/* ---------- chi tiết ---------- */
export function openBook(id) {
  const b = data.books.find((x) => x.id === id);
  if (!b) return;
  const now = vnNow(), d = describe(b, now), full = bankOf(b.bank)?.[1];
  const row = (k, v, amt = true) => `<div class="kv"><span>${k}</span><b class="${amt ? 'amt' : ''}">${v}</b></div>`;
  const done = d.status === 'closed', due = d.status === 'due';
  sheet({
    title: `Sổ ${b.bank}`, cls: 'detail',
    body: `
      <div class="who">${logo(b.bank, 'l')}<div><b>${esc(b.bank)}</b>${full ? `<small>Ngân hàng ${esc(full)}</small>` : ''}<small>${ownerTag(b.owner)}${b.note ? ` ${esc(b.note)}` : ''}</small></div></div>
      ${due && canEdit() ? `<div class="note gold"><b>Sổ đã đến hạn.</b> Bạn gửi tiếp thì bấm Tái tục, đã rút tiền thì bấm Tất toán.</div>` : ''}
      <div class="earn"><small>${done ? 'Tiền lãi đã nhận' : 'Tiền lãi đã có đến giờ'}</small><b class="amt" ${d.status === 'active' ? `data-live="earned" data-id="${b.id}" data-fine` : ''}>${dong(d.earned)}</b></div>
      ${trackHTML(d)}
      <div class="kvs">
        ${row('Tiền gửi', dong(b.principal))}
        ${row('Lãi suất', `${pct(b.rate)} một năm`, false)}
        ${done ? row('Ngày tất toán', date(parseDay(b.closed.date)), false) : `
        ${row('Lãi mỗi ngày', dong(d.daily))}
        ${row('Lãi dự tính tháng này', dong(d.monthExpected))}
        ${d.total === null ? '' : row('Lãi dự tính cả kỳ', dong(d.total)) + row('Nhận về khi đáo hạn', dong(b.principal + d.total))}`}
      </div>`,
    foot: canEdit() ? `<button class="btn soft icon danger-t" data-do="del" aria-label="Xoá sổ">${ICON.trash}</button>
      ${done ? '' : `<button class="btn soft" data-do="close">Tất toán</button>${due ? `<button class="btn" data-do="renew">${ICON.renew}Tái tục</button>` : `<button class="btn" data-do="edit">${ICON.edit}Sửa</button>`}`}
      ${done || due ? `<button class="btn soft icon" data-do="edit" aria-label="Sửa sổ">${ICON.edit}</button>` : ''}` : '',
    mount: (el, close) => {
      el.querySelector('.panel-f')?.addEventListener('click', async (e) => {
        const act = e.target.closest('[data-do]')?.dataset.do;
        if (act === 'edit') { close(); openForm(b); }
        if (act === 'renew') { close(); openRenew(b); }
        if (act === 'close') { close(); openClose(b); }
        if (act === 'del' && await ask({ title: 'Xoá sổ này?', text: `Sổ ${b.bank} ${dong(b.principal)} sẽ biến mất trên mọi máy, cả phần lãi đã cộng dồn. Nếu bạn đã rút tiền thì nên bấm Tất toán.`, ok: 'Xoá sổ', danger: true })) {
          await busy(e.target.closest('button'), async () => { await save([{ t: 'del', id: b.id }]); close(); toast('Đã xoá sổ'); });
        }
      });
    },
  });
}

/* ---------- chọn ngân hàng ---------- */
function pickBank(current, done) {
  const mine = [...new Set(data.books.map((b) => b.bank))];
  const all = [...mine.map((n) => [n, bankOf(n)?.[1] || '', 0, []]), ...BANKS.filter((b) => !mine.some((m) => plain(m) === plain(b[0])))];
  sheet({
    title: 'Chọn ngân hàng', cls: 'tall',
    body: `<input class="in" type="search" placeholder="Tìm tên, ví dụ vcb" autocomplete="off" aria-label="Tìm ngân hàng"><div class="banks"></div>`,
    mount: (el, close) => {
      const q = el.querySelector('input'), box = el.querySelector('.banks');
      const draw = () => {
        const k = plain(q.value), raw = q.value.trim();
        const hits = all.filter((b) => !k || plain(b[0] + b[1] + b[3].join('') + (bankOf(b[0])?.[3] || []).join('')).includes(k));
        box.innerHTML = hits.map((b) => `<button data-n="${esc(b[0])}" aria-pressed="${b[0] === current}">${logo(b[0])}<span>${esc(b[0])}</span></button>`).join('')
          + (raw && !all.some((b) => plain(b[0]) === k) ? `<button data-n="${esc(raw)}">${logo(raw)}<span>Dùng tên “${esc(raw)}”</span></button>` : '');
      };
      q.oninput = draw; draw();
      box.onclick = (e) => { const b = e.target.closest('button'); if (b) { close(); done(b.dataset.n); } };
    },
  });
}

/* ---------- phần nhập lãi suất và thời hạn, dùng chung cho thêm, sửa và tái tục ---------- */
const TERMS = [1, 3, 6, 9, 12, 13, 18, 24, 36];
const termFields = (v) => `
  <label class="f"><span>Lãi suất (% một năm)</span><input class="in" name="rate" inputmode="decimal" placeholder="Ví dụ 5,6" autocomplete="off" value="${v.rate ? String(v.rate).replace('.', ',') : ''}"></label>
  <label class="f"><span>Ngày mở sổ</span><input class="in" name="start" type="date" value="${v.start}" required></label>
  <div class="f"><span>Kỳ hạn</span><div class="chips" data-terms>${TERMS.map((n) => `<button type="button" data-n="${n}">${n} tháng</button>`).join('')}<button type="button" data-n="0">Không kỳ hạn</button></div></div>
  <label class="f" data-end><span>Ngày kết thúc</span><input class="in" name="end" type="date" value="${v.end || ''}"></label>`;

function wireTerm(el, value, changed) {
  const start = el.querySelector('[name=start]'), end = el.querySelector('[name=end]'), chips = el.querySelector('[data-terms]');
  let n = value.end === null ? 0 : value.end ? describe({ ...value, rate: 1, principal: 1 }, vnNow()).months : value.months;
  const paint = () => {
    chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.n === n)));
    el.querySelector('[data-end]').hidden = n === 0;
    changed();
  };
  const fill = () => { if (n > 0 && isDay(start.value)) end.value = isoDay(addMonths(parseDay(start.value), n)); };
  chips.onclick = (e) => { const b = e.target.closest('button'); if (b) { n = +b.dataset.n; fill(); paint(); } };
  start.onchange = () => { fill(); paint(); };
  // Ngày kết thúc sửa tay được, ví dụ ngân hàng dời qua cuối tuần.
  end.onchange = () => { n = TERMS.find((k) => isDay(start.value) && isoDay(addMonths(parseDay(start.value), k)) === end.value) ?? null; paint(); };
  if (!end.value) fill();
  paint();
  return () => (n === 0 ? null : end.value);
}
const previewHTML = (b) => {
  let ok = null;
  try { ok = cleanBook({ id: 'x', owner: 'vo', bank: 'x', note: '', ...b }); } catch { return '<p>Điền đủ tiền gửi, lãi suất và ngày để xem tiền lãi dự tính.</p>'; }
  const t = terms(ok);
  return `<div><small>Mỗi ngày</small><b>${dong(t.daily)}</b></div>${t.total === null ? '' : `<div><small>Cả kỳ</small><b>${dong(t.total)}</b></div><div><small>Nhận về</small><b>${dong(ok.principal + t.total)}</b></div>`}`;
};
const moneyInput = (input, changed) => {
  const hint = input.parentElement.querySelector('em');
  input.oninput = () => { const n = digits(input.value); input.value = n ? num(n) : ''; hint.textContent = n >= 1e6 ? compact(n) + ' đồng' : ''; changed?.(); };
  input.oninput();
};

/* ---------- thêm, sửa ---------- */
export function openForm(book = null, owner = 'vo') {
  const v = book || { owner, bank: '', principal: 0, rate: 0, start: isoDay(vnNow()), end: undefined, months: 12, note: '' };
  let who = v.owner, bank = v.bank;
  sheet({
    title: book ? 'Sửa sổ' : 'Thêm sổ mới', cls: 'form',
    body: `
      <div class="f"><span>Sổ của ai?</span><div class="seg" data-who>${['vo', 'chong'].map((o) => `<button type="button" class="${o}" data-o="${o}">${esc(ownerName(o))}</button>`).join('')}</div></div>
      <div class="f"><span>Ngân hàng</span><button type="button" class="in bankpick" data-bank></button></div>
      <label class="f"><span>Tiền gửi <em></em></span><input class="in big" name="principal" inputmode="numeric" placeholder="Ví dụ 100.000.000" autocomplete="off" value="${v.principal || ''}"></label>
      ${termFields(v)}
      <label class="f"><span>Ghi chú (không bắt buộc)</span><input class="in" name="note" maxlength="80" placeholder="Ví dụ tiền mua nhà" value="${esc(v.note)}"></label>`,
    foot: `<div class="preview" aria-live="polite"></div><button class="btn wide" data-save>${book ? 'Lưu thay đổi' : 'Lưu sổ'}</button>`,
    mount: (el, close) => {
      const $ = (s) => el.querySelector(s);
      let endOf = () => null;
      const read = () => ({ owner: who, bank, principal: digits($('[name=principal]').value), rate: rateOf($('[name=rate]').value), start: $('[name=start]').value, end: endOf(), note: $('[name=note]').value });
      const show = () => { $('.preview').innerHTML = previewHTML({ ...read(), bank: 'x' }); };
      const paintWho = () => el.querySelectorAll('[data-o]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.o === who)));
      const paintBank = () => { $('[data-bank]').innerHTML = bank ? `${logo(bank, 's')}<b>${esc(bank)}</b><span>Đổi</span>` : `<span class="ph">Chọn ngân hàng</span>${ICON.next}`; };
      paintWho(); paintBank();
      $('[data-who]').onclick = (e) => { const b = e.target.closest('button'); if (b) { who = b.dataset.o; paintWho(); } };
      $('[data-bank]').onclick = () => pickBank(bank, (n) => { bank = n; paintBank(); });
      moneyInput($('[name=principal]'), show);
      $('[name=rate]').oninput = show;
      endOf = wireTerm(el, v, () => show());
      show();
      $('[data-save]').onclick = (e) => busy(e.currentTarget, async () => {
        const next = cleanBook({ ...read(), id: book?.id || newId(), ...(book?.closed ? { closed: book.closed } : {}) });
        await save([{ t: 'put', book: next }]);
        close();
        if (book) toast('Đã lưu'); else { party(); toast('Heo có thêm sổ mới rồi!'); }
      });
    },
  });
}

/* ---------- tái tục ---------- */
function openRenew(b) {
  const t = terms(b), d = describe(b, vnNow()), end = isoDay(t.end);
  const v = { rate: b.rate, start: end, end: d.months ? isoDay(addMonths(t.end, d.months)) : isoDay(t.end + (t.end - t.start)) };
  let withInterest = true;
  sheet({
    title: 'Tái tục sổ', cls: 'form',
    body: `
      <label class="f"><span>Tiền lãi kỳ vừa rồi <em></em></span><input class="in big" name="interest" inputmode="numeric" value="${Math.round(t.total)}"></label>
      <div class="f"><span>Tiền lãi này</span><div class="seg" data-add><button type="button" data-v="1">Gộp vào tiền gửi</button><button type="button" data-v="0">Rút ra xài</button></div></div>
      <div class="sum"><small>Tiền gửi kỳ mới</small><b class="amt"></b></div>
      ${termFields(v)}`,
    foot: '<div class="preview" aria-live="polite"></div><button class="btn wide" data-save>Tái tục</button>',
    mount: (el, close) => {
      const $ = (s) => el.querySelector(s);
      let endOf = () => null;
      const principal = () => b.principal + (withInterest ? digits($('[name=interest]').value) : 0);
      const read = () => ({ owner: b.owner, bank: b.bank, note: b.note, principal: principal(), rate: rateOf($('[name=rate]').value), start: $('[name=start]').value, end: endOf() });
      const show = () => {
        $('.sum b').textContent = dong(principal());
        el.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String((x.dataset.v === '1') === withInterest)));
        $('.preview').innerHTML = previewHTML(read());
      };
      $('[data-add]').onclick = (e) => { const x = e.target.closest('button'); if (x) { withInterest = x.dataset.v === '1'; show(); } };
      moneyInput($('[name=interest]'), () => show());
      $('[name=rate]').oninput = show;
      endOf = wireTerm(el, v, () => show());
      show();
      $('[data-save]').onclick = (e) => busy(e.currentTarget, async () => {
        const old = cleanBook({ ...b, closed: { date: end, interest: digits($('[name=interest]').value) } });
        await save([{ t: 'put', book: old }, { t: 'put', book: cleanBook({ ...read(), id: newId() }) }]);
        close(); coinRain(30, 0.8); party(); toast('Đã tái tục, heo ăn tiếp!');
      });
    },
  });
}

/* ---------- tất toán ---------- */
function openClose(b) {
  const now = vnNow(), t = terms(b), d = describe(b, now), due = d.status === 'due';
  const day = isoDay(due ? t.end : Math.max(floorDay(now), t.start));
  sheet({
    title: 'Tất toán sổ', cls: 'form small',
    body: `<p>${due ? 'Bạn đã rút tiền ra khỏi sổ này.' : 'Sổ chưa đến hạn, ngân hàng thường trả lãi thấp hơn khi rút trước. Bạn nhập đúng số lãi thực nhận nhé.'}</p>
      <label class="f"><span>Tiền lãi thực nhận <em></em></span><input class="in big" name="interest" inputmode="numeric" value="${due ? Math.round(t.total) : ''}" placeholder="0"></label>
      <label class="f"><span>Ngày rút tiền</span><input class="in" type="date" name="date" value="${day}"></label>`,
    foot: '<button class="btn soft" data-close>Để sau</button><button class="btn" data-save>Tất toán</button>',
    mount: (el, close) => {
      moneyInput(el.querySelector('[name=interest]'));
      el.querySelector('[data-save]').onclick = (e) => busy(e.currentTarget, async () => {
        await save([{ t: 'put', book: cleanBook({ ...b, closed: { date: el.querySelector('[name=date]').value, interest: digits(el.querySelector('[name=interest]').value) } }) }]);
        close(); coinRain(60, 1); party(); toast('Thu hoạch xong! Tiền lãi vẫn được cộng vào tổng.');
      });
    },
  });
}

/* ---------- chuyển từ app cũ, khôi phục ---------- */
export function openImport() {
  sheet({
    title: 'Chuyển sổ từ app cũ', cls: 'form',
    body: `<ol class="steps"><li>Mở app cũ trên iPhone, vào <b>Cài đặt</b>, chọn <b>Sao lưu dữ liệu</b>.</li><li>Bấm <b>Sao chép dữ liệu</b>.</li><li>Quay lại đây, giữ ngón tay vào ô dưới và chọn <b>Dán</b>.</li></ol>
      <textarea class="in" rows="5" placeholder="Dán vào đây" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
      <button class="btn soft wide" data-file>${ICON.load}Hoặc chọn file sao lưu</button><input type="file" accept=".json,application/json" hidden><div class="found" aria-live="polite"></div>`,
    foot: '<button class="btn wide" data-save disabled>Chuyển sang app mới</button>',
    mount: (el, close) => {
      const area = el.querySelector('textarea'), file = el.querySelector('input'), found = el.querySelector('.found'), btn = el.querySelector('[data-save]');
      let ready = null;
      const check = () => {
        ready = null; found.className = 'found';
        if (area.value.trim()) {
          try {
            ready = readBackup(area.value);
            found.innerHTML = ready.books.map((b) => `<div class="part">${logo(b.bank, 'xs')}<span>${esc(b.bank)} ${ownerTag(b.owner)}</span><b>${dong(b.principal)}</b></div>`).join('');
            btn.textContent = `Chuyển ${ready.books.length} sổ sang app mới`;
          } catch (e) { found.className = 'found bad'; found.textContent = e.message; }
        } else found.textContent = '';
        btn.disabled = !ready?.books.length;
      };
      area.oninput = check;
      el.querySelector('[data-file]').onclick = () => file.click();
      file.onchange = async () => { if (file.files[0]) { area.value = await file.files[0].text(); check(); } };
      btn.onclick = async () => {
        if (data.books.length && !await ask({ title: 'Thay toàn bộ sổ hiện có?', text: `App đang có ${data.books.length} sổ. Các sổ này sẽ được thay bằng ${ready.books.length} sổ bạn vừa dán.`, ok: 'Thay hết', danger: true })) return;
        busy(btn, async () => { await save([{ t: 'replace', ...ready }]); close(); coinRain(60, 1.2); party(); toast(`Đã chuyển ${ready.books.length} sổ`); });
      };
    },
  });
}
