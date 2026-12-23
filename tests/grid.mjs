// node tests/grid.mjs <out> <height> <slice>... : first part of several screenshots side by side, for a quick look.
import sharp from 'sharp';
const [out, H, ...l] = process.argv.slice(2), d = 'tests/output/', h = +H;
const m = await Promise.all(l.map((n) => sharp(d + n + '.png').metadata())), w = m[0].width + 14;
const parts = await Promise.all(l.map(async (n, i) => ({ input: await sharp(d + n + '.png').extract({ left: 0, top: 0, width: m[i].width, height: Math.min(h, m[i].height) }).toBuffer(), left: i * w, top: 0 })));
const b = await sharp({ create: { width: w * l.length, height: h, channels: 3, background: '#777' } }).composite(parts).png().toBuffer(); await sharp(b).resize({ width: Math.min(2000, w * l.length) }).toFile(`${d}${out}.png`);
