// Cài đặt, nhắc đáo hạn, chia sẻ link và hướng dẫn cài app.
import qrcode from 'qrcode-generator';
import { esc } from './format.js';
import { ask, busy, sheet, toast } from './ui.js';
import { canEdit, data, linkFor, prefs, pushApi, rotate, save } from './store.js';
import { openImport } from './forms.js';
import { ding } from './fx.js';
import { ICON } from './icons.js';
import { pigHead } from './pig.js';

const ua = navigator.userAgent;
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/* ---------- thông báo ---------- */
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let subscribed = null;
export const pushState = () => (subscribed ? 'on' : !canPush() ? (isIOS && !installed() ? 'install' : 'none') : Notification.permission === 'denied' ? 'denied' : 'off');

const keyBytes = (k) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const registration = () => navigator.serviceWorker.ready;

// Mỗi lần mở app thì báo lại địa chỉ nhận thông báo, vì iPhone có thể đổi địa chỉ này.
export async function checkPush() {
  if (!canPush() || Notification.permission !== 'granted') { subscribed = null; return; }
  try {
    subscribed = await (await registration()).pushManager.getSubscription();
    if (subscribed) await pushApi('POST', { subscription: subscribed.toJSON() });
  } catch { /* lần mở sau sẽ thử lại */ }
}
export async function turnOnPush() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Bạn chưa cho phép thông báo. Vào Cài đặt của iPhone, mục Thông báo để bật nhé');
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.pushKey) }));
  await pushApi('POST', { subscription: sub.toJSON() });
  subscribed = sub;
}
async function turnOffPush() {
  const sub = subscribed;
  await pushApi('DELETE', { endpoint: sub.endpoint });
  await sub.unsubscribe();
  subscribed = null;
}

export function reminderHTML() {
  const st = pushState();
  const push = {
    on: `<div class="remind-row ok"><span class="ic">${ICON.check}</span><span class="grow"><b>Thông báo đang bật</b><small>Heo sẽ nhắc lúc 8 giờ sáng, trước ngày đáo hạn một ngày và đúng ngày đáo hạn.</small></span></div>`,
    off: `<div class="remind-row"><span class="ic">${ICON.bell}</span><span class="grow"><b>Nhắc trên máy này</b><small>Báo trước một ngày và đúng ngày đáo hạn.</small></span><button class="btn mini" data-act="push">Bật</button></div>`,
    install: `<div class="remind-row"><span class="ic">${ICON.bell}</span><span class="grow"><b>Nhắc trên máy này</b><small>Cài app ra màn hình chính trước, rồi bật thông báo.</small></span><button class="btn mini" data-act="install">Cách cài</button></div>`,
    denied: `<div class="remind-row"><span class="ic">${ICON.bell}</span><span class="grow"><b>Thông báo đang bị chặn</b><small>Mở Cài đặt của máy, vào Thông báo, chọn Sổ Tiết Kiệm rồi cho phép.</small></span></div>`,
    none: '',
  }[st];
  return `<div class="card remind">${push}
    <div class="remind-row"><span class="ic">${ICON.cal}</span><span class="grow"><b>Đưa vào Lịch của iPhone</b><small>Làm một lần. Có sổ mới thì Lịch tự thêm.</small></span><a class="btn mini soft" href="${calendarLink()}">Thêm</a></div></div>`;
}
const calendarLink = () => `webcal://${location.host}/s/${data.viewToken}/lich.ics`;

/* ---------- cài app ---------- */
export function openInstall() {
  sheet({
    title: 'Cài app ra màn hình chính', cls: 'small',
    body: `<ol class="steps big"><li>Bấm nút <b>Chia sẻ</b> <span class="key">${ICON.share}</span> của Safari. Nếu không thấy, bấm nút <span class="key">•••</span> trước.</li><li>Kéo xuống, chọn <b>Thêm vào MH chính</b>.</li><li>Bấm <b>Thêm</b>. Từ giờ mở app bằng biểu tượng chú heo.</li></ol>
      <div class="demo" aria-hidden="true"><span class="appicon">${pigHead}</span><i></i></div>`,
    foot: '<button class="btn wide" data-close>Mình hiểu rồi</button>',
  });
}

/* ---------- chia sẻ link ---------- */
function openShare(which) {
  const view = which === 'view', url = linkFor(view ? data.viewToken : data.editToken);
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  sheet({
    title: view ? `Mở trên máy của ${data.names.vo}` : 'Mở trên máy khác của bạn',
    body: `<p>${view ? 'Người có link này <b>chỉ xem</b>, không sửa được gì. Dùng chung cho iPhone và iPad.' : 'Người có link này <b>thêm, sửa, xoá</b> được sổ. Bạn đừng gửi cho người khác.'}</p>
      <div class="qr">${q.createSvgTag({ scalable: true, margin: 2 })}</div>
      <p class="hint">Dùng Camera của máy kia quét mã, hoặc gửi link qua Zalo, iMessage. Mở bằng Safari rồi thêm vào màn hình chính.</p>`,
    foot: `<button class="btn soft" data-copy>Sao chép link</button><button class="btn" data-share>${ICON.share}Gửi link</button>`,
    mount: (el) => {
      const copy = () => navigator.clipboard.writeText(url).then(() => toast('Đã sao chép link')).catch(() => toast('Không sao chép được'));
      el.querySelector('[data-copy]').onclick = copy;
      el.querySelector('[data-share]').onclick = () => (navigator.share ? navigator.share({ title: 'Sổ Tiết Kiệm', url }).catch(() => {}) : copy());
    },
  });
}

function openNames() {
  sheet({
    title: 'Tên hai vợ chồng', cls: 'form small',
    body: ['vo', 'chong'].map((o) => `<label class="f"><span>${o === 'vo' ? 'Gọi vợ là' : 'Gọi chồng là'}</span><input class="in" name="${o}" maxlength="24" value="${esc(data.names[o])}"></label>`).join(''),
    foot: '<button class="btn wide" data-save>Lưu</button>',
    mount: (el, close) => {
      el.querySelector('[data-save]').onclick = (e) => busy(e.currentTarget, async () => {
        await save([{ t: 'names', names: { vo: el.querySelector('[name=vo]').value, chong: el.querySelector('[name=chong]').value } }]);
        close(); toast('Đã lưu');
      });
    },
  });
}

async function backup() {
  const file = new File([JSON.stringify({ names: data.names, books: data.books }, null, 2)], `so-tiet-kiem-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function openSettings(refresh) {
  const row = (act, icon, label, note = '') => `<button class="row" data-set="${act}"><span class="ic">${ICON[icon]}</span><span class="grow"><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span>${ICON.next}</button>`;
  const seg = (key, opts, cur) => `<div class="seg small" data-pref="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(cur) === v}">${l}</button>`).join('')}</div>`;
  const body = () => `
    <div class="card list">
      <div class="row"><span class="ic">${ICON.sky}</span><span class="grow"><b>Bầu trời</b></span>${seg('sky', [['auto', 'Theo giờ'], ['day', 'Ngày'], ['night', 'Đêm']], prefs.get('sky', 'auto'))}</div>
      <div class="row"><span class="ic">${ICON.sound}</span><span class="grow"><b>Tiếng leng keng</b></span>${seg('sound', [['true', 'Bật'], ['false', 'Tắt']], prefs.get('sound', true))}</div>
      ${pushState() === 'on' ? row('pushtest', 'bell', 'Gửi thử một thông báo') + row('pushoff', 'close', 'Tắt nhắc trên máy này') : ''}
      ${installed() ? '' : row('install', 'phone', 'Cài app ra màn hình chính')}
    </div>
    ${canEdit() ? `<h3>Gia đình</h3><div class="card list">
      ${row('view', 'share', `Gửi link cho ${esc(data.names.vo)}`, 'Chỉ xem, dùng cho iPhone và iPad')}
      ${row('edit', 'phone', 'Mở trên máy khác của bạn', 'Có quyền thêm, sửa, xoá')}
      ${row('names', 'people', 'Tên hai vợ chồng')}</div>
    <h3>Dữ liệu</h3><div class="card list">
      ${row('import', 'load', 'Chuyển sổ từ app cũ')}
      ${row('backup', 'save', 'Tải bản sao lưu')}
      ${row('rotate', 'key', 'Đổi link xem', 'Dùng khi link lỡ lọt ra ngoài')}</div>` : ''}`;
  sheet({
    title: 'Cài đặt', cls: 'tall', body: body(),
    mount: (el, close) => {
      const box = el.querySelector('.panel-b');
      box.onclick = async (e) => {
        const p = e.target.closest('[data-pref] button');
        if (p) {
          const key = p.parentElement.dataset.pref;
          prefs.set(key, key === 'sound' ? p.dataset.v === 'true' : p.dataset.v);
          if (key === 'sound') ding();
          refresh(); box.innerHTML = body(); return;
        }
        const b = e.target.closest('[data-set]');
        const run = {
          install: openInstall, view: () => openShare('view'), edit: () => openShare('edit'), names: openNames, backup,
          import: () => { close(); openImport(); },
          pushtest: () => busy(b, async () => { await pushApi('POST', { subscription: subscribed.toJSON() }, true); toast('Đã gửi, bạn chờ vài giây nhé'); }),
          pushoff: () => busy(b, async () => { await turnOffPush(); box.innerHTML = body(); refresh(); toast('Đã tắt nhắc trên máy này'); }),
          rotate: async () => {
            if (!await ask({ title: 'Đổi link xem?', text: `Link cũ sẽ ngừng hoạt động ngay. ${data.names.vo} phải mở link mới và cài lại app trên iPhone, iPad.`, ok: 'Đổi link', danger: true })) return;
            await busy(b, async () => { await rotate('view'); openShare('view'); });
          },
        }[b?.dataset.set];
        run?.();
      };
    },
  });
}
