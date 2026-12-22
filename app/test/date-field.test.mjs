import test from 'node:test';
import assert from 'node:assert/strict';
import { dateField, readDay, typeDay } from '../src/js/date-field.js';
import { BANKS, LOGO_COLS, LOGO_ROWS } from '../src/js/banks.js';

test('gõ ngày theo thứ tự Ngày/Tháng/Năm, tự thêm dấu gạch', () => {
  let v = '';
  for (const c of '22122026') v = typeDay(v + c);
  assert.equal(v, '22/12/2026');
  assert.equal(typeDay('1/'), '01/');
  assert.equal(typeDay('01/2/2026'), '01/02/2026');
  assert.equal(typeDay('22/1', false), '22/1'); // đang xoá thì không tự thêm lại
  assert.equal(typeDay('22/12', false), '22/12');
});
test('đọc ngày đã gõ', () => {
  assert.equal(readDay('22/12/2026'), '2026-12-22');
  assert.equal(readDay('5-6-2026'), '2026-06-05'); // mùng 5 tháng 6, không phải 6 tháng 5
  assert.equal(readDay('29/02/2028'), '2028-02-29');
  for (const bad of ['', '22/12', '12/22/2026', '31/02/2026', '29/02/2026', '01/01/0026']) assert.equal(readDay(bad), '', bad);
});
test('ô ngày hiện kiểu Việt Nam và giữ giá trị gốc', () => {
  const html = dateField('Ngày mở sổ', 'start', '2026-12-22');
  assert.match(html, /value="22\/12\/2026"/);
  assert.match(html, /name="start"[^>]*value="2026-12-22"/);
});
test('Standard Chartered có trong danh sách, logo nằm trong ảnh ghép', () => {
  const b = BANKS.find((x) => x[0] === 'Standard Chartered');
  assert.ok(b && b[2] >= 0);
  const used = BANKS.map((x) => x[2]).filter((i) => i >= 0);
  assert.equal(new Set(used).size, used.length);
  assert.ok(Math.max(...used) < LOGO_COLS * LOGO_ROWS);
});
