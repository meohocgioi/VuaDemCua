// Gộp src/ thành dist/: một file JS, một file CSS, tên có mã băm để trình duyệt giữ lâu được.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
rmSync(at('dist'), { recursive: true, force: true });
mkdirSync(at('dist/a'), { recursive: true });
cpSync(at('src/static'), at('dist'), { recursive: true });

const hashed = (name, ext, data) => {
  const file = `/a/${name}.${createHash('sha256').update(data).digest('hex').slice(0, 10)}.${ext}`;
  writeFileSync(at(`dist${file}`), data);
  return file;
};
const urls = {};
for (const f of ['baloo-2-latin', 'baloo-2-vietnamese', 'nunito-latin', 'nunito-vietnamese']) {
  urls[`fonts/${f}`] = hashed(f, 'woff2', readFileSync(at(`src/static/fonts/${f}-wght-normal.woff2`)));
}
urls.banks = hashed('banks', 'webp', readFileSync(at('src/static/banks.webp')));
rmSync(at('dist/fonts'), { recursive: true });
rmSync(at('dist/banks.webp'));

const css = await build({ entryPoints: [at('src/css/app.css')], bundle: true, minify: true, write: false, external: ['*'], target: 'safari15' });
const js = await build({ entryPoints: [at('src/js/main.js')], bundle: true, minify: true, write: false, format: 'iife', target: 'safari15', charset: 'utf8' });
const fill = (s) => s.replace(/@@([\w/-]+)@@/g, (_, k) => urls[k] ?? (() => { throw new Error(`Thiếu ${k}`); })());
urls.css = hashed('app', 'css', fill(css.outputFiles[0].text));
urls.js = hashed('app', 'js', js.outputFiles[0].text);

const html = fill(readFileSync(at('src/index.html'), 'utf8'));
writeFileSync(at('dist/index.html'), html);
const list = [...Object.values(urls), '/icons/icon-192.png'];
const version = createHash('sha256').update(html + list.join()).digest('hex').slice(0, 10);
const sw = readFileSync(at('src/sw.js'), 'utf8').replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(list));
writeFileSync(at('dist/sw.js'), sw);
console.log(`dist ${version}: js ${Math.round(js.outputFiles[0].contents.length / 1024)} KB, css ${Math.round(css.outputFiles[0].contents.length / 1024)} KB`);
