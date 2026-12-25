// node tools/build/trim.mjs <dist>   Drops textures no level, prop or person in the build uses, and says what is left.
import fs from 'fs';
import path from 'path';
const D = process.argv[2] ?? 'dist', mats = JSON.parse(fs.readFileSync(`${D}/levels/materials.json`, 'utf8')), used = new Set();
const glbs = ['levels', 'people'].flatMap((d) => fs.readdirSync(`${D}/${d}`).filter((f) => f.endsWith('.glb')).map((f) => `${D}/${d}/${f}`));
if (glbs.length < 8) throw new Error('levels or people are missing from ' + D);
for (const f of glbs) { const b = fs.readFileSync(f), n = b.readUInt32LE(12); for (const m of JSON.parse(b.subarray(20, 20 + n)).materials ?? []) { const t = mats[(m.name ?? '').replace(/\.\d+$/, '')]?.t; if (t) used.add(t); } }
const src = fs.readdirSync(`${D}/assets`).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(`${D}/assets/${f}`, 'utf8')).join('');
let cut = 0;
for (const f of fs.readdirSync(`${D}/tex`)) { const t = f.replace(/_[a-z]+\.(ktx2|webp)$/, ''); if (!/\.(ktx2|webp)$/.test(f) || used.has(t) || src.includes(`"${t}"`) || src.includes('`' + t + '`')) continue; cut += fs.statSync(`${D}/tex/${f}`).size; fs.unlinkSync(`${D}/tex/${f}`); }
let total = 0, n = 0; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { total += fs.statSync(p).size; n++; } } }; walk(D);
console.log(`${D}: ${n} files, ${(total / 1e6).toFixed(1)} MB (${(cut / 1e6).toFixed(1)} MB of unused textures dropped)`);
// everything a level says it needs must be in the build; a dev server would answer a missing file with the page itself and hide it
const gone = []; for (const l of fs.readdirSync(`${D}/levels`)) if (/^[a-z]+\.json$/.test(l) && l !== 'materials.json') for (const t of JSON.parse(fs.readFileSync(`${D}/levels/${l}`, 'utf8')).tex ?? []) if (!fs.existsSync(`${D}/${t}`)) gone.push(`${l}: ${t}`);
const voice = JSON.parse(fs.readFileSync(`${D}/audio/voice.json`, 'utf8')); for (const v of Object.keys(voice)) if (!fs.existsSync(`${D}/audio/voice/${v}.mp3`)) gone.push('voice ' + v);
if (gone.length) { console.error('MISSING from the build:\n  ' + gone.join('\n  ')); process.exit(1); }
