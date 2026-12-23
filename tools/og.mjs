// npm run og (after npm run build): draws one 1200 x 630 sharing image per page from its headline. Build again afterwards.
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const font = (f) => `data:font/woff2;base64,${readFileSync(`node_modules/${f}`, 'base64')}`;
const mark = readFileSync('src/components/Logo.astro', 'utf8').match(/<svg.*<\/svg>/)[0].replace('width="27" height="40"', 'width="44" height="65"');
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name === 'index.html' ? [join(d, e.name)] : []));
mkdirSync('public/og', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const f of walk('dist')) {
  const key = f.replaceAll('\\', '/').replace(/^dist\/|\/?index\.html$/g, '').replaceAll('/', '-') || 'home';
  const h1 = readFileSync(f, 'utf8').match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]+>/g, '');
  await p.setContent(`<style>@font-face{font-family:A;src:url(${font('@fontsource/abhaya-libre/files/abhaya-libre-latin-400-normal.woff2')})}@font-face{font-family:B;font-weight:600;src:url(${font('@fontsource/abhaya-libre/files/abhaya-libre-latin-600-normal.woff2')})}
    :root{--brass:#B79A61}body{margin:0;width:1200px;height:630px;box-sizing:border-box;padding:64px 72px 60px;background:#102C25;color:#F6F4EC;display:flex;flex-direction:column;font-family:A}.l{display:flex;align-items:center;gap:20px;font:600 38px/1 B}h1{font-weight:400;font-size:${h1.length > 48 ? 88 : 108}px;line-height:.95;letter-spacing:-.022em;margin:auto 0 0;max-width:1000px;text-wrap:balance}i{display:block;margin-top:38px;height:7px;border:solid var(--brass);border-width:2.5px 0}</style><div class=l>${mark}Compass Accounting</div><h1>${h1}</h1><i></i>`);
  await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `public/og/${key}.jpg`, quality: 82, type: 'jpeg' });
}
console.log(readdirSync('public/og').length, 'images'); process.exit();
