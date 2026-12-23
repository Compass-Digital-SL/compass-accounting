// node tests/shots.mjs <width> <height> <path>... : full-page screenshots of a running site, cut into slices in tests/output.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
const [w, h, ...paths] = process.argv.slice(2), base = process.env.BASE ?? 'http://localhost:4194', cut = Number(process.env.CUT ?? 1700);
mkdirSync('tests/output', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
await Promise.all(paths.map(async (p) => {
  const c = await b.newContext({ viewport: { width: +w, height: +h }, reducedMotion: 'reduce' }), pg = await c.newPage();
  await pg.goto(base + p, { waitUntil: 'load' }); await pg.evaluate(() => document.fonts.ready);
  const img = await pg.screenshot({ fullPage: true }), H = (await sharp(img).metadata()).height, name = p.replace(/[^a-z0-9]+/gi, '_');
  for (let i = 0; i * cut < H; i++) await sharp(img).extract({ left: 0, top: i * cut, width: +w, height: Math.min(cut, H - i * cut) }).toFile(`tests/output/${w}${name}${i}.png`);
  console.log(w, p, H);
}));
process.exit();
