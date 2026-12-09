// Otimiza o piano preparado no Blender para a web.
// Uso: node tools/pipeline/optimize-piano.mjs [entrada.glb] [saida.glb]
//
// 1. Separa pivô e malha: cada peça vira um nó-pivô limpo (Lid, Keys, MusicStand...)
//    com um filho "<nome>_mesh". A quantização mexe só no filho, e o pivô continua
//    girando em torno do ponto certo.
// 2. Remove duplicatas, compacta texturas em WebP (máx. 2048 px).
// 3. Quantiza posições, normais e UVs (o atributo _keyid fica em float) e comprime com meshopt.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, meshopt, textureCompress, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const input = process.argv[2] ?? 'assets-src/cache/piano-prepared.glb';
const output = process.argv[3] ?? 'public/models/piano.glb';

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const doc = await io.read(input);
const root = doc.getRoot();

for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const child = doc.createNode(`${node.getName()}_mesh`).setMesh(mesh);
  node.setMesh(null);
  node.addChild(child);
}

await doc.transform(
  dedup(),
  prune({ keepAttributes: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 86 }),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD_\d)$/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);

await io.write(output, doc);
const kb = (p) => Math.round(statSync(p).size / 1024);
console.log(`piano: ${kb(input)} KB -> ${kb(output)} KB (${output})`);
for (const n of root.listNodes()) {
  if (!n.getName().endsWith('_mesh')) console.log('  nó:', n.getName(), 'pos', n.getTranslation().map((v) => +v.toFixed(4)).join(', '));
}
