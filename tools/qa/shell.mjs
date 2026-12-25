// URL=.../ node tools/qa/shell.mjs [shot-prefix]   Menus, settings, pause, refresh and damaged saves on a QA build, the way a visitor meets them.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.env.URL ?? 'http://127.0.0.1:8123/inaudible/', shotTo = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await ctx.newPage();
const bad = [], outside = new Set(); let bytes = 0, fail = 0;
p.on('response', async (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); if (!r.url().startsWith(URL_) && !/^(data|blob):/.test(r.url())) outside.add(r.url()); bytes += +(r.headers()['content-length'] ?? 0); });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) fail++; };
const btn = (t) => p.locator('button:visible', { hasText: new RegExp('^' + t) }).first();
const shot = async (n) => { if (shotTo) await p.screenshot({ path: `${shotTo}${n}.jpg`, type: 'jpeg', quality: 85 }); };
const open = async () => { await p.goto(URL_); const t = Date.now(); await p.waitForSelector('.title', { timeout: 60000 }); return Date.now() - t; };
const db = (f, arg) => p.evaluate(([f, arg]) => new Promise((res, rej) => { const r = indexedDB.open('inaudible', 1); r.onsuccess = () => { const s = r.result.transaction('saves', 'readwrite').objectStore('saves'); const q = new Function('s', 'arg', 'return ' + f)(s, arg); q.onsuccess = () => { r.result.close(); res(q.result); }; q.onerror = rej; }; }), [f, arg]);

let ms = await open(); ok('menu appears', true, `${ms} ms, ${(bytes / 1e6).toFixed(1)} MB so far`); await p.waitForTimeout(1500); await shot('menu');
ok('no Continue on a first visit', (await btn('Continue').count()) === 0);
await btn('Settings').click(); await shot('settings');
await p.locator('input[aria-label="Overall"]').evaluate((i) => { i.value = '0.35'; i.dispatchEvent(new Event('input')); });
for (const [t, l, v] of [['Controls', 'Mouse sensitivity', '1.7'], ['Picture', 'Brightness', '1.2'], ['Access', 'Text size', '1.4']]) { await p.locator('.tabs button', { hasText: t }).click(); await p.locator(`input[aria-label="${l}"]`).evaluate((i, v) => { i.value = v; i.dispatchEvent(new Event('input')); }, v); await shot('set_' + t); }
await btn('Go back').click();
await open();
const s = await p.evaluate(() => ({ ...G.settings })); ok('settings survive a refresh', s.master === 0.35 && s.sensitivity === 1.7 && s.brightness === 1.2 && s.captionSize === 1.4);
ok('settings are applied, not just stored', await p.evaluate(() => Math.abs(G.player.sensitivity - 1.7) < 1e-6));
await p.evaluate(() => { G.input.lock = () => {}; }); await btn('New game').click();
await p.waitForFunction(() => G.playing && G.engine.time > 2, null, { timeout: 60000 }); await p.waitForFunction(async () => !!(await G.saves.read()), null, { timeout: 60000 }).catch(() => {});
let sv = await p.evaluate(() => G.saves.read()); ok('new game writes a checkpoint', sv?.data.chapter === 'prologue', sv?.data.label);
await p.evaluate(() => G.ui.pause()); await p.waitForTimeout(400); await shot('pause');
const t1 = await p.evaluate(() => G.world.g.engine.time); ok('pause opens', (await btn('Resume').count()) === 1 && (await p.evaluate(() => G.paused)));
await btn('Resume').click(); ok('resume', await p.evaluate(() => !G.paused));
await p.evaluate(async () => { const d = (await G.saves.read()).data; await G.saves.write({ ...d, beat: 0, label: 'good one' }); await G.saves.write({ ...d, beat: 1, label: 'newest' }); });
await open(); ok('Continue after a refresh', (await btn('Continue').count()) === 1, (await btn('Continue').textContent()));
await db("s.put({ id: 'main', sum: 1, json: '{\"v\":1,\"chapter\":\"prol' })"); await open(); await shot('recovered');
sv = await p.evaluate(() => G.saves.read()); ok('damaged save falls back to the one before', sv?.recovered && sv.data.label === 'good one'); console.log('     menu says:', (await p.locator('.title').innerText()).replace(/\s+/g, ' ').slice(0, 260));
await p.evaluate(() => { G.input.lock = () => {}; }); await btn('Continue').click(); await p.waitForFunction(() => G.playing, null, { timeout: 60000 }); ok('recovered save plays', true);
await p.waitForTimeout(800); await db("s.put({ id: 'main', sum: 1, json: 'x' })"); await db("s.put({ id: 'prev', sum: 2, json: 'y' })"); await open(); ok('both damaged: clean start, no crash', (await btn('Continue').count()) === 0 && (await btn('New game').count()) === 1);
ok('no failed requests', !bad.length, bad.slice(0, 4).join(' ')); ok('nothing loaded from outside the folder', !outside.size, [...outside].slice(0, 3).join(' ')); ok('no errors in the console', !errs.length, errs.slice(0, 3).join(' | '));
await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
