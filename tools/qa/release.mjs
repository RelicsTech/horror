// URL=https://host/path/ node tools/qa/release.mjs [shot]   Checks a published build as a visitor sees it: no test hooks, no errors, refresh, play, continue.
import { createRequire } from 'module'; const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const U = process.env.URL, out = process.argv[2]; let bad = 0; const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.env.GPU ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [], fails = [], out3 = new Set(); let bytes = 0;
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
p.on('response', (r) => { bytes += +(r.headers()['content-length'] ?? 0); if (r.status() >= 400) fails.push(r.status() + ' ' + r.url()); if (/^http/.test(r.url()) && !r.url().startsWith(U)) out3.add(r.url()); });
const t0 = Date.now(); await p.goto(U); await p.waitForSelector('.title', { timeout: 120000 }); ok('menu appears', true, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
ok('no test hooks', await p.evaluate(() => typeof G === 'undefined' && typeof DIR === 'undefined'));
ok('no Continue on a first visit', (await p.locator('.title button', { hasText: 'Continue' }).count()) === 0);
await p.waitForTimeout(6000); if (out) await p.screenshot({ path: `${out}_title.jpg`, type: 'jpeg', quality: 88 });
await p.locator('.title button', { hasText: 'New game' }).click(); await p.waitForFunction(() => !document.querySelector('.title'), null, { timeout: 60000 });
await p.waitForFunction(() => [...document.querySelectorAll('.subs p, .cap .w')].map((e) => e.textContent).join('').length > 12, null, { timeout: 120000 }); ok('the first scene starts talking', true, await p.evaluate(() => [...document.querySelectorAll('.cap, .subs p')].map((e) => e.textContent).join(' | ')));
ok('mouse is captured', await p.evaluate(() => !!document.pointerLockElement)); await p.waitForTimeout(2500); if (out) await p.screenshot({ path: `${out}_play.jpg`, type: 'jpeg', quality: 88 });
await p.reload(); await p.waitForSelector('.title', { timeout: 120000 }); ok('Continue after a refresh', (await p.locator('.title button', { hasText: 'Continue' }).count()) === 1);
ok('no failed requests', !fails.length, fails.slice(0, 4).join(' | ')); ok('nothing from outside the folder', !out3.size, [...out3].slice(0, 4).join(' | ')); ok('no errors', !errs.length, errs.slice(0, 4).join(' | '));
console.log(`     ${(bytes / 1e6).toFixed(1)} MB in all`); await b.close(); process.exit(bad ? 1 : 0);
