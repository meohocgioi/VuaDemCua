import { DAY, floorDay, terms } from '../src/js/calc.js';
import { dong } from '../src/js/format.js';

// Nội dung nhắc cho ngày hôm nay: sổ đáo hạn ngày mai và sổ đáo hạn đúng hôm nay.
export function reminders({ books, names }, now) {
  const today = floorDay(now);
  const out = [];
  for (const b of books) {
    const t = terms(b);
    if (b.closed || t.end === null) continue;
    const left = Math.round((t.end - today) / DAY);
    if (left !== 0 && left !== 1) continue;
    const sum = dong(b.principal + t.total);
    out.push({
      tag: `${b.id}-${left}`,
      title: left ? `Ngày mai sổ ${b.bank} đáo hạn` : `Hôm nay sổ ${b.bank} đáo hạn 🎉`,
      body: `Sổ của ${names[b.owner]}: gốc và lãi tổng cộng ${sum}.`,
    });
  }
  return out;
}
