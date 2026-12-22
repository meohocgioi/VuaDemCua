import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY, addMonths, describe, earned, earnedBetween, isDay, isoDay, monthStart, parseDay, status, summary, terms, vnNow } from '../src/js/calc.js';

const book = (x) => ({ id: 'a', owner: 'vo', bank: 'ACB', principal: 365_000_000, rate: 5, start: '2026-01-01', end: '2027-01-01', note: '', ...x });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} khác ${b}`);

test('lãi mỗi ngày và cả kỳ tính theo số ngày thực chia 365', () => {
  const t = terms(book());
  near(t.daily, 50_000);
  near(t.total, 50_000 * 365);
});

test('lãi tăng liên tục trong ngày và dừng đúng ngày đáo hạn', () => {
  const b = book();
  near(earned(b, parseDay('2026-01-02') + DAY / 2), 75_000);
  near(earned(b, parseDay('2030-01-01')), terms(b).total);
  assert.equal(earned(b, parseDay('2025-12-31')), 0);
});

test('lãi trong tháng chỉ tính những ngày sổ còn hiệu lực', () => {
  const b = book({ start: '2026-02-10', end: '2026-03-05' });
  near(earnedBetween(b, parseDay('2026-02-01'), parseDay('2026-03-01')), 50_000 * 19);
  near(earnedBetween(b, parseDay('2026-03-01'), parseDay('2026-04-01')), 50_000 * 4);
  assert.equal(earnedBetween(b, parseDay('2026-04-01'), parseDay('2026-05-01')), 0);
});

test('tổng lãi 12 tháng đúng bằng lãi cả kỳ', () => {
  const b = book({ start: '2026-03-17', end: '2027-03-17' });
  let sum = 0;
  for (let i = 0; i < 14; i++) sum += earnedBetween(b, monthStart(parseDay('2026-03-01'), i), monthStart(parseDay('2026-03-01'), i + 1));
  near(sum, terms(b).total);
});

test('sổ tất toán giữ đúng số lãi thực nhận, kể cả khi rút trước hạn', () => {
  const early = book({ closed: { date: '2026-03-01', interest: 120_000 } });
  near(earned(early, parseDay('2026-12-31')), 120_000);
  const sameDay = book({ closed: { date: '2026-01-01', interest: 5_000 } });
  assert.equal(earned(sameDay, parseDay('2026-01-02')), 5_000);
  assert.equal(status(early, parseDay('2026-05-01')), 'closed');
});

test('sổ tất toán vẫn nằm trong tổng lãi nhưng không còn tính vào tiền gửi', () => {
  const now = parseDay('2026-06-01');
  const s = summary([book({ closed: { date: '2026-03-01', interest: 1_000_000 } }), book({ id: 'b', principal: 73_000_000 })], now);
  assert.equal(s.principal, 73_000_000);
  assert.equal(s.open, 1);
  near(s.lifetime, 1_000_000 + 10_000 * 151);
});

test('cộng tháng xử lý tháng thiếu ngày và năm nhuận', () => {
  assert.equal(isoDay(addMonths(parseDay('2026-01-31'), 1)), '2026-02-28');
  assert.equal(isoDay(addMonths(parseDay('2027-08-31'), 6)), '2028-02-29');
  assert.equal(isoDay(addMonths(parseDay('2026-12-22'), 13)), '2028-01-22');
});

test('ngày hôm nay tính theo giờ Việt Nam', () => {
  assert.equal(isoDay(vnNow(Date.parse('2026-12-21T17:00:00Z'))), '2026-12-22');
  assert.equal(isoDay(vnNow(Date.parse('2026-12-21T16:59:59Z'))), '2026-12-21');
});

test('đếm ngày còn lại và nhận ra kỳ hạn tròn tháng', () => {
  const d = describe(book(), parseDay('2026-12-31') + 5 * 3_600_000);
  assert.equal(d.daysLeft, 1);
  assert.equal(d.months, 12);
  assert.equal(describe(book(), parseDay('2027-01-01')).status, 'due');
  assert.equal(describe(book({ end: '2026-01-08' }), parseDay('2026-01-02')).days, 7);
});

test('sổ không kỳ hạn sinh lãi mãi và không có ngày đáo hạn', () => {
  const d = describe(book({ end: null }), parseDay('2028-01-01'));
  assert.equal(d.end, null);
  assert.equal(d.status, 'active');
  near(d.earned, 50_000 * 730);
});

test('từ chối ngày không có thật', () => {
  assert.ok(isDay('2028-02-29'));
  for (const bad of ['2027-02-29', '2026-13-01', '22/12/2026', '', null]) assert.ok(!isDay(bad));
});
