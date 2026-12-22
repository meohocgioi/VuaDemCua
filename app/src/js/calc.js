// Mọi phép tính ngày và tiền lãi. Dùng chung cho cả trình duyệt lẫn máy chủ.
// Thời gian luôn theo giờ Việt Nam: "giờ tường" = UTC + 7, lưu dưới dạng mili giây
// rồi đọc bằng các hàm UTC, nên kết quả không phụ thuộc múi giờ của máy.

export const DAY = 86_400_000;
const VN_OFFSET = 7 * 3_600_000;

export const vnNow = (t = Date.now()) => t + VN_OFFSET;
export const floorDay = (ms) => Math.floor(ms / DAY) * DAY;
export const parseDay = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export function isDay(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDay(parseDay(s)) === s;
}

// Cộng tháng, giữ ngày; nếu tháng đích ngắn hơn thì lấy ngày cuối tháng (31/01 + 1 tháng = 28/02).
export function addMonths(ms, n) {
  const d = new Date(ms);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), last));
}

export const monthStart = (ms, shift = 0) => {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + shift, 1);
};

// Số tháng tròn giữa hai ngày, hoặc null nếu kỳ hạn không tròn tháng.
export function termMonths(start, end) {
  const a = new Date(start), b = new Date(end);
  const n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  return n > 0 && addMonths(start, n) === end ? n : null;
}

const cache = new WeakMap();

// Phần không đổi theo thời gian của một sổ.
export function terms(b) {
  let t = cache.get(b);
  if (t) return t;
  const start = parseDay(b.start);
  const end = b.end ? parseDay(b.end) : null;
  const daily = (b.principal * b.rate) / 100 / 365;
  const total = end === null ? null : (daily * (end - start)) / DAY;
  let stop = end ?? Infinity;
  let scale = 1;
  let lump = null;
  if (b.closed) {
    // Sổ đã tất toán: tổng lãi phải khớp đúng số tiền thực nhận (rút trước hạn thường ít hơn).
    stop = Math.min(stop, Math.max(start, parseDay(b.closed.date)));
    const theory = (daily * (stop - start)) / DAY;
    if (theory > 0) scale = b.closed.interest / theory;
    else lump = { at: stop, amount: b.closed.interest };
  }
  t = { start, end, stop, daily, total, scale, lump };
  cache.set(b, t);
  return t;
}

// Tiền lãi sinh ra trong khoảng [from, to).
export function earnedBetween(b, from, to) {
  const t = terms(b);
  if (t.lump) return t.lump.at >= from && t.lump.at < to ? t.lump.amount : 0;
  const a = Math.max(from, t.start), z = Math.min(to, t.stop);
  return z > a ? ((t.daily * (z - a)) / DAY) * t.scale : 0;
}

export const earned = (b, now) => earnedBetween(b, -Infinity, now);

export function status(b, now) {
  if (b.closed) return 'closed';
  const t = terms(b);
  if (t.end !== null && now >= t.end) return 'due';
  return now < t.start ? 'waiting' : 'active';
}

// Tất cả con số cần hiện cho một sổ tại thời điểm now (giờ Việt Nam).
export function describe(b, now) {
  const t = terms(b);
  const today = floorDay(now);
  const st = status(b, now);
  const span = t.end === null ? null : t.end - t.start;
  return {
    ...t,
    status: st,
    earned: earned(b, now),
    today: earnedBetween(b, today, now),
    monthExpected: earnedBetween(b, monthStart(now), monthStart(now, 1)),
    progress: span === null ? null : Math.min(1, Math.max(0, (now - t.start) / span)),
    daysLeft: t.end === null ? null : Math.round((t.end - today) / DAY),
    months: t.end === null ? null : termMonths(t.start, t.end),
    days: span === null ? null : Math.round(span / DAY),
  };
}

// Số tổng hợp cho một nhóm sổ.
export function summary(books, now) {
  const today = floorDay(now), m0 = monthStart(now), m1 = monthStart(now, 1);
  const s = { lifetime: 0, today: 0, month: 0, monthExpected: 0, term: 0, termEarned: 0, principal: 0, daily: 0, open: 0, rate: 0 };
  for (const b of books) {
    const t = terms(b), st = status(b, now);
    s.lifetime += earned(b, now);
    s.today += earnedBetween(b, today, now);
    s.month += earnedBetween(b, m0, now);
    s.monthExpected += earnedBetween(b, m0, m1);
    if (st === 'closed') continue;
    s.open += 1;
    s.principal += b.principal;
    s.rate += b.principal * b.rate;
    if (st === 'active') s.daily += t.daily;
    if (t.total !== null) { s.term += t.total; s.termEarned += earned(b, now); }
  }
  s.rate = s.principal ? s.rate / s.principal : 0;
  return s;
}

// Các sổ còn mở, sổ đáo hạn sớm nhất lên trước, sổ không kỳ hạn xuống cuối.
export function openBooks(books) {
  const key = (b) => terms(b).end ?? Infinity;
  return books.filter((b) => !b.closed).sort((a, b) => key(a) - key(b) || b.principal - a.principal);
}
