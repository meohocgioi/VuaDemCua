// Vẽ biểu tượng app từ chính chú heo trong src/js/pig.js: node tools/icon.cjs (cần Playwright)
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

(async () => {
  const src = readFileSync(join(__dirname, '../src/js/pig.js'), 'utf8').replace(/^import .*$/m, 'const reduced = () => true;').replace(/^export /gm, '');
  const browser = await chromium.launch();
  for (const [name, size] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden;background:linear-gradient(#7fd0f6,#d3f1ff 62%);position:relative}
      .hill{position:absolute;left:-20%;right:-20%;bottom:-34%;height:62%;border-radius:50%;background:#7fca72}
      .pig{position:absolute;left:9%;bottom:7%;width:84%}.pig-svg{width:100%;overflow:visible}.pig-happy,.pig-open{opacity:0}.pig-shadow{fill:#1c3a22;opacity:.22}
      .coin{position:absolute;left:39.5%;top:6%;width:23%}</style><div class="hill"></div>
      <svg class="coin" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#d98500"/><circle cx="20" cy="20" r="16.6" fill="#ffcb3a"/><circle cx="20" cy="20" r="12.4" fill="none" stroke="#e39a10" stroke-width="2"/><path d="M11 11q5-5 11-4" stroke="#fff6c9" stroke-width="3" stroke-linecap="round" fill="none"/></svg><div class="pig"></div>`);
    await page.addScriptTag({ content: `${src}\ndocument.querySelector('.pig').innerHTML = pigSVG({ level: 0 });` });
    await page.screenshot({ path: join(__dirname, `../src/static/icons/${name}.png`) });
  }
  await browser.close();
})();
