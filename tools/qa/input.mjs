// node tools/qa/input.mjs <save.json>   Real mouse capture and keys through Playwright: Continue, look, walk, pause, resume, use.
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); let bad = 0;
const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) bad++; };
const U = process.env.URL ?? 'http://127.0.0.1:5173/';
await p.goto(U); await p.waitForSelector('.title', { timeout: 60000 });
await p.evaluate((s) => G.saves.write(s), JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))); await p.reload(); await p.waitForSelector('.title', { timeout: 60000 }); await p.waitForTimeout(500);
await p.mouse.click(...(await p.locator('.title button', { hasText: 'Continue' }).boundingBox().then((r) => [r.x + 20, r.y + 10])));
await p.waitForFunction(() => G.playing && G.player.canMove, null, { timeout: 60000 }); await p.waitForTimeout(1500);
const st = () => p.evaluate(() => ({ lock: !!document.pointerLockElement, yaw: G.player.yaw, pitch: G.player.pitch, pos: G.player.pos.toArray(), paused: G.paused }));
let a = await st(); ok('mouse is captured', a.lock);
await p.mouse.move(320, 180); for (let i = 0; i < 8; i++) await p.mouse.move(320 + i * 12, 180 + i * 4); await p.waitForTimeout(700); let c = await st(); ok('mouse looks around', Math.abs(c.yaw - a.yaw) > 0.02, `${(c.yaw - a.yaw).toFixed(3)} rad`);
await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); a = await st(); ok('W walks', Math.hypot(a.pos[0] - c.pos[0], a.pos[2] - c.pos[2]) > 0.3, `${Math.hypot(a.pos[0] - c.pos[0], a.pos[2] - c.pos[2]).toFixed(2)} m`);
await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(700); c = await st(); ok('losing the mouse pauses', c.paused && !c.lock);
await p.waitForTimeout(1500); await p.locator('button:visible', { hasText: 'Resume' }).click(); await p.waitForTimeout(900); c = await st(); ok('Resume takes the mouse back', !c.paused && c.lock);
ok('no script errors', !errs.length, errs.join(' | ')); await b.close(); process.exit(bad ? 1 : 0);
