// node tools/qa/playthrough.mjs <chapter | chapter:beat, from a save an earlier run left> [pick 0|1] [seconds]   Plays a chapter with tools/qa/bot.js on the dev server or a QA build (URL=...).
import { createRequire } from 'module';
import fs from 'fs';
import { fileURLToPath } from 'url';
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright');
const [chapter = 'cut', pick = '0', secs = '55'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: [...(process.env.GPU ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--mute-audio', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
const seen = new Map();
p.on('console', (m) => { const t = m.text(); if (t.startsWith('BOTSAVE ')) { const d = JSON.parse(t.slice(8)); fs.mkdirSync(`.cache/saves/${pick}`, { recursive: true }); fs.writeFileSync(`.cache/saves/${pick}/${d.chapter}_${d.beat}.json`, JSON.stringify(d)); return; }
  if (t.startsWith('BOT ')) return console.log(t.slice(4)); if (!['error', 'warning'].includes(m.type()) || /GPU stall|swiftshader|GL Driver/i.test(t)) return; const k = t.slice(0, 50), n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n < 3 && !/^audio voice/.test(t)) console.log('[page]', t.slice(0, 500)); });
p.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 600)));
await p.goto(process.env.URL ?? 'http://127.0.0.1:5173/');
await p.waitForSelector('.title', { timeout: 60000 });
const src = {}; for (const f of fs.readdirSync(new URL('../../src/story/', import.meta.url))) { const t = fs.readFileSync(new URL('../../src/story/' + f, import.meta.url), 'utf8'), c = t.match(/^\s+id: '(\w+)', title:/m)?.[1]; if (c) src[c] = [...t.matchAll(/^\s+id: '([\w-]+)', label:/gm)].map((m) => m[1]); }
if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.setViewportSize({ width: 800, height: 450 }); let n = 0; await p.exposeFunction('snap', (name) => p.screenshot({ path: `${process.env.SHOTS}/${String(n++).padStart(3, '0')}_${name}.jpg`, type: 'jpeg', quality: 80 })); }
await p.addScriptTag({ path: fileURLToPath(new URL('./bot.js', import.meta.url)) });
await p.evaluate(async ({ src }) => { BOT.names = src; const P = Object.getPrototypeOf; const b = G.player; window.__T = { Ray: b.cam.constructor && G.use.ray.constructor, Box3: b.box.constructor, Line3: b.seg.constructor }; }, { src });
await p.evaluate((o) => BOT.start(o), { chapter, save: chapter.includes(':') ? JSON.parse(fs.readFileSync(`.cache/saves/${pick}/${chapter.replace(':', '_')}.json`, 'utf8')) : undefined, pick: +pick, ms: +secs * 1000, until: process.env.UNTIL, sab: process.env.LOSE, speed: process.env.SPEED ? +process.env.SPEED : undefined, shots: !!process.env.SHOTS });
await b.close();
