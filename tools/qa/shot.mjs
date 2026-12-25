// node tools/qa/shot.mjs <out-prefix> <query> <js file or inline>   Drives the dev server and saves frames.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'fs';
const [out, q, js] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +(process.env.W ?? 1280), height: +(process.env.H ?? 720) } });
const seen = new Map();
p.on('console', (m) => { if (!['error', 'warning'].includes(m.type()) || /GPU stall|swiftshader|GL Driver/i.test(m.text())) return; const k = m.text().slice(0, 40), n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n < 3) console.log('[page]', m.text().slice(0, 400)); });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto((process.env.URL ?? 'http://127.0.0.1:5173/') + (q ?? ''));
const shot = async (n) => { await p.screenshot({ path: `${out}${n}.jpg`, quality: 85, type: 'jpeg' }); };
const wait = (ms) => p.waitForTimeout(ms);
const code = fs.existsSync(js) ? fs.readFileSync(js, 'utf8') : js;
try { await new (Object.getPrototypeOf(async function () {}).constructor)('p', 'shot', 'wait', code)(p, shot, wait); } catch (e) { console.log('ERR', e.message); }
await b.close();
