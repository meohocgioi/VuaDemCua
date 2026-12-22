// Khung cảnh đầu trang: bầu trời theo giờ, con số đang chạy và chú heo ăn từng đồng xu.
import { DAY, summary, vnNow, describe, openBooks } from './calc.js';
import { compact, countdown, dong, esc, longDate, num } from './format.js';
import { Odometer, rollTo } from './odometer.js';
import { hop, levelOf, munch, pigSVG } from './pig.js';
import { coinBurst, ding } from './fx.js';
import { every, reduced } from './ticker.js';
import { data, prefs } from './store.js';
import { ICON } from './icons.js';

const hourOf = (now) => (now % DAY) / 3_600_000;
export function skyOf(now) {
  const force = prefs.get('sky', 'auto');
  if (force !== 'auto') return force;
  const h = hourOf(now);
  return h < 5 || h >= 18.5 ? 'night' : h < 7.5 ? 'dawn' : h < 16.5 ? 'day' : 'dusk';
}
export function seasonOf(now) {
  const d = new Date(now), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  if (md >= 1215 && md <= 1226) return 'noel';
  // Ba tuần quanh mùng 1 Tết.
  const tet = { 2027: Date.UTC(2027, 1, 6), 2028: Date.UTC(2028, 0, 26), 2029: Date.UTC(2029, 1, 13), 2030: Date.UTC(2030, 1, 2) }[d.getUTCFullYear()];
  return tet && now > tet - 12 * DAY && now < tet + 10 * DAY ? 'tet' : '';
}
const sleepy = (now) => { const h = hourOf(now); return h >= 22 || h < 5; };

const cloud = (cls) => `<svg class="cloud ${cls}" viewBox="0 0 160 70" aria-hidden="true"><path d="M30 62a22 22 0 0 1 2-44 34 34 0 0 1 62-8 26 26 0 0 1 36 18 18 18 0 0 1 2 34z"/></svg>`;
const flower = (x, y, c, d) => `<g class="flower" style="transform-origin:${x}px ${y + 16}px;animation-delay:${d}s"><path d="M${x} ${y}v17" stroke="#3f9b52" stroke-width="3" stroke-linecap="round"/><g fill="${c}"><circle cx="${x - 5}" cy="${y - 2}" r="4.6"/><circle cx="${x + 5}" cy="${y - 2}" r="4.6"/><circle cx="${x}" cy="${y - 7}" r="4.6"/><circle cx="${x - 3}" cy="${y + 3}" r="4.6"/><circle cx="${x + 3}" cy="${y + 3}" r="4.6"/></g><circle cx="${x}" cy="${y - 1}" r="3.4" fill="#ffd34d"/></g>`;
const coin = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#d98500"/><circle cx="20" cy="20" r="17" fill="#ffcb3a"/><circle cx="20" cy="20" r="13" fill="none" stroke="#e39a10" stroke-width="2"/><path d="M11 11q5-5 11-4" stroke="#fff6c9" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M23 13v13M17.5 16.5H26M23 20.4a4.4 4.4 0 1 0 0 3.2M16 29h9" stroke="#a86400" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';

const scatter = (n, f) => Array.from({ length: n }, (_, i) => f((i * 61.8) % 100, (i * 38.2 + 7) % 100, i)).join('');
const fall = (season) => (season ? `<div class="fall ${season}">${scatter(16, (x, y, i) => `<i style="left:${x}%;animation-delay:${-(y / 9).toFixed(1)}s;animation-duration:${8 + (i % 5) * 1.7}s;--s:${0.6 + (i % 4) * 0.22}"></i>`)}</div>` : '');

export function heroHTML(now) {
  const season = seasonOf(now);
  return `
  <div class="sky" aria-hidden="true">
    <div class="stars">${scatter(30, (x, y, i) => `<i style="left:${x}%;top:${y * 0.62}%;animation-delay:${(i % 7) * 0.5}s"></i>`)}</div>
    <div class="orb"></div>
    ${cloud('c1')}${cloud('c2')}${cloud('c3')}
    ${fall(season)}
  </div>
  <div class="hero-top">
    <div class="hello"><b id="hello"></b><span>${longDate(now)}</span></div>
    <button class="round" data-act="hide" id="btnEye" aria-label="Ẩn hoặc hiện số tiền"></button>
    <button class="round" data-act="settings" aria-label="Cài đặt">${ICON.gear}</button>
  </div>
  <div class="hero-num">
    <div class="hero-label">Tiền lãi hôm nay</div>
    <div class="odo-xl" id="odoToday"></div>
    <div class="hero-rate" id="heroRate"></div>
  </div>
  <div class="stage">
    <svg class="hill" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true"><path class="h1" d="M0 70Q90 14 200 50T400 34V150H0z"/><path class="h2" d="M0 104Q120 58 230 82T400 74V150H0z"/></svg>
    <svg class="flowers" viewBox="0 0 400 80" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${flower(34, 44, '#ff8fb1', 0)}${flower(62, 56, '#fff', -1.1)}${flower(338, 46, '#fff', -0.6)}${flower(368, 54, '#ff8fb1', -1.7)}${flower(312, 60, '#ffb14d', -2.2)}</svg>
    <div class="lane" id="lane"></div>
    <button class="pig" id="pig" data-act="pig" aria-label="Chọc heo"></button>
    <button class="bubble" id="bubble" data-act="pig" aria-live="polite"></button>
  </div>`;
}

const UNITS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const ITEMS = [[45_000, 'ly trà sữa'], [50_000, 'tô phở'], [25_000, 'ổ bánh mì'], [35_000, 'ly cà phê sữa đá'], [30_000, 'cây kem'], [60_000, 'suất bún chả']];
const POKES = ['Ụt ịt! Nhột quá!', 'Heo đang ăn mà!', 'Hihi, ví nhà mình khoẻ ghê!', 'Chọc nữa là heo béo thêm đó nha!', 'Leng keng leng keng!', 'Yêu cả nhà!', 'Cho heo xin thêm một sổ nữa nha?'];

export class Scene {
  constructor(root, scope) {
    this.root = root; this.scope = scope; this.poke = 0; this.line = 0; this.stops = [];
    this.build();
  }

  books() { const s = this.scope(); return s === 'all' ? data.books : data.books.filter((b) => b.owner === s); }

  build() {
    const now = vnNow();
    this.day = Math.floor(now / DAY); this.look = '';
    this.root.innerHTML = heroHTML(now);
    this.$ = (id) => this.root.querySelector(`#${id}`);
    this.odo = new Odometer(this.$('odoToday'));
    this.dress(now);
    this.refresh();
    this.stops.forEach((s) => s());
    this.stops = [
      every(16, (t) => { if (!this.rolling) this.odo.set(summary(this.books(), t).today); }),
      every(250, (t) => this.feed(t)),
      every(9000, () => this.say()),
      every(30_000, (t) => { if (Math.floor(t / DAY) !== this.day) this.build(); else this.dress(t); }),
    ];
  }

  // Trang phục và bầu trời đổi theo giờ, theo mùa và theo cấp độ.
  dress(now) {
    const sky = skyOf(now), sleep = sleepy(now), season = seasonOf(now);
    const level = levelOf(summary(data.books, now).lifetime).i;
    document.documentElement.dataset.sky = sky;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = { night: '#131a45', dawn: '#ffc9b0', dusk: '#ff9f7c', day: '#8fd6f7' }[sky];
    const look = `${sleep}${season}${level}`;
    if (look !== this.look) {
      this.look = look; this.sleep = sleep;
      this.$('pig').innerHTML = pigSVG({ level, sleepy: sleep, season }) + (sleep ? '<span class="zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>' : '');
    }
    const h = hourOf(now), part = h < 5 ? 'Khuya rồi' : h < 11 ? 'Chào buổi sáng' : h < 13.5 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : h < 22 ? 'Chào buổi tối' : 'Khuya rồi';
    this.$('hello').textContent = `${part}${data.role === 'view' ? `, ${data.names.vo} ơi` : ''}!`;
  }

  refresh() {
    const s = summary(this.books(), vnNow());
    const perSec = s.daily / 86_400;
    this.unit = perSec > 0 ? UNITS.find((u) => u / perSec >= 2.2) ?? 10_000 : 0;
    this.fed = null;
    this.$('heroRate').innerHTML = s.daily > 0 ? `Mỗi ngày heo ăn <b class="amt">${dong(s.daily)}</b>` : data.books.length ? 'Chưa có sổ nào đang sinh lãi' : 'Thêm sổ đầu tiên để heo bắt đầu ăn nhé';
    const hidden = prefs.get('hidden', false);
    document.documentElement.classList.toggle('is-hidden', hidden);
    this.$('btnEye').innerHTML = hidden ? ICON.eyeOff : ICON.eye;
    this.$('btnEye').setAttribute('aria-pressed', String(hidden));
    this.line = 0; this.say();
  }

  // Cứ kiếm thêm được một "đơn vị" thật thì rơi một đồng xu.
  feed(now) {
    if (!this.unit) return;
    const count = Math.floor(summary(this.books(), now).lifetime / this.unit);
    if (this.fed === null) { this.fed = count; return; }
    if (count > this.fed) { this.fed = count; if (!reduced() && this.root.offsetParent) this.drop(); }
  }

  drop() {
    const lane = this.$('lane'), el = document.createElement('div');
    el.className = 'coin'; el.innerHTML = coin; lane.append(el);
    const h = lane.offsetHeight;
    el.animate([
      { transform: 'translate(-50%,-6px) scale(.2) rotateY(0)', opacity: 0 },
      { transform: 'translate(-50%,4px) scale(1) rotateY(0)', opacity: 1, offset: 0.22, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(-50%,${h}px) scale(1) rotateY(540deg)`, opacity: 1 },
    ], { duration: 980 }).onfinish = () => {
      el.remove();
      munch(this.$('pig'));
      const tag = document.createElement('span');
      tag.className = 'plus amt-hide'; tag.textContent = `+${this.unit < 1 ? String(this.unit).replace('.', ',') : num(this.unit)} ₫`;
      this.$('lane').append(tag);
      tag.animate([{ transform: 'translate(24px,0) scale(.6)', opacity: 0 }, { transform: 'translate(34px,-26px) scale(1)', opacity: 1, offset: 0.25 }, { transform: 'translate(40px,-64px) scale(1)', opacity: 0 }], { duration: 1500, easing: 'ease-out' }).onfinish = () => tag.remove();
    };
  }

  lines(now) {
    const books = this.books(), s = summary(books, now), out = [];
    const list = openBooks(books).map((b) => [b, describe(b, now)]).filter(([, d]) => d.end !== null);
    for (const [b, d] of list) {
      if (d.daysLeft < 0) out.push(`Sổ ${b.bank} đã tới hạn, nhớ ghé ngân hàng nha!`);
      else if (d.daysLeft <= 1) out.push(`${d.daysLeft ? 'Ngày mai' : 'Hôm nay'} sổ ${b.bank} đáo hạn đó!`);
    }
    if (this.sleep) out.push('Khò khò… ngủ mà lãi vẫn chạy nè…');
    if (s.today >= 25_000) {
      const start = Math.floor(now / DAY) % ITEMS.length;
      const [price, name] = [...ITEMS.slice(start), ...ITEMS.slice(0, start)].find(([p]) => s.today >= p);
      out.push(`Từ sáng tới giờ đủ mua ${num(Math.floor(s.today / price))} ${name} rồi!`);
    }
    const soon = list.find(([, d]) => d.daysLeft > 1);
    if (soon) out.push(`${countdown(soon[1].daysLeft)} nữa là sổ ${soon[0].bank} ra quả!`);
    const lv = levelOf(s.lifetime);
    if (lv.next && this.scope() === 'all' && data.books.length) out.push(`Ăn thêm ${compact(lv.next.at - s.lifetime)} nữa là heo thành ${lv.next.name}!`);
    if (!data.books.length) out.push('Heo đói quá, cho heo ăn đi!');
    if (s.monthExpected > 0) out.push(`Tháng này heo sẽ ăn được ${compact(s.monthExpected)} tiền lãi!`);
    return out.length ? out : ['Ụt ịt!'];
  }

  say(text) {
    const all = this.lines(vnNow());
    const t = text ?? all[this.line++ % all.length];
    const b = this.$('bubble');
    if (b.dataset.t === t) return;
    b.dataset.t = t;
    b.classList.toggle('has-amt', !text && /\d/.test(t) && /triệu|tỷ|lãi|Ăn thêm/.test(t));
    b.innerHTML = `<span>${esc(t)}</span>`;
    if (!reduced()) b.animate([{ transform: 'scale(.7) translateY(10px)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
  }

  tickle() {
    const pig = this.$('pig'), r = pig.getBoundingClientRect();
    hop(pig); ding(this.poke);
    coinBurst(r.left + r.width / 2, r.top + r.height * 0.25);
    this.poke++;
    if (this.poke % 2) this.say(POKES[Math.floor(this.poke / 2) % POKES.length]); else this.say();
  }

  // Lăn số từ 0 (hoặc từ một mốc) tới giá trị hiện tại.
  roll(ms = 1600, from = 0) {
    this.rolling = true;
    rollTo(from, () => summary(this.books(), vnNow()).today, reduced() ? 1 : ms, (v) => this.odo.set(v), () => { this.rolling = false; });
  }
}
