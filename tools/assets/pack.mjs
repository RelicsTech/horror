// Shrink exported GLBs: weld, quantise everything except position, meshopt-compress. node tools/assets/pack.mjs <src-dir> <dst-dir> [name-filter]
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const [src, dst, filt = ''] = process.argv.slice(2);
import { Logger, Verbosity } from "@gltf-transform/core";
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(dst, { recursive: true });
const used = new Set();
for (const f of fs.readdirSync(src).filter((x) => !x.endsWith('.glb') && x.includes(filt))) fs.copyFileSync(`${src}/${f}`, `${dst}/${f}`);
for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.glb') && x.includes(filt))) {
  const a = fs.statSync(`${src}/${f}`).size, d = await io.read(`${src}/${f}`);
  d.setLogger(new Logger(Verbosity.ERROR));
  if (f.endsWith('_col.glb')) { fs.copyFileSync(`${src}/${f}`, `${dst}/${f}`); continue; }
  // positions stay float: props are placed by node origin and collision must agree with what is drawn
  await d.transform(quantize({ pattern: /^(NORMAL|TEXCOORD)/, quantizeNormal: 8, quantizeTexcoord: 14 }), reorder({ encoder: MeshoptEncoder, target: 'size' }));
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  for (const m of d.getRoot().listMaterials()) used.add(m.getName());
  let tris = 0; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
  await io.write(`${dst}/${f}`, d);
  console.log(f, Math.round(tris), 'tris', (a / 1e6).toFixed(1), '->', (fs.statSync(`${dst}/${f}`).size / 1e6).toFixed(2), 'MB');
}
const lj = `${dst}/${filt}.json`;
if (filt && fs.existsSync(lj) && fs.existsSync('public/tex/index.json')) {
  const def = JSON.parse(fs.readFileSync(lj)), mats = JSON.parse(fs.readFileSync('public/levels/materials.json')), sets = JSON.parse(fs.readFileSync('public/tex/index.json')), t = new Set();
  for (const m of used) { const s = mats[m]?.t; for (const f of sets[s] ?? []) t.add(`tex/${s}_${f}`); }
  def.tex = [...t].sort(); fs.writeFileSync(lj, JSON.stringify(def));
}
