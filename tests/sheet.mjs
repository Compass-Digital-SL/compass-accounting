// node tests/sheet.mjs <prefix> : joins the slices of one screenshot side by side in tests/output/sheet-<prefix>.png
import sharp from 'sharp'; import { readdirSync } from 'node:fs';
const p = process.argv[2], d = 'tests/output/', f = readdirSync(d).filter((n) => n.startsWith(p) && /^\d+\.png$/.test(n.slice(p.length))).sort((a, b) => parseInt(a.slice(p.length)) - parseInt(b.slice(p.length)));
const m = await Promise.all(f.map((n) => sharp(d + n).metadata())), w = m[0].width + 14, h = Math.max(...m.map((x) => x.height));
const buf = await sharp({ create: { width: w * f.length, height: h, channels: 3, background: '#777' } }).composite(f.map((n, i) => ({ input: d + n, left: i * w, top: 0 }))).png().toBuffer();
await sharp(buf).resize({ width: Math.min(w * f.length, 2000) }).toFile(`${d}sheet-${p}.png`);
