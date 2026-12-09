# Créditos e licenças

Todo recurso de terceiros usado no site permite uso comercial. Esta lista cobre tudo o que é publicado em `dist/`.

## Modelo 3D do piano

- **"grand piano"**, de **local.yany**: https://sketchfab.com/3d-models/grand-piano-911d564fa49947c78d9944575b2e1cd4
- **Licença:** CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Permite uso comercial, com crédito ao autor.
- **Crédito exigido**, presente no rodapé do Contato: *This work is based on "grand piano" by local.yany, licensed under CC-BY-4.0.*
- **Adaptações** (feitas por `tools/blender/prepare_piano.py` e `tools/pipeline/optimize-piano.mjs`):
  - tampa, estante e banco reposicionados;
  - peças separadas com pivôs próprios;
  - marca do fabricante removida;
  - cordas, pinos e mecânica simplificados;
  - texturas convertidas para WebP e malha comprimida com meshopt.
- **Arquivo publicado:** `public/models/piano.glb`.

## Trechos de Chopin na partitura (menu)

As obras de Chopin (1810–1849) estão em domínio público. As gravações em LilyPond usadas como fonte vêm do **Mutopia Project** (https://www.mutopiaproject.org). Os SVGs foram gerados com LilyPond 2.26 a partir de `tools/score/*.ly`.

| Arquivo publicado | Obra | Edição e digitação | Licença da fonte |
|---|---|---|---|
| `public/score/incipit-preludio.svg` | Prelúdio op. 28 nº 7 | Edition Peters, digitado por Magnus Lewis-Smith | Domínio público |
| `public/score/incipit-estudo.svg` | Estudo op. 10 nº 1 | Peters, Herrmann Scholtz (1900), digitado por Roland Goretzki | Domínio público |
| `public/score/incipit-noturno.svg` | Noturno op. 9 nº 2, início | G. Schirmer (1881), digitado por Renato Biolcati Rinaldi | CC BY-SA 3.0 |
| `public/score/incipit-coda.svg` | Noturno op. 9 nº 2, últimos compassos | mesma fonte do anterior | CC BY-SA 3.0 |

`incipit-noturno.svg` e `incipit-coda.svg` são adaptações de uma obra CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Por isso também ficam sob CC BY-SA 3.0, com crédito a Renato Biolcati Rinaldi, que aparece no rodapé do Contato.

## Fotos

- **Fotos do Diogo** (`public/img/diogo-*`, `public/img/maos-teclado-*`): acervo pessoal do Diogo, cedidas por ele para o site. Os originais não estão no repositório (`assets-src/fotos/` fica fora do Git). As versões publicadas saem de `tools/pipeline/photos.mjs`, em AVIF, WebP e JPEG nas larguras de 640, 1024 e 1600 px.
- **Recorte do Diogo** (`public/img/diogo-estudio-recorte.webp`): derivado da foto do estúdio. O fundo foi removido localmente com **rembg** (MIT) e o modelo **BiRefNet-portrait** (MIT), em `tools/pipeline/cutout.py`.
- Nenhuma foto de banco de imagens é usada.

## Imagens geradas a partir do próprio site

- **`public/og.jpg`** (cartão de compartilhamento): captura da cena real na pose do Contato, com o nome escrito nas fontes do site (`tools/dev/social.mjs`).
- **`public/favicon.svg`**: o "D" da Bodoni Moda, extraído da própria fonte (`tools/pipeline/favicon.py`).
- **`public/apple-touch-icon.png`**: desenhado a partir do `favicon.svg` (`tools/dev/social.mjs`).
- **`public/cloth/pano.vat`**: animação do pano, simulada no Blender (`tools/blender/cloth_sim.py`) sobre o modelo do piano acima.

## Fontes tipográficas

| Fonte | Autor | Licença | Pacote |
|---|---|---|---|
| Bodoni Moda (variável, com tamanho óptico) | Owen Earl (indestructible type*) | SIL Open Font License 1.1 | `@fontsource-variable/bodoni-moda` |
| Jost (variável) | Owen Earl (indestructible type*) | SIL Open Font License 1.1 | `@fontsource-variable/jost` |

## Bibliotecas que vão para o navegador

| Biblioteca | Licença |
|---|---|
| three.js r187 | MIT |
| postprocessing 6.39 | Zlib |
| GSAP 3.15 | GSAP Standard "no charge" license (uso comercial gratuito): https://gsap.com/standard-license |
| lil-gui 0.21 (só com `?debug=`) | MIT |

## Ferramentas (não publicadas)

Blender 5.3 (GPL), LilyPond 2.26 (GPL), Vite, TypeScript, Playwright, glTF Transform, meshoptimizer, sharp, rembg e fontTools. Elas só geram arquivos e nada delas vai para o site.
