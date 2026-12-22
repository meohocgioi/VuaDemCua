// Dữ liệu cho widget iPhone: chỉ những con số widget cần vẽ, không có ghi chú, tên người, mã sổ hay hai link của app.
import { terms } from '../src/js/calc.js';
import { BANKS } from '../src/js/banks.js';
import { plain } from '../src/js/format.js';

const logos = new Map();
for (const [name, , at, aliases] of BANKS) for (const k of [name, ...aliases]) logos.set(plain(k), at);
const VN_OFFSET = 7 * 3_600_000; // calc.js dùng giờ tường Việt Nam, widget cần thời điểm thật

export function widgetFeed({ books }) {
  return {
    books: books.filter((b) => !b.closed).map((b) => {
      const t = terms(b);
      return {
        owner: b.owner, sum: b.principal, daily: t.daily,
        start: t.start - VN_OFFSET, end: t.end === null ? null : t.end - VN_OFFSET,
        bank: b.bank, logo: logos.get(plain(b.bank)) ?? -1,
      };
    }),
  };
}
