// Bản xem thử: một file HTML duy nhất, số liệu mẫu, không cần máy chủ. Kết quả ở demo/index.html.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const uri = (type, p) => `data:${type};base64,${readFileSync(at(p)).toString('base64')}`;
const css = await build({ entryPoints: [at('src/css/app.css')], bundle: true, write: false, external: ['*'], target: 'safari15' });
const js = await build({
  entryPoints: [at('src/js/demo.js')], bundle: true, write: false, format: 'iife', target: 'safari15', charset: 'utf8',
  define: { 'location.pathname': '"/s/xem-thu/"' },
});
const style = css.outputFiles[0].text
  .replace(/@@fonts\/([\w-]+)@@/g, (_, f) => uri('font/woff2', `src/static/fonts/${f}-wght-normal.woff2`))
  .replace(/@@banks@@/g, () => uri('image/webp', 'src/static/banks.webp'));
const html = `<!DOCTYPE html>
<html lang="vi" data-sky="day">
<head>
<meta charset="utf-8">
<title>Sổ Tiết Kiệm bản xem thử</title>
<meta name="claude:search" content="Bản xem thử của app Sổ Tiết Kiệm với số liệu mẫu. Heo đất ăn xu, tiền lãi hôm nay chạy theo từng giây, danh sách sổ có logo ngân hàng, lịch đáo hạn. Thêm sửa sổ được nhưng tải lại trang là về số liệu mẫu.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>
${style}
.app { min-height: 0; padding-bottom: 0; }
.demo-note { position: relative; z-index: 1; margin: 0; padding: 22px 16px calc(var(--sb) + 112px); text-align: center; font-size: 13px; opacity: .75; }
</style>
</head>
<body>
<div id="app"></div>
<p class="demo-note">Bản xem thử, số liệu mẫu. Sổ bạn thêm ở đây không được lưu.</p>
<script>
${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}
</script>
</body>
</html>
`;
mkdirSync(at('demo'), { recursive: true });
writeFileSync(at('demo/index.html'), html);
console.log(`demo/index.html: ${Math.round(html.length / 1024)} KB`);
