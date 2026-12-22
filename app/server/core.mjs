// Toàn bộ xử lý phía máy chủ, không phụ thuộc nơi chạy: Lambda và máy chạy thử đều gọi createApp().
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { applyOps, cleanNames, isInvalid } from '../src/js/model.js';
import { calendar } from './ics.mjs';
import { newVapid, sendPush, isPushEndpoint } from './push.mjs';
import { reminders } from './remind.mjs';
import { widgetFeed } from './widget.mjs';
import { vnNow } from '../src/js/calc.js';

const newToken = () => randomBytes(18).toString('base64url');
const sha = (s) => createHash('sha256').update(s).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));

const SECURITY = {
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex, nofollow',
  // Đường dẫn chứa mã truy cập nên không bao giờ gửi nó sang trang khác.
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const json = (status, body, headers = {}) => ({
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }, body: JSON.stringify(body),
});
const fail = (status, error) => json(status, { error });

export function createApp({ store, assets, push = sendPush }) {
  function roleOf(home, token) {
    if (!home || typeof token !== 'string' || token.length < 16 || token.length > 64) return null;
    if (same(token, home.editToken)) return 'edit';
    if (same(token, home.viewToken)) return 'view';
    return null;
  }

  const visible = (home, role) => ({
    rev: home.rev, role, names: home.names, books: home.books,
    pushKey: home.vapid.publicKey, viewToken: home.viewToken,
    ...(role === 'edit' ? { editToken: home.editToken } : {}),
  });

  // Đọc, sửa, ghi có kiểm tra phiên bản; nếu hai máy lưu cùng lúc thì làm lại trên bản mới nhất.
  async function change(token, edit) {
    for (let i = 0; i < 5; i++) {
      const home = await store.getHome();
      const role = roleOf(home, token);
      if (!role) return fail(401, 'Link này không còn dùng được');
      if (role !== 'edit') return fail(403, 'Link này chỉ để xem');
      const next = { ...home, ...edit(home), rev: home.rev + 1, updatedAt: new Date().toISOString() };
      if (await store.putHome(next, home.rev)) return json(200, visible(next, 'edit'));
    }
    return fail(409, 'Máy chủ đang bận, bạn thử lại nhé');
  }

  async function api(req) {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const route = `${req.method} ${req.path}`;
    let body = null;
    if (req.method !== 'GET') {
      if ((req.body || '').length > 300_000) return fail(413, 'Dữ liệu quá lớn');
      try { body = JSON.parse(req.body || '{}'); } catch { return fail(400, 'Yêu cầu không hợp lệ'); }
    }

    if (route === 'POST /api/ops') return change(token, (home) => applyOps(home, body.ops));
    if (route === 'POST /api/links') {
      if (body.which !== 'view' && body.which !== 'edit') return fail(400, 'Yêu cầu không hợp lệ');
      const res = await change(token, () => ({ [`${body.which}Token`]: newToken() }));
      // Link cũ đã thu hồi thì thiết bị dùng link đó cũng thôi nhận thông báo.
      if (res.status === 200) for (const s of await store.listSubs()) if (s.role === body.which) await store.delSub(s.id);
      return res;
    }

    const home = await store.getHome();
    const role = roleOf(home, token);
    if (!role) return fail(401, 'Link này không còn dùng được');

    if (route === 'GET /api/state') {
      const tag = `"${home.rev}-${role}"`;
      if (req.headers['if-none-match'] === tag) return { status: 304, headers: { etag: tag, 'cache-control': 'no-store' }, body: '' };
      return json(200, visible(home, role), { etag: tag });
    }
    if (route === 'POST /api/push' || route === 'POST /api/push/test') {
      const { endpoint, keys } = body.subscription || {};
      if (!isPushEndpoint(endpoint) || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') return fail(400, 'Thiết bị này chưa nhận được thông báo');
      const sub = { id: sha(endpoint).toString('hex'), role, endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
      if (req.path === '/api/push') { await store.putSub(sub); return json(200, { ok: true }); }
      const sent = await push(sub, { title: 'Heo báo thử nè! 🐷', body: 'Khi có sổ sắp đáo hạn, heo sẽ nhắc bạn như thế này.', tag: 'thu', path: pathFor(home, role) }, home.vapid, home.origin);
      return sent.ok ? json(200, { ok: true }) : fail(502, 'Chưa gửi được thông báo thử');
    }
    if (route === 'DELETE /api/push') {
      if (typeof body.endpoint === 'string') await store.delSub(sha(body.endpoint).toString('hex'));
      return json(200, { ok: true });
    }
    return fail(404, 'Không tìm thấy');
  }

  // Địa chỉ riêng của widget: chỉ đọc, mã khác hẳn hai link của app và không mở được app.
  async function feed(req) {
    if (req.method !== 'GET') return fail(405, 'Không hỗ trợ');
    const code = /^\/w\/([\w-]{16,64})$/.exec(req.path)?.[1];
    const home = code && (await store.getHome());
    if (!home?.widgetToken || !same(code, home.widgetToken)) return fail(404, 'Không tìm thấy');
    return json(200, widgetFeed(home));
  }

  const pathFor = (home, role) => `/s/${role === 'edit' ? home.editToken : home.viewToken}/`;

  async function handle(req) {
    let res;
    try {
      const cal = req.method === 'GET' && /^\/s\/([\w-]+)\/lich\.ics$/.exec(req.path);
      if (cal) {
        const home = await store.getHome();
        res = roleOf(home, cal[1])
          ? { status: 200, headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'inline; filename="lich-dao-han.ics"' }, body: calendar(home) }
          : { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Link không còn dùng được' };
      } else if (req.path.startsWith('/w/')) res = await feed(req);
      else if (req.path.startsWith('/api/')) res = await api(req);
      else if (req.method === 'GET' || req.method === 'HEAD') res = assets(req);
      else res = fail(405, 'Không hỗ trợ');
    } catch (e) {
      if (isInvalid(e)) res = fail(400, e.message);
      else { console.error(e); res = fail(500, 'Máy chủ gặp lỗi, bạn thử lại sau nhé'); }
    }
    return { ...res, headers: { ...SECURITY, ...res.headers } };
  }

  // Tạo "sổ nhà" lần đầu và trả về hai link. Chạy lại thì chỉ trả link đang có.
  async function init({ origin, names } = {}) {
    let home = await store.getHome();
    if (!home) {
      home = { rev: 1, names: cleanNames(names), books: [], editToken: newToken(), viewToken: newToken(), vapid: newVapid(), origin: origin || 'https://localhost', updatedAt: new Date().toISOString() };
      if (!(await store.putHome(home, null))) home = await store.getHome();
    } else if (origin && origin !== home.origin) {
      home = { ...home, origin, rev: home.rev + 1 };
      await store.putHome(home, home.rev - 1);
    }
    return { edit: home.origin + pathFor(home, 'edit'), view: home.origin + pathFor(home, 'view') };
  }

  // Trả về địa chỉ của widget, tạo mã ở lần gọi đầu. renew: đổi mã mới, mã cũ hết dùng ngay.
  async function widgetLink({ renew = false } = {}) {
    for (let i = 0; i < 5; i++) {
      const home = await store.getHome();
      if (!home) throw new Error('Chưa chạy init');
      if (home.widgetToken && !renew) return { widget: `${home.origin}/w/${home.widgetToken}` };
      const next = { ...home, widgetToken: newToken(), rev: home.rev + 1 };
      if (await store.putHome(next, home.rev)) return { widget: `${next.origin}/w/${next.widgetToken}` };
    }
    throw new Error('Máy chủ đang bận');
  }

  // Chạy mỗi sáng 8 giờ: gửi thông báo cho sổ đáo hạn ngày mai và hôm nay.
  async function remind(now = vnNow()) {
    const home = await store.getHome();
    if (!home) return { notes: 0, sent: 0 };
    const notes = reminders(home, now);
    if (!notes.length) return { notes: 0, sent: 0 };
    let sent = 0, removed = 0, failed = 0;
    for (const sub of await store.listSubs()) {
      for (const n of notes) {
        const r = await push(sub, { ...n, path: pathFor(home, sub.role) }, home.vapid, home.origin);
        if (r.ok) sent += 1;
        else if (r.gone) { await store.delSub(sub.id); removed += 1; break; } else failed += 1;
      }
    }
    return { notes: notes.length, sent, removed, failed };
  }

  return { handle, init, remind, widgetLink };
}
