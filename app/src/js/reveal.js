// Màn chào mỗi ngày: từ lần mở app trước tới giờ heo đã ăn thêm được bao nhiêu.
import { DAY, earned, vnNow } from './calc.js';
import { esc } from './format.js';
import { Odometer, rollTo } from './odometer.js';
import { hop, levelOf, pigSVG } from './pig.js';
import { coinRain, confetti, ding } from './fx.js';
import { reduced } from './ticker.js';
import { data, prefs } from './store.js';
import { seasonOf } from './scene.js';

const totalAt = (t) => data.books.reduce((s, b) => s + earned(b, t), 0);

export function dailyReveal(done) {
  const now = vnNow(), seen = prefs.get('seen', null);
  prefs.set('seen', now);
  const first = seen === null;
  const total = totalAt(now), gain = first ? total : total - totalAt(seen);
  if (!data.books.length || gain < 1 || (!first && Math.floor(seen / DAY) === Math.floor(now / DAY)) || prefs.get('hidden', false)) return done();

  const days = first ? 0 : Math.floor(now / DAY) - Math.floor(seen / DAY);
  const el = document.createElement('button');
  el.className = 'reveal';
  el.setAttribute('aria-label', 'Chạm để vào app');
  el.innerHTML = `<span class="rays" aria-hidden="true"></span>
    <span class="reveal-t">${first ? `Chào ${esc(data.role === 'view' ? data.names.vo : 'bạn')}! Đến giờ nhà mình đã có` : days === 1 ? 'Từ hôm qua tới giờ, heo ăn thêm được' : `${days} ngày qua, heo ăn thêm được`}</span>
    <span class="odo-xl plus-sign"></span>
    <span class="reveal-s">tiền lãi${first ? ' tiết kiệm' : ''}</span>
    <span class="pig">${pigSVG({ level: levelOf(total).i, season: seasonOf(now) })}</span>
    <span class="tap">Chạm để vào xem</span>`;
  document.body.append(el);
  const odo = new Odometer(el.querySelector('.odo-xl'));
  odo.set(0);
  const pig = el.querySelector('.pig');
  coinRain(54, 1.7); setTimeout(() => ding(0), 80);
  rollTo(0, () => gain, reduced() ? 1 : 2100, (v) => odo.set(v), () => { hop(pig); confetti(80); ding(4); });
  let left = false;
  el.onclick = () => { if (left) return; left = true; el.classList.add('out'); setTimeout(() => el.remove(), 420); done(); };
  el.focus({ preventScroll: true });
}
