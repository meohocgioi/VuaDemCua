// Máy chủ giả cho bản xem thử: số liệu mẫu nằm trong trang, tải lại trang là về như cũ.
import { applyOps } from './model.js';
import { prefs } from './store.js';
import { DAY, addMonths, floorDay, isoDay, vnNow } from './calc.js';

const today = floorDay(vnNow());
// [chủ sổ, ngân hàng, tiền gốc, lãi suất, kỳ hạn (tháng), còn mấy ngày nữa đáo hạn, ghi chú]
const SAMPLE = [
  ['vo', 'Vietcombank', 300e6, 4.7, 12, 240, 'Dự phòng'],
  ['vo', 'Techcombank', 500e6, 5.6, 13, 333, ''],
  ['vo', 'MBBank', 150e6, 5.2, 6, 1, ''],
  ['chong', 'BIDV', 700e6, 5, 12, 50, 'Tiền mua nhà'],
  ['chong', 'ACB', 250e6, 5.4, 9, 236, 'Tiền mua nhà'],
  ['chong', 'Sacombank', 120e6, 4.9, 6, 95, 'Học phí'],
];
let home = {
  names: { vo: 'Vợ', chong: 'Chồng' },
  books: SAMPLE.map(([owner, bank, principal, rate, months, left, note], i) => {
    const end = today + left * DAY;
    return { id: `mau${i}`, owner, bank, principal, rate, start: isoDay(addMonths(end, -months)), end: isoDay(end), note };
  }),
};
let rev = 1;
const state = () => ({ rev, role: 'edit', ...home, pushKey: '', editToken: 'xem-thu', viewToken: 'xem-thu' });
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

window.fetch = async (path, { method = 'GET', body } = {}) => {
  if (path === '/api/state') return json(200, state());
  if (path === '/api/ops' && method === 'POST') {
    try { home = applyOps(home, JSON.parse(body).ops); rev++; return json(200, state()); } catch (e) { return json(400, { error: e.message }); }
  }
  return json(400, { error: 'Bản xem thử chưa có phần này' });
};
prefs.all.noInstall = true;
