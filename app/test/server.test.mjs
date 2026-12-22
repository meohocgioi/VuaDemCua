import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import ece from 'http_ece';
import { generateRequestDetails } from 'web-push';
import { createApp } from '../server/core.mjs';
import { fileStore } from '../server/store-file.mjs';
import { isPushEndpoint, newVapid } from '../server/push.mjs';
import { readBackup } from '../src/js/model.js';
import { parseDay } from '../src/js/calc.js';

const book = (x) => ({ id: 'a1', owner: 'vo', bank: 'Vietcombank', principal: 300_000_000, rate: 4.7, start: '2026-08-18', end: '2027-08-18', note: '', ...x });
const phone = (n, host = 'web.push.apple.com') => ({ endpoint: `https://${host}/${n}`, keys: { p256dh: 'x', auth: 'y' } });

async function setup() {
  const sent = [];
  const store = fileStore(null);
  const app = createApp({ store, assets: () => ({ status: 200, headers: {}, body: 'trang' }), push: async (sub, msg) => { sent.push([sub.endpoint, msg]); return sub.endpoint.endsWith('/gone') ? { ok: false, gone: true } : { ok: true }; } });
  const links = await app.init({ origin: 'https://nha.example' });
  const tok = Object.fromEntries(Object.entries(links).map(([k, v]) => [k, v.split('/')[4]]));
  const call = async (who, method, path, body, headers = {}) => {
    const r = await app.handle({ method, path, headers: { authorization: `Bearer ${tok[who] ?? who}`, ...headers }, body: body && JSON.stringify(body) });
    return { ...r, json: r.body && r.headers['content-type']?.includes('json') ? JSON.parse(r.body) : null };
  };
  return { app, store, sent, links, tok, call };
}

test('người sửa thêm sổ thì người xem thấy ngay', async () => {
  const { call } = await setup();
  assert.equal((await call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book() }] })).status, 200);
  const seen = await call('view', 'GET', '/api/state');
  assert.equal(seen.json.role, 'view');
  assert.deepEqual(seen.json.books, [book()]);
});

test('link xem không sửa được và không lộ link sửa hay khoá bí mật', async () => {
  const { call, tok } = await setup();
  for (const [path, body] of [['/api/ops', { ops: [{ t: 'put', book: book() }] }], ['/api/links', { which: 'view' }]]) assert.equal((await call('view', 'POST', path, body)).status, 403);
  const seen = await call('view', 'GET', '/api/state');
  assert.equal(seen.json.books.length, 0);
  assert.ok(!seen.body.includes(tok.edit));
  assert.ok(!seen.body.includes('privateKey') && !(await call('edit', 'GET', '/api/state')).body.includes('privateKey'));
});

test('mã sai thì không xem được gì', async () => {
  const { app, call } = await setup();
  for (const bad of ['', 'sai', 'a'.repeat(24)]) assert.equal((await call(bad, 'GET', '/api/state')).status, 401);
  assert.equal((await app.handle({ method: 'GET', path: `/s/${'a'.repeat(24)}/lich.ics`, headers: {} })).status, 404);
});

test('hỏi lại khi chưa có gì mới thì máy chủ trả 304', async () => {
  const { call } = await setup();
  const { headers } = await call('view', 'GET', '/api/state');
  assert.equal((await call('view', 'GET', '/api/state', null, { 'if-none-match': headers.etag })).status, 304);
  await call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book() }] });
  assert.equal((await call('view', 'GET', '/api/state', null, { 'if-none-match': headers.etag })).status, 200);
});

test('hai máy lưu cùng lúc không làm mất sổ nào', async () => {
  const { call } = await setup();
  const all = await Promise.all(Array.from({ length: 4 }, (_, i) => call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book({ id: `s${i}` }) }] })));
  assert.ok(all.every((r) => r.status === 200));
  assert.equal((await call('view', 'GET', '/api/state')).json.books.length, 4);
});

test('dữ liệu sai bị từ chối và không lưu gì', async () => {
  const { call } = await setup();
  for (const x of [{ principal: 0 }, { principal: 'abc' }, { rate: 0 }, { rate: 500 }, { end: '2026-08-18' }, { start: '2026-02-30' }, { owner: 'con' }, { bank: '  ' }, { id: '<b>' }]) {
    const r = await call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book({ id: 'ok' }) }, { t: 'put', book: book(x) }] });
    assert.equal(r.status, 400, JSON.stringify(x));
  }
  assert.equal((await call('edit', 'POST', '/api/ops', { ops: [{ t: 'xoa-het' }] })).status, 400);
  assert.equal((await call('view', 'GET', '/api/state')).json.books.length, 0);
});

test('đọc được bản sao lưu của app cũ', () => {
  const r = readBackup(JSON.stringify({ names: { vo: 'Mai', chong: '' }, settings: { lock: {} }, books: [
    { id: 'mb1', owner: 'vo', bank: 'MBBank', principal: 150_000_000, rate: 5.2, term: 6, start: '2026-08-31', note: 'Học phí' },
    { id: 'mb1', owner: 'chong', bank: 'ACB', principal: 9_000_000, rate: 0.5, term: 0, start: '2026-01-01' },
  ] }));
  assert.equal(r.books[0].end, '2027-02-28');
  assert.equal(r.books[1].end, null);
  assert.notEqual(r.books[0].id, r.books[1].id);
  assert.deepEqual(r.names, { vo: 'Mai', chong: 'Chồng' });
  assert.throws(() => readBackup('không phải json'));
});

test('đổi link xem thì link cũ hỏng, dữ liệu còn nguyên', async () => {
  const { call, tok, store } = await setup();
  await call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book() }] });
  await call('view', 'POST', '/api/push', { subscription: phone('vo') });
  await call('edit', 'POST', '/api/push', { subscription: phone('chong') });
  const r = await call('edit', 'POST', '/api/links', { which: 'view' });
  assert.equal((await call(tok.view, 'GET', '/api/state')).status, 401);
  assert.equal((await call(r.json.viewToken, 'GET', '/api/state')).json.books.length, 1);
  assert.deepEqual((await store.listSubs()).map((s) => s.role), ['edit']);
});

test('lịch có sự kiện trước một ngày và đúng ngày, lúc 8 giờ sáng Việt Nam', async () => {
  const { app, call, tok } = await setup();
  await call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book() }, { t: 'put', book: book({ id: 'dong', closed: { date: '2026-12-01', interest: 1 } }) }] });
  const r = await app.handle({ method: 'GET', path: `/s/${tok.view}/lich.ics`, headers: {} });
  assert.match(r.headers['content-type'], /text\/calendar/);
  assert.equal(r.body.match(/BEGIN:VEVENT/g).length, 2);
  assert.equal(r.body.match(/BEGIN:VALARM/g).length, 2);
  assert.ok(r.body.includes('DTSTART:20270817T010000Z') && r.body.includes('DTSTART:20270818T010000Z'));
  assert.ok(r.body.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.ok(r.body.replaceAll('\r\n ', '').includes('SUMMARY:Ngày mai đáo hạn sổ Vietcombank của Vợ'));
});

test('nhắc đúng trước một ngày và đúng ngày, bỏ thiết bị đã gỡ app', async () => {
  const { app, call, sent, store, tok } = await setup();
  await call('edit', 'POST', '/api/ops', { ops: [{ t: 'put', book: book() }] });
  await call('view', 'POST', '/api/push', { subscription: phone('vo') });
  await call('view', 'POST', '/api/push', { subscription: phone('gone') });
  const at = (d) => parseDay(d) + 8 * 3_600_000;
  for (const d of ['2027-08-16', '2027-08-19']) assert.equal((await app.remind(at(d))).notes, 0);
  assert.deepEqual(await app.remind(at('2027-08-17')), { notes: 1, sent: 1, removed: 1, failed: 0 });
  assert.match(sent.find(([e]) => e.endsWith('/vo'))[1].title, /^Ngày mai sổ Vietcombank/);
  await app.remind(at('2027-08-18'));
  assert.match(sent.at(-1)[1].title, /^Hôm nay sổ Vietcombank/);
  assert.equal(sent.at(-1)[1].path, `/s/${tok.view}/`);
  assert.equal((await store.listSubs()).length, 1);
});

test('chỉ gửi thông báo tới máy chủ của Apple, Google, Mozilla, Microsoft', async () => {
  const { call } = await setup();
  assert.ok(isPushEndpoint('https://web.push.apple.com/abc'));
  for (const bad of ['http://web.push.apple.com/a', 'https://web.push.apple.com.xau.vn/a', 'https://169.254.169.254/latest', 'https://xpush.apple.com/a', 'https://web.push.apple.com:8443/a', null]) assert.ok(!isPushEndpoint(bad), String(bad));
  assert.equal((await call('view', 'POST', '/api/push', { subscription: phone('a', 'example.com') })).status, 400);
});

test('thông báo mã hoá xong thì thiết bị giải mã được', () => {
  const ecdh = createECDH('prime256v1'); ecdh.generateKeys();
  const auth = randomBytes(16);
  const { publicKey, privateKey } = newVapid();
  const message = JSON.stringify({ title: 'Ngày mai sổ ACB đáo hạn' });
  const r = generateRequestDetails({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url') } }, message, { vapidDetails: { subject: 'https://nha.example', publicKey, privateKey } });
  assert.match(r.headers.Authorization, /^vapid t=/);
  assert.equal(ece.decrypt(r.body, { version: 'aes128gcm', privateKey: ecdh, authSecret: auth.toString('base64url') }).toString(), message);
});

test('chạy init lần hai vẫn giữ nguyên link', async () => {
  const { app, links } = await setup();
  assert.deepEqual(await app.init({ origin: 'https://nha.example' }), links);
});

test('địa chỉ widget chỉ đọc, chỉ có số cần vẽ và không mở được app', async () => {
  const { app, call, tok, store } = await setup();
  const get = (path, method = 'GET') => app.handle({ method, path, headers: {} });
  assert.equal((await get(`/w/${'a'.repeat(24)}`)).status, 404); // chưa tạo mã thì không có gì để mở
  await call('edit', 'POST', '/api/ops', { ops: [
    { t: 'put', book: book({ note: 'bí mật' }) },
    { t: 'put', book: book({ id: 'k', owner: 'chong', bank: 'VCB', end: null }) },
    { t: 'put', book: book({ id: 'la', bank: 'Quỹ làng' }) },
    { t: 'put', book: book({ id: 'dong', closed: { date: '2026-12-01', interest: 1 } }) },
  ] });
  const { widget } = await app.widgetLink();
  assert.equal((await app.widgetLink()).widget, widget);
  const path = new URL(widget).pathname, code = path.split('/')[2];
  const r = await get(path);
  assert.equal(r.status, 200);
  assert.equal(r.headers['cache-control'], 'no-store');
  const { books } = JSON.parse(r.body);
  assert.deepEqual(books[0], { owner: 'vo', sum: 300_000_000, daily: (300_000_000 * 4.7) / 100 / 365, start: Date.parse('2026-08-18T00:00:00+07:00'), end: Date.parse('2027-08-18T00:00:00+07:00'), bank: 'Vietcombank', logo: 1 });
  assert.deepEqual(books.map((b) => [b.end === null, b.logo]), [[false, 1], [true, 1], [false, -1]]);
  for (const secret of ['bí mật', tok.view, tok.edit, 'privateKey']) assert.ok(!r.body.includes(secret));
  // Mã widget không dùng được ở chỗ khác, và mã của app không dùng được ở đây.
  for (const p of ['/api/state']) assert.equal((await call(code, 'GET', p)).status, 401);
  assert.equal((await call(code, 'POST', '/api/ops', { ops: [{ t: 'del', id: 'a1' }] })).status, 401);
  assert.equal((await get(`/s/${code}/lich.ics`)).status, 404);
  for (const bad of [tok.view, tok.edit, code.slice(1), `${code}x`, '']) assert.equal((await get(`/w/${bad}`)).status, 404);
  assert.equal((await get(path, 'POST')).status, 405);
  // Không link nào của app để lộ mã widget; đổi mã thì mã cũ hỏng, dữ liệu còn nguyên.
  for (const who of ['view', 'edit']) assert.ok(!(await call(who, 'GET', '/api/state')).body.includes(code));
  const renewed = await app.widgetLink({ renew: true });
  assert.notEqual(renewed.widget, widget);
  assert.equal((await get(path)).status, 404);
  assert.equal((await get(new URL(renewed.widget).pathname)).status, 200);
  assert.equal((await store.getHome()).books.length, 4);
});
