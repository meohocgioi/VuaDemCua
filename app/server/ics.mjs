// Lịch nhắc đáo hạn (iCalendar). iPhone đăng ký một lần rồi tự cập nhật khi có sổ mới.
import { DAY, isoDay, terms, vnNow, floorDay } from '../src/js/calc.js';
import { dong } from '../src/js/format.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

// Chuẩn iCalendar giới hạn mỗi dòng 75 byte; cắt theo ký tự để không làm vỡ chữ tiếng Việt.
function fold(line) {
  const out = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (size + n > 74) { out.push(cur); cur = ' '; size = 1; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

function event({ uid, day, title, body, rev }) {
  const at = day + 3_600_000; // 08:00 giờ Việt Nam = 01:00 UTC
  return [
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp(Date.now())}`, `SEQUENCE:${rev}`,
    `DTSTART:${stamp(at)}`, `DTEND:${stamp(at + 30 * 60_000)}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(body)}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0S', 'END:VALARM',
    'END:VEVENT',
  ];
}

export function calendar({ books, names, rev }, now = vnNow()) {
  const oldest = floorDay(now) - 30 * DAY;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//So Tiet Kiem//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Sổ tiết kiệm', 'X-WR-TIMEZONE:Asia/Ho_Chi_Minh', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
  ];
  for (const b of books) {
    const t = terms(b);
    if (b.closed || t.end === null || t.end < oldest) continue;
    const who = `${b.bank} của ${names[b.owner]}`;
    const body = `Gốc ${dong(b.principal)}, lãi ${dong(t.total)}. Tổng nhận ${dong(b.principal + t.total)}.`;
    const key = `${b.id}-${isoDay(t.end)}`;
    lines.push(
      ...event({ uid: `${key}-truoc@sotietkiem`, day: t.end - DAY, title: `Ngày mai đáo hạn sổ ${who}`, body, rev }),
      ...event({ uid: `${key}@sotietkiem`, day: t.end, title: `Hôm nay đáo hạn sổ ${who}`, body, rev }),
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
