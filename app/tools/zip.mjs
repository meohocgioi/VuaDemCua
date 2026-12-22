// Đóng gói cho AWS Lambda: máy chủ gộp thành một file, kèm dist/. SDK của AWS đã có sẵn trong Lambda.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const out = at('lambda.zip');
const dir = mkdtempSync(join(tmpdir(), 'heo-'));
try {
  await build({
    entryPoints: [at('server/lambda.mjs')], outfile: join(dir, 'server/lambda.mjs'),
    bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['@aws-sdk/*'],
    // web-push kéo theo vài thư viện CommonJS còn dùng require().
    banner: { js: "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);" },
  });
  cpSync(at('dist'), join(dir, 'dist'), { recursive: true });
  rmSync(out, { force: true });
  execFileSync('zip', ['-qr', '-X', out, 'server', 'dist'], { cwd: dir });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`lambda.zip: ${Math.round(statSync(out).size / 1024)} KB, handler server/lambda.handler`);
