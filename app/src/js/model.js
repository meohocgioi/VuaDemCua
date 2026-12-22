// Kiểm tra và làm sạch dữ liệu. Máy chủ dùng để chặn dữ liệu sai, trình duyệt dùng khi nhập sổ cũ.
import { addMonths, isDay, isoDay, parseDay } from './calc.js';

export const OWNERS = ['vo', 'chong'];
export const LIMITS = { books: 500, principal: 1e13, rate: 100, bank: 60, note: 80, name: 24 };

class Invalid extends Error {}
export const isInvalid = (e) => e instanceof Invalid;
const need = (ok, msg) => { if (!ok) throw new Invalid(msg); };
const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function cleanBook(b) {
  need(b && typeof b === 'object', 'Sổ không hợp lệ');
  need(typeof b.id === 'string' && /^[\w-]{1,40}$/.test(b.id), 'Mã sổ không hợp lệ');
  need(OWNERS.includes(b.owner), 'Chưa chọn chủ sổ');
  const bank = text(b.bank, LIMITS.bank);
  need(bank, 'Chưa chọn ngân hàng');
  const principal = Math.round(Number(b.principal));
  need(principal > 0 && principal <= LIMITS.principal, 'Tiền gốc không hợp lệ');
  const rate = Math.round(Number(b.rate) * 1000) / 1000;
  need(rate > 0 && rate <= LIMITS.rate, 'Lãi suất không hợp lệ');
  need(isDay(b.start), 'Ngày mở sổ không hợp lệ');
  const end = b.end ?? null;
  need(end === null || (isDay(end) && end > b.start), 'Ngày kết thúc phải sau ngày mở sổ');
  const out = { id: b.id, owner: b.owner, bank, principal, rate, start: b.start, end, note: text(b.note, LIMITS.note) };
  if (b.closed) {
    const interest = Math.round(Number(b.closed.interest));
    need(isDay(b.closed.date) && b.closed.date >= b.start, 'Ngày tất toán không hợp lệ');
    need(interest >= 0 && interest <= LIMITS.principal, 'Tiền lãi thực nhận không hợp lệ');
    out.closed = { date: b.closed.date, interest };
  }
  return out;
}

export function cleanNames(n) {
  return { vo: text(n?.vo, LIMITS.name) || 'Vợ', chong: text(n?.chong, LIMITS.name) || 'Chồng' };
}

// Đọc file sao lưu: nhận cả định dạng app cũ (kỳ hạn tính bằng tháng) lẫn app mới (có sẵn ngày kết thúc).
export function readBackup(raw) {
  let s;
  try { s = JSON.parse(raw); } catch { throw new Invalid('Nội dung dán vào chưa đúng, bạn thử sao chép lại từ app cũ nhé'); }
  need(s && Array.isArray(s.books), 'Không tìm thấy sổ nào trong nội dung này');
  need(s.books.length <= LIMITS.books, 'Quá nhiều sổ');
  const seen = new Set();
  const books = s.books.map((b) => {
    let id = typeof b?.id === 'string' && /^[\w-]{1,40}$/.test(b.id) ? b.id : newId();
    if (seen.has(id)) id = newId();
    seen.add(id);
    let end = b?.end ?? null;
    if (b?.end === undefined && Number(b?.term) > 0 && isDay(b?.start)) end = isoDay(addMonths(parseDay(b.start), Math.round(Number(b.term))));
    return cleanBook({ ...b, id, end });
  });
  return { names: cleanNames(s.names), books };
}

// Áp một danh sách thay đổi lên dữ liệu, trả về bản mới (không sửa bản cũ).
export function applyOps(data, ops) {
  need(Array.isArray(ops) && ops.length > 0 && ops.length <= 50, 'Yêu cầu không hợp lệ');
  let { names, books } = data;
  for (const op of ops) {
    if (op?.t === 'put') {
      const b = cleanBook(op.book);
      const i = books.findIndex((x) => x.id === b.id);
      books = i < 0 ? [...books, b] : books.map((x, k) => (k === i ? b : x));
    } else if (op?.t === 'del') {
      books = books.filter((x) => x.id !== op.id);
    } else if (op?.t === 'names') {
      names = cleanNames(op.names);
    } else if (op?.t === 'replace') {
      ({ names, books } = readBackup(JSON.stringify({ names: op.names, books: op.books })));
    } else need(false, 'Yêu cầu không hợp lệ');
  }
  need(books.length <= LIMITS.books, 'Quá nhiều sổ');
  return { names, books };
}
