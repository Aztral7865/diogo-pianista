// Gera as versões web das fotos do Diogo (AVIF, WebP e JPEG em três larguras) e o recorte com alfa.
// Uso: npm run assets:photos   (lê assets-src/fotos e assets-src/cache, escreve em public/img)
// O sharp descarta os metadados EXIF (inclusive localização) por padrão.
import sharp from 'sharp';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';

const SRC = 'assets-src/fotos';
const OUT = 'public/img';
const WIDTHS = [640, 1024, 1600];
mkdirSync(OUT, { recursive: true });

const photos = [
  { file: 'diogo-piano-estudio-escuro.jpg', name: 'diogo-estudio' },
  { file: 'diogo-regendo-orquestra.jpg', name: 'diogo-orquestra' },
  { file: 'maos-teclado.jpg', name: 'maos-teclado' },
  { file: 'diogo-casamento-piano-branco.jpg', name: 'diogo-casamento' },
  { file: 'diogo-piano-cauda-palco.webp', name: 'diogo-palco' },
];

const manifest = {};
for (const { file, name } of photos) {
  const img = sharp(`${SRC}/${file}`).rotate();
  const { width, height } = await img.metadata();
  manifest[name] = { width, height, widths: [] };
  for (const w of WIDTHS.filter((w) => w <= width)) {
    const base = img.clone().resize({ width: w, withoutEnlargement: true });
    await base.clone().avif({ quality: 52, effort: 6 }).toFile(`${OUT}/${name}-${w}.avif`);
    await base.clone().webp({ quality: 78, effort: 6 }).toFile(`${OUT}/${name}-${w}.webp`);
    await base.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(`${OUT}/${name}-${w}.jpg`);
    manifest[name].widths.push(w);
  }
}

// Recorte (fonte das partículas da seção Sobre): recorta no contorno do alfa e reduz.
const cut = sharp('assets-src/cache/diogo-estudio-recorte.png');
const meta = await cut.metadata();
const { info } = await cut.clone().trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
const left = -(info.trimOffsetLeft ?? 0), top = -(info.trimOffsetTop ?? 0);
await sharp('assets-src/cache/diogo-estudio-recorte.png')
  .extract({ left, top, width: info.width, height: info.height })
  .resize({ width: 900 })
  .webp({ quality: 82, alphaQuality: 90, effort: 6 })
  .toFile(`${OUT}/diogo-estudio-recorte.webp`);
manifest.recorte = { sourceWidth: meta.width, sourceHeight: meta.height, crop: { left, top, width: info.width, height: info.height } };

writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2));
const total = (await import('node:fs')).readdirSync(OUT).reduce((s, f) => s + statSync(`${OUT}/${f}`).size, 0);
console.log(`fotos prontas em ${OUT} (${Math.round(total / 1024)} KB no total)`);
console.log(JSON.stringify(manifest.recorte));
