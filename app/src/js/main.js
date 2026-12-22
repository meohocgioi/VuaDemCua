import { describe, summary, vnNow } from './calc.js';
import { dong, esc } from './format.js';
import { Odometer, rollTo } from './odometer.js';
import { pigSVG } from './pig.js';
import { Scene } from './scene.js';
import { every, reduced } from './ticker.js';
import { canEdit, data, forgetToken, offline, onData, prefs, pull, savedToken, token } from './store.js';
import { busy, sheetOpen, toast } from './ui.js';
import { booksHTML, calendarHTML, homeHTML, inScope } from './views.js';
import { pickMonth } from './chart.js';
import { pickBank } from './banks-chart.js';
import { openBook, openForm, openImport } from './forms.js';
import { checkPush, installed, isIOS, openInstall, openSettings, reminderHTML, turnOnPush } from './settings.js';
import { dailyReveal } from './reveal.js';
import { ICON } from './icons.js';

const app = document.getElementById('app');
let tab = 'home', scope = 'all', scene = null, total = null, rolling = false;

const message = (title, text, extra = '') => {
  app.innerHTML = `<div class="lost"><div class="pig">${pigSVG()}</div><h1>${title}</h1><p>${text}</p>${extra}</div>`;
};

function shell() {
  const t = (id, icon, label) => `<button data-tab="${id}">${ICON[icon]}<span>${label}</span></button>`;
  app.innerHTML = `<div class="app" data-tab="home">
    <aside class="hero" id="hero"></aside>
    <main id="view"></main>
    <nav class="tabs ${canEdit() ? 'has-add' : ''}">${t('home', 'home', 'Hôm nay')}${t('books', 'book', 'Sổ')}${t('cal', 'cal', 'Lịch')}${canEdit() ? `<button class="add" data-act="add" aria-label="Thêm sổ">${ICON.plus}</button>` : ''}</nav>
    <div class="offline" role="status" hidden>Đang mất mạng, app hiện số liệu lần xem trước</div></div>`;
  scene = new Scene(document.getElementById('hero'), () => scope);
}

function render({ enter = false } = {}) {
  const root = app.querySelector('.app'), view = document.getElementById('view');
  root.dataset.tab = tab;
  root.querySelectorAll('[data-tab]').forEach((b) => (b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  root.querySelector('.offline').hidden = !offline;
  view.innerHTML = tab === 'home' ? installHint() + homeHTML(scope) : tab === 'books' ? booksHTML(scope) : calendarHTML(scope, reminderHTML());
  view.classList.toggle('enter', enter);
  const el = document.getElementById('odoTotal');
  total = el && new Odometer(el);
  total?.set(lifetime());
}
const lifetime = () => summary(inScope(scope), vnNow()).lifetime;

function installHint() {
  if (!isIOS || installed() || prefs.get('noInstall', false)) return '';
  return `<section class="block first"><div class="card hint-card"><span class="grow"><b>Cài app ra màn hình chính</b><small>Mở nhanh hơn và nhận được nhắc đáo hạn.</small></span><button class="btn mini" data-act="install">Cách cài</button><button class="x" data-act="noinstall" aria-label="Ẩn gợi ý">${ICON.close}</button></div></section>`;
}

function rollAll(from = 0) {
  scene.roll(1700);
  if (!total) return;
  rolling = true;
  rollTo(from, lifetime, reduced() ? 1 : 2000, (v) => total?.set(v), () => { rolling = false; });
}
function go(next) {
  if (next === tab) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
  tab = next; render({ enter: true }); scrollTo(0, 0);
}
const refresh = () => { scene.dress(vnNow()); scene.refresh(); render(); };

const ACTS = {
  pig: () => scene.tickle(),
  settings: () => openSettings(refresh),
  hide: () => { prefs.set('hidden', !prefs.get('hidden', false)); scene.refresh(); },
  add: () => openForm(null, scope === 'chong' ? 'chong' : 'vo'),
  import: openImport,
  install: openInstall,
  noinstall: () => { prefs.set('noInstall', true); render(); },
  push: (b) => busy(b, async () => { await turnOnPush(); render(); toast('Đã bật, heo sẽ nhắc bạn'); }),
};
app.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.act) ACTS[d.act]?.(b);
  else if (d.tab) go(d.tab);
  else if (d.book) openBook(d.book);
  else if (d.month) pickMonth(document.getElementById('chart'), inScope(scope), vnNow(), +d.month);
  else if (d.col) pickBank(document.getElementById('banks'), inScope(scope), vnNow(), +d.col);
  else if (d.scope && d.scope !== scope) { scope = d.scope; scene.refresh(); render(); rollAll(); }
});

// Các con số nhỏ trong trang cũng tự tăng.
function live(now) {
  if (total && !rolling) total.set(lifetime());
  for (const el of document.querySelectorAll('[data-live]')) {
    if (el.dataset.live === 'month') el.textContent = dong(summary(inScope(scope), now).month);
    else {
      const b = data.books.find((x) => x.id === el.dataset.id);
      if (!b) continue;
      const v = describe(b, now).earned;
      el.textContent = 'fine' in el.dataset ? `${v.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0₫` : dong(v);
    }
  }
}

function start(reveal) {
  shell();
  render({ enter: true });
  every(60, live);
  if (reveal) { scene.rolling = true; rolling = true; scene.odo.set(0); total?.set(0); dailyReveal(() => rollAll()); }
  checkPush().then(() => { if (tab === 'cal') render(); });
}

const lost = () => {
  forgetToken();
  message('Link này không còn dùng được', 'Link có thể đã được đổi. Bạn mở lại link mới nhất được gửi cho mình nhé.');
};

async function sync() {
  try { await pull(); } catch (e) { if (e.status === 401) { lost(); clearInterval(timer); scene = null; } }
}
let timer = 0;

async function boot() {
  if (!token) {
    const t = savedToken();
    if (t) { location.replace(`/s/${t}/`); return; }
    message('Sổ Tiết Kiệm', 'App này của riêng một gia đình. Bạn mở bằng link được gửi cho mình nhé.');
    return;
  }
  if (!data) {
    message('Heo đang tới', 'Chờ một chút nhé');
    try { await pull(); } catch (e) {
      if (e.status === 401) return lost();
      message('Chưa tải được', esc(e.message), '<button class="btn" id="again">Thử lại</button>');
      document.getElementById('again').onclick = () => location.reload();
      return;
    }
  } else sync();

  start(true);
  let role = data.role;
  onData((changed) => {
    if (!scene) return;
    if (data.role !== role) { role = data.role; shell(); }
    if (changed) refresh(); else app.querySelector('.offline').hidden = !offline;
  });
  timer = setInterval(() => { if (!document.hidden) sync(); }, 20_000);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!scene) return;
    sync();
    scene.fed = null;
    // Mở lại sau một lúc thì số lại lăn từ đầu cho vui mắt.
    if (Date.now() - hiddenAt > 10 * 60_000 && !sheetOpen()) { scope = 'all'; go('home'); render(); scene.refresh(); dailyReveal(() => rollAll()); }
  });
}

if ('serviceWorker' in navigator) {
  const had = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !sheetOpen()) location.reload(); });
}
boot();
