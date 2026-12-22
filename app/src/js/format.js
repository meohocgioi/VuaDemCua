// Cách viết số tiền và ngày tháng kiểu Việt Nam.
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const NBSP = '\u00a0';

export const num = (n) => nf.format(Math.round(n));
export const dong = (n) => num(n) + NBSP + '₫';

const trim = (v, d) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(v);

// "1,25 tỷ", "312,5 triệu", "82.500"
export function compact(n) {
  const a = Math.abs(n);
  if (a >= 999_995_000) return trim(n / 1e9, 2) + NBSP + 'tỷ';
  if (a >= 1e6) return trim(n / 1e6, a >= 1e8 ? 1 : 2) + NBSP + 'triệu';
  return num(n);
}
// Nhãn ngắn trên biểu đồ: "9,2tr", "350k"
export function tiny(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return trim(n / 1e9, 1) + 'tỷ';
  if (a >= 1e6) return trim(n / 1e6, a >= 1e7 ? 0 : 1) + 'tr';
  if (a >= 1e3) return trim(n / 1e3, 0) + 'k';
  return num(n);
}
export const pct = (r) => trim(r, 3) + '%';

export const date = (ms) => {
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};
const WEEK = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const weekday = (ms) => WEEK[new Date(ms).getUTCDay()];
export const longDate = (ms) => `${weekday(ms)}, ${new Date(ms).getUTCDate()}/${new Date(ms).getUTCMonth() + 1}`;

export function countdown(days) {
  if (days < 0) return `Đã đáo hạn ${-days} ngày`;
  if (days === 0) return 'Đáo hạn hôm nay';
  if (days === 1) return 'Ngày mai đáo hạn';
  return `Còn ${num(days)} ngày`;
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, '');
