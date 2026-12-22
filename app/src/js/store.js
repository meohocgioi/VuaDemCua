// Mã truy cập, dữ liệu đang xem, đồng bộ với máy chủ và các tuỳ chọn riêng của từng máy.
const mem = new Map();
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { mem.set(k, v); } },
  del(k) { try { localStorage.removeItem(k); } catch { mem.delete(k); } },
};
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

export const prefs = {
  all: parse(ls.get('heo.prefs')) || {},
  get(k, d) { return this.all[k] ?? d; },
  set(k, v) { this.all[k] = v; ls.set('heo.prefs', JSON.stringify(this.all)); },
};

const inPath = /^\/s\/([\w-]+)\//.exec(location.pathname)?.[1] || null;
export const token = inPath;
export const savedToken = () => ls.get('heo.token');
export const forgetToken = () => { ls.del('heo.token'); ls.del('heo.data'); };

const kept = parse(ls.get('heo.data'));
export let data = kept && kept.token === token ? kept.data : null;
let etag = kept && kept.token === token ? kept.etag : null;
export let offline = false;
const listeners = new Set();
export const onData = (f) => listeners.add(f);
export const canEdit = () => data?.role === 'edit';

function accept(next, tag) {
  // Câu trả lời cũ về trễ thì bỏ qua, không đè lên bản vừa lưu.
  if (data && data.role === next.role && next.rev < data.rev) return false;
  const changed = !data || data.rev !== next.rev || data.role !== next.role;
  data = next; etag = tag ?? `"${next.rev}-${next.role}"`;
  ls.set('heo.data', JSON.stringify({ token, data, etag }));
  ls.set('heo.token', token);
  return changed;
}

export class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

async function call(method, path, body, headers = {}) {
  let r;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000);
  try {
    r = await fetch(path, { method, signal: stop.signal, cache: 'no-store', headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Không có mạng, bạn kiểm tra lại Wi-Fi hoặc 4G nhé');
  } finally { clearTimeout(timer); }
  if (r.status === 304) return { status: 304 };
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(r.status, j?.error || 'Máy chủ gặp lỗi, bạn thử lại sau nhé');
  return { status: r.status, body: j, etag: r.headers.get('etag') };
}

let pulling = null;
// Hỏi máy chủ xem có gì mới. Trả về true nếu dữ liệu đổi.
export function pull() {
  pulling ||= (async () => {
    const before = offline;
    try {
      const r = await call('GET', '/api/state', null, data && etag ? { 'if-none-match': etag } : {});
      offline = false;
      const changed = r.status === 200 && accept(r.body, r.etag);
      if (changed || before) listeners.forEach((f) => f(changed));
      return changed;
    } catch (e) {
      if (e.status === 0 || e.status >= 500) { offline = true; if (!before) listeners.forEach((f) => f(false)); }
      throw e;
    } finally { pulling = null; }
  })();
  return pulling;
}
export async function save(ops) {
  const r = await call('POST', '/api/ops', { ops });
  offline = false;
  accept(r.body);
  listeners.forEach((f) => f(true));
}
export async function rotate(which) {
  const r = await call('POST', '/api/links', { which });
  accept(r.body);
  listeners.forEach((f) => f(true));
  return r.body;
}
export const pushApi = (method, body, test = false) => call(method, `/api/push${test ? '/test' : ''}`, body);
export const linkFor = (t) => `${location.origin}/s/${t}/`;
