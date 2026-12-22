import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};
const TEXT = new Set(['.html', '.js', '.css', '.webmanifest', '.svg']);

// Trả các file trong dist/. Trang app nằm ở /s/<mã>/ nên mã truy cập luôn đi cùng biểu tượng ngoài màn hình chính.
export function fileAssets(dir) {
  const files = new Map();
  for (const name of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!name.isFile()) continue;
    const full = join(name.parentPath, name.name);
    files.set('/' + full.slice(dir.length).replace(/^[\\/]/, '').replaceAll('\\', '/'), { full, ext: extname(name.name) });
  }
  const packed = new Map();
  const read = (path, encoding) => {
    const key = `${encoding}:${path}`;
    if (!packed.has(key)) {
      const raw = readFileSync(files.get(path).full);
      packed.set(key, encoding === 'br' ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 7 } }) : encoding === 'gzip' ? gzipSync(raw) : raw);
    }
    return packed.get(key);
  };

  return ({ path, headers }) => {
    let file = path;
    if (path === '/' || /^\/s\/[\w-]+\/$/.test(path)) file = '/index.html';
    else if (/^\/s\/[\w-]+$/.test(path)) return { status: 308, headers: { location: `${path}/` }, body: '' };
    else if (/^\/s\/[\w-]+\/app\.webmanifest$/.test(path)) file = '/app.webmanifest';
    const f = files.get(file);
    if (!f) return { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Không tìm thấy' };
    const accept = headers['accept-encoding'] || '';
    const encoding = !TEXT.has(f.ext) ? '' : /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : '';
    const fixed = file.startsWith('/a/'); // tên file có mã băm nên giữ lâu được
    return {
      status: 200,
      headers: {
        'content-type': TYPES[f.ext] || 'application/octet-stream',
        'cache-control': fixed ? 'public, max-age=31536000, immutable' : file.startsWith('/logo/') ? 'public, max-age=86400' : 'no-cache',
        vary: 'accept-encoding',
        ...(encoding ? { 'content-encoding': encoding } : {}),
      },
      body: read(file, encoding),
    };
  };
}
