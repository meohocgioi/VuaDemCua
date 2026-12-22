// Máy chủ chạy thử: npm run dev
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './core.mjs';
import { fileStore } from './store-file.mjs';
import { fileAssets } from './assets.mjs';

const port = Number(process.env.PORT || 8787);
const root = (p) => fileURLToPath(new URL(p, import.meta.url));
const app = createApp({ store: fileStore(process.env.DATA || root('../.data/db.json')), assets: fileAssets(root('../dist')) });

createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const r = await app.handle({ method: req.method, path: new URL(req.url, 'http://x').pathname, headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
    res.writeHead(r.status, r.headers);
    res.end(r.body);
  });
}).listen(port, async () => {
  const links = await app.init({ origin: `http://localhost:${port}` });
  console.log(`Link sửa (của bạn): ${links.edit}\nLink xem (của vợ): ${links.view}`);
});
