// npm test (after npm run build). Serves dist with the headers from vercel.json, then checks
// the HTML, links, layout, accessibility, navigation, statement, article filters and form in Chrome.
// The form is also checked in live mode, against a pretend server: npm run test:live builds that version first.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execSync } from 'node:child_process';
if (process.argv[2] === 'live') execSync('npx astro build --outDir tests/output/live', { env: { ...process.env, PUBLIC_FORM_ENDPOINT: '/test-endpoint' } });

const root = process.argv[2] === 'live' ? 'tests/output/live' : 'dist', fails = []; let passed = 0;
const ok = (c, msg) => { if (c) passed++; else { fails.push(msg); console.log('FAIL', msg); } };
const part = process.argv[2];                       // optional: html | layout | axe | use | form | live
const only = Number(process.argv[3]) || 0;          // optional: one viewport width for layout and axe
const want = (p) => !part || part === p;

/* ---- server ---- */
const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json')).headers.at(-1).headers.map((h) => [h.key, h.value]));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer((q, r) => {
  let f = join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); let code = 200;
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { f = join(root, '404.html'); code = 404; }
  r.writeHead(code, { ...headers, 'Content-Type': types[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise((d) => server.listen(0, d));
const base = `http://localhost:${server.address().port}`;

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const pages = walk(root).filter((f) => f.endsWith('index.html')).map((f) => f.slice(root.length).replaceAll('\\', '/').replace('index.html', '')).sort();

/* ---- static HTML ---- */
if (want('html')) {
  const html = Object.fromEntries(pages.map((p) => [p, readFileSync(join(root, p, 'index.html'), 'utf8')]));
  const seen = { title: {}, desc: {} }, map = readFileSync(join(root, 'sitemap-0.xml'), 'utf8');
  for (const [p, h] of Object.entries(html)) {
    const title = h.match(/<title>(.*?)<\/title>/)?.[1], desc = h.match(/name="description" content="(.*?)"/)?.[1];
    ok(title && !seen.title[title], `${p} title missing or repeated`); seen.title[title] = p;
    ok(desc?.length > 40 && !seen.desc[desc], `${p} description missing or repeated`); seen.desc[desc] = p;
    ok((h.match(/<h1[\s>]/g) ?? []).length === 1, `${p} needs exactly one h1`);
    ok(h.includes(`rel="canonical" href="https://compass-accounting.vercel.app${p}"`), `${p} canonical`);
    const og = h.match(/og:image" content="https:\/\/[^/]+(.*?)"/)?.[1]; ok(og && existsSync(join(root, og)), `${p} og image ${og}`);
    ok(!/<img(?![^>]*\salt)/.test(h), `${p} image without alt`);
    ok(!/<img(?![^>]*\swidth=)/.test(h), `${p} image without size`);
    for (const m of h.matchAll(/ld\+json">(.*?)<\/script>/g)) { try { JSON.parse(m[1]); passed++; } catch { ok(false, `${p} structured data`); } }
    ok(map.includes(`vercel.app${p}</loc>`), `${p} not in sitemap`);
    for (const [, href] of h.matchAll(/<a[^>]*\shref="([^"]*)"/g)) {
      if (/^(https?:|mailto:|tel:)/.test(href)) { ok(p.startsWith('/insights/') && /^https:\/\/(www\.)?(ird\.gov\.lk|documents\.gov\.lk|epf\.lk|etfb\.lk|ft\.lk|taxadvisor\.lk)\//.test(href), `${p} unexpected external link ${href}`); continue; }
      const [path, hash] = href.replace(/\?[^#]*/, '').split('#'), target = path || p;
      ok(html[target], `${p} broken link ${href}`);
      if (hash && html[target]) ok(html[target].includes(`id="${hash}"`), `${p} broken anchor ${href}`);
    }
  }
  ok(readFileSync(join(root, 'robots.txt'), 'utf8').includes('sitemap-index.xml'), 'robots.txt sitemap');
}

/* ---- browser ---- */
const browser = part === 'html' ? null : await chromium.launch({ channel: 'chrome' });
const pool = async (jobs, n = 4) => { const q = [...jobs]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await q.shift()(); })); };
const open = async (w, h, path, opts = {}) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, ...opts }), p = await c.newPage(); p.errs = []; p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(60000);
  p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text())); p.on('pageerror', (e) => p.errs.push(String(e)));
  p.on('response', (r) => r.status() >= 400 && !path.includes('nowhere') && p.errs.push(`${r.status()} ${r.url()}`));
  await p.goto(base + path, { waitUntil: 'load' }); return p;
};

if (want('layout')) await pool([[360, 740], [768, 1024], [1100, 800], [1440, 900], [1920, 1080]].filter(([w]) => !only || w === only).flatMap(([w, h]) => pages.map((path) => async () => {
  const p = await open(w, h, path, { reducedMotion: 'reduce' });
  const r = await p.evaluate(async () => {
    const imgs = [...document.images].filter((i) => i.offsetWidth); imgs.forEach((i) => { i.loading = 'eager'; });
    for (let n = 0; n < 160 && imgs.some((i) => !i.complete); n++) await new Promise((r) => setTimeout(r, 50));
    const vw = document.documentElement.clientWidth;
    const out = [...document.querySelectorAll('h1,h2,h3,p,a,li,button,input,select,textarea,label,dd,dt')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > vw + 1 || b.left < -1) && !e.closest('dialog,.sr,.skip'); }).map((e) => e.tagName + ':' + e.textContent.trim().slice(0, 30));
    return { over: document.documentElement.scrollWidth - vw, broken: imgs.filter((i) => !i.naturalWidth).length, out };
  });
  ok(r.over <= 0, `${path} @${w} overflows by ${r.over}px`); ok(!r.out.length, `${path} @${w} off screen: ${r.out.slice(0, 3)}`);
  ok(!r.broken, `${path} @${w} ${r.broken} broken images`); ok(!p.errs.length, `${path} @${w} console: ${p.errs.slice(0, 2)}`);
  await p.context().close();
})));

if (want('axe')) {
  const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
  await pool([1440, 390].filter((w) => !only || w === only).flatMap((w) => [...pages, '/nowhere/'].map((path) => async () => {
    const p = await open(w, 860, path, { reducedMotion: 'reduce', bypassCSP: true });
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.removeAttribute('name'); d.open = true; }));
    await p.evaluate(axe);
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((x) => `${x.id} (${x.nodes.length}) ${x.nodes[0].target} ${x.nodes[0].any[0]?.message?.slice(0, 110) ?? ''}`));
    ok(!v.length, `${path} @${w} axe: ${v.join(' | ')}`); await p.context().close();
  })));
}

if (want('use')) await pool([
  async () => { // mobile menu
    const p = await open(390, 844, '/'), d = p.locator('dialog#menu'), b = p.getByRole('button', { name: 'Menu' });
    await b.click(); ok(await d.isVisible(), 'menu opens'); await p.keyboard.press('Escape'); await d.waitFor({ state: 'hidden' });
    ok(await b.evaluate((e) => e === document.activeElement), 'focus returns to the menu button');
    await b.click(); await d.getByRole('button', { name: 'Close' }).click(); await d.waitFor({ state: 'hidden' }); passed++;
    for (const [n, u] of [['Services', '/services/'], ['Payroll', '/services/payroll/'], ['Who we help', '/who-we-help/'], ['About', '/about/'], ['Insights', '/insights/'], ['Contact', '/contact/'], ['Our process', '/our-process/'], ['Book a consultation', '/contact/#consultation']]) {
      await b.click(); await d.getByRole('link', { name: n, exact: true }).click(); await p.waitForURL(base + u); passed++;
    }
    ok(!p.errs.length, `menu console: ${p.errs}`); await p.context().close();
  },
  async () => { // desktop navigation
    const p = await open(1440, 900, '/'), nav = p.getByRole('navigation', { name: 'Main' });
    for (const [n, u] of [['Who we help', '/who-we-help/'], ['About', '/about/'], ['Insights', '/insights/'], ['Contact', '/contact/']]) {
      await nav.getByRole('link', { name: n, exact: true }).click(); await p.waitForURL(base + u); ok(await nav.getByRole('link', { name: n, exact: true }).getAttribute('aria-current') === 'page', `${n} marked current`);
    }
    const dd = p.locator('.dd'), sum = dd.locator('summary');
    await sum.press('Enter'); ok(await dd.locator('.panel').isVisible(), 'services list opens from the keyboard'); await p.keyboard.press('Escape'); ok(!(await dd.evaluate((e) => e.open)) && await sum.evaluate((e) => e === document.activeElement), 'Escape closes the services list');
    await sum.click(); await p.mouse.click(20, 700); ok(!(await dd.evaluate((e) => e.open)), 'a click elsewhere closes the services list');
    const names = await dd.locator('li a').evaluateAll((l) => l.map((a) => a.getAttribute('href'))); ok(names.length === 6, 'six services listed');
    for (const href of names) { await sum.click(); await dd.locator(`a[href="${href}"]`).click(); await p.waitForURL(base + href); passed++; }
    await p.getByRole('banner').getByRole('link', { name: 'Book a consultation' }).click(); await p.waitForURL('**/contact/#consultation'); passed++;
    await p.getByRole('link', { name: 'Compass Accounting, home' }).first().click(); await p.waitForURL(base + '/'); passed++;
    await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(500); ok(await p.locator('header.top').evaluate((e) => getComputedStyle(e).backgroundColor) === 'rgb(246, 244, 236)', 'header turns light once scrolled');
    await p.goto(base + '/'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.className) === 'skip', 'skip link is first'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => document.activeElement.id) === 'main', 'skip link moves focus');
    ok(!p.errs.length, `navigation console: ${p.errs}`); await p.context().close();
  },
  async () => { // every button-like link in the page body goes where it says
    const p = await open(1440, 900, '/services/payroll/'); await p.locator('main').getByRole('link', { name: 'Book a consultation' }).first().click(); await p.waitForURL('**/contact/?service=payroll#consultation');
    ok(await p.locator('#service').inputValue() === 'payroll', 'service chosen from the link'); await p.context().close();
  },
  async () => { // statement: one line open at a time, page below does not move, figures add up on screen
    const p = await open(1440, 900, '/', { reducedMotion: 'reduce' }), d = p.locator('.sheet details'), num = (t) => Number(t.replace(/[(),]/g, '')) * (t.includes('(') ? -1 : 1), top = () => p.locator('#tr').evaluate((e) => e.getBoundingClientRect().top + scrollY), before = await top();
    for (let i = 0; i < 4; i++) {
      if (i) await d.nth(i).locator('summary').press('Enter');
      ok(await d.evaluateAll((l) => l.filter((x) => x.open).length) === 1 && await d.nth(i).evaluate((e) => e.open), `statement line ${i + 1} opens alone`);
      const total = num(await d.nth(i).locator('summary .am').innerText()), parts = (await d.nth(i).locator('li .am').allInnerTexts()).map(num);
      ok(parts.length === 3 && parts.reduce((a, b) => a + b, 0) === total, `statement line ${i + 1} adds up`); ok(Math.abs(await top() - before) < 1, `page does not jump at line ${i + 1}`);
    }
    await p.context().close();
  },
  async () => { // FAQ
    const p = await open(1440, 900, '/contact/'), d = p.locator('.faq details'); await d.nth(0).locator('summary').press('Enter'); await d.nth(1).locator('summary').press('Enter');
    ok(await d.nth(1).evaluate((e) => e.open) && !(await d.nth(0).evaluate((e) => e.open)), 'one answer open at a time'); await p.context().close();
  },
  async () => { // insights search and categories
    const p = await open(1440, 900, '/insights/'), shown = () => p.locator('[data-list] > li:visible').count(), q = p.getByLabel('Search articles'), count = p.locator('[data-count]');
    ok(await shown() === 6, 'six articles'); await q.fill('surcharge'); ok(await shown() === 1 && await count.innerText() === '1 article', 'search looks inside articles'); ok(!p.url().includes('surcharge'), 'search stays out of the address');
    await q.fill('zebra'); ok(await shown() === 0 && await p.getByText('Nothing matches that yet.').isVisible(), 'empty result explained'); await p.getByRole('button', { name: 'Show all articles' }).click(); ok(await shown() === 6 && await q.inputValue() === '', 'reset');
    for (const c of await p.locator('[data-c]:not([data-c=""])').allInnerTexts()) { await p.getByRole('button', { name: c, exact: true }).click(); ok(await shown() === 1 && (await p.locator('[data-list] > li:visible p.m').innerText()) === c, `category ${c}`); }
    await p.goto(base + '/insights/?category=Compliance'); ok(await shown() === 1 && await p.getByRole('button', { name: 'Compliance' }).getAttribute('aria-pressed') === 'true', 'category from the address');
    await p.locator('[data-list] > li:visible a').click(); await p.waitForURL('**/epf-and-etf-for-employers/'); await p.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Compliance' }).click(); await p.waitForURL('**/insights/?category=Compliance'); ok(await shown() === 1, 'category link from an article');
    ok(!p.errs.length, `insights console: ${p.errs}`); await p.context().close();
  },
  async () => { // no JavaScript: content readable, form cannot pretend to work
    const p = await open(390, 844, '/contact/', { javaScriptEnabled: false }); ok(await p.locator('form [type=submit]').isDisabled(), 'form disabled without JavaScript'); ok(await p.getByRole('navigation', { name: 'Main' }).isVisible(), 'navigation visible without JavaScript');
    await p.goto(base + '/insights/'); ok(await p.locator('[data-list] > li:visible').count() === 6, 'articles listed without JavaScript'); await p.context().close();
  },
  async () => { // 404
    const p = await open(1440, 900, '/nowhere/'); ok(await p.getByRole('heading', { level: 1 }).innerText() === 'This entry does not balance.', '404 page'); await p.getByRole('link', { name: 'Go to the home page' }).click(); await p.waitForURL(base + '/'); passed++; await p.context().close();
  },
  async () => { // layout stability and weight, motion on
    const p = await open(390, 844, '/'); let bytes = 0, js = 0;
    p.on('response', async (r) => { const n = (await r.body().catch(() => '')).length; bytes += n; if (r.url().endsWith('.js')) js += n; });
    await p.addInitScript(() => { window.cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
    await p.reload({ waitUntil: 'networkidle' }); for (let y = 0; y < 9000; y += 600) { await p.mouse.wheel(0, 600); await p.waitForTimeout(60); } const cls = await p.evaluate(() => window.cls);
    ok(cls < 0.05, `layout shift ${cls}`); ok(js < 15000, `script weight ${js}`); console.log(`home on a phone: ${Math.round(bytes / 1024)} KB before compression, ${js} B script, layout shift ${cls.toFixed(4)}`); await p.context().close();
  },
], 4);

const fill = async (p) => {
  await p.getByLabel('Full name').fill('Test Person'); await p.getByLabel('Email address').fill('test@example.com'); await p.getByLabel('Service of interest').selectOption('not-sure');
  await p.getByLabel('What do you need help with?').fill('Our books are behind.'); await p.getByRole('checkbox').check();
};
if (want('form')) { // demonstration mode
  const p = await open(1440, 900, '/contact/'), sent = []; p.on('request', (r) => { if (r.method() !== 'GET' || /example\.com|Test/.test(r.url())) sent.push(r.url()); });
  const send = p.getByRole('button', { name: 'Request a consultation (demo)' }), errors = p.locator('[data-errors] li');
  await send.click(); ok(await errors.count() === 5, 'five missing answers listed'); ok(await p.evaluate(() => document.activeElement.hasAttribute('data-errors')), 'focus moves to the error list');
  ok(await p.locator('#email').getAttribute('aria-invalid') === 'true' && (await p.locator('#email').getAttribute('aria-describedby')).includes('email-e'), 'errors linked to fields');
  await errors.first().getByRole('link').click(); ok(await p.evaluate(() => document.activeElement.id) === 'name', 'error link focuses the field');
  await fill(p); await p.getByLabel('Email address').fill('not-an-email'); await p.getByRole('radio', { name: 'Phone' }).check(); await send.click(); ok(await errors.count() === 2, 'bad email and missing phone caught');
  await p.getByLabel('Email address').fill('test@example.com'); ok(await p.locator('#email-e').count() === 0, 'error clears once fixed'); await p.getByLabel('Phone number').fill('call me'); await send.click(); ok(await errors.count() === 1, 'letters in the phone number caught'); await p.getByLabel('Phone number').fill('+00 000 0000');
  await p.getByRole('radio', { name: 'Me, as an individual' }).check(); ok(await p.locator('#business').isHidden(), 'business name hidden for individuals');
  await send.click(); ok(await p.getByText('Nothing was sent.').isVisible() && await p.locator('[data-form]').isHidden(), 'honest demonstration result'); ok(await p.evaluate(() => document.activeElement.hasAttribute('data-done')), 'focus moves to the result');
  ok(!sent.length && !p.url().includes('Test'), `nothing sent or put in the address: ${sent}`); await p.getByRole('button', { name: 'Return to my answers' }).click(); ok(await p.locator('#name').inputValue() === 'Test Person', 'answers kept'); ok(!p.errs.length, `form console: ${p.errs}`); await p.context().close();
}
if (part === 'live') { // a build with PUBLIC_FORM_ENDPOINT=/test-endpoint
  const p = await open(1440, 900, '/contact/'); let mode = 500, body, hits = 0;
  await p.route('**/test-endpoint', async (r) => { hits++; body = r.request().postDataJSON(); await new Promise((d) => setTimeout(d, 400)); return mode === 'drop' ? r.abort() : r.fulfill({ status: mode, body: '{}' }); });
  ok(await p.getByText('This form is a demonstration.').count() === 0, 'no demonstration note in live mode'); const send = p.locator('form [type=submit]'); await fill(p);
  for (const m of [500, 'drop']) {
    mode = m; await send.click(); ok(await send.innerText() === 'Sending…' && await send.isDisabled(), `sending state (${m})`);
    await p.getByText('Your request was not sent.').waitFor(); ok(await p.locator('#name').inputValue() === 'Test Person' && await send.isEnabled(), `failure keeps the answers (${m})`); ok(await p.locator('[data-done]').isHidden(), `no false success (${m})`);
  }
  mode = 200; await send.click(); await p.getByRole('heading', { name: 'Your request has been received.' }).waitFor(); ok(hits === 3, 'one request for each press');
  ok(body.email === 'test@example.com' && body.service === 'not-sure' && body.method === 'Email' && body.consent === 'yes' && body._gotcha === '', `payload ${JSON.stringify(body)}`); await p.context().close();
}

// Chrome on Windows can take a minute to close; process.exit ends it anyway.
await Promise.race([browser?.close(), new Promise((r) => setTimeout(r, 3000))]); server.close();
console.log(`${part ?? 'all'}${only || ''}: ${passed} checks passed, ${fails.length} failed, ${pages.length} pages`);
process.exit(fails.length ? 1 : 0);
