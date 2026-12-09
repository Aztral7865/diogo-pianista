# Diogo Pianista

Site do Diogo, pianista e professor de música em Criciúma (SC).

O visitante encontra um piano de cauda 3D coberto por um pano branco num estúdio escuro. O pano sai e a câmera dá uma volta de 360° em torno do piano. A volta termina numa partitura de Chopin na estante, que funciona como menu.

Cada opção do menu é um "movimento" e leva a câmera a um lugar do piano:

| Movimento | Seção |
|---|---|
| I. Prelúdio | Sobre |
| II. Estudos | Aulas |
| III. Noturno | Casamentos e eventos |
| IV. Coda | Contato |

**No ar:** https://aztral7865.github.io/diogo-pianista/

## Rodar na máquina

Precisa de Node 24.

```bash
npm install
npm run dev          # http://127.0.0.1:5173/diogo-pianista/
npm run build        # verifica os tipos e gera dist/
npm run preview      # serve o build em http://127.0.0.1:4173/diogo-pianista/
```

## Testes

```bash
npx playwright install chromium   # uma vez
npm run test:e2e
```

São 13 testes de ponta a ponta, rodando contra o build de produção:

- versão estática e página sem JavaScript;
- formulário (erros, mensagem montada, janela bloqueada e campo isca);
- abertura completa, "Pular", teclado com foco e Esc;
- links diretos e pedidos no meio de uma transição;
- movimento reduzido e toque no celular.

A cena precisa de GPU. No Windows os testes usam o ANGLE com Direct3D 11 (`playwright.config.ts`). Sem GPU eles passam, mas devagar, e o FPS medido assim não vale.

## Parâmetros de endereço

| Parâmetro | Efeito |
|---|---|
| `#partitura`, `#sobre`, `#aulas`, `#eventos`, `#contato` | Entra direto no menu ou na seção. O endereço acompanha a seção aberta. |
| `?estatico` | Versão sem 3D: a mesma página que aparece quando não há WebGL2 ou JavaScript. |
| `?calmo` | Movimento reduzido. Também liga sozinho com a preferência do sistema. |
| `?q=high`, `?q=medium`, `?q=low` | Força o nível de qualidade. |
| `?sobre=feixe` | Alternativa da materialização do Diogo: um feixe de luz em vez de partículas. |
| `?debug=calib` | Calibra a foto do Diogo com a cena e exporta `camera-poses.json`. |
| `?debug=cam` | Ajusta as poses de câmera e a tampa, com exportação. |
| `?dados=pior` | Só no `npm run dev`: troca textos e formulário pelo pior caso realista (nome e e-mail longos, @ comprido, pergunta maior) para ver o que quebra; o interruptor Demo / Pior caso fica no pé da tela. Não entra no build. |

## Onde mexer

| Quero mudar... | Arquivo |
|---|---|
| Textos das seções, perguntas frequentes, contatos, SEO | `index.html` |
| Opções da partitura (numeral, título, rótulo, trecho) | `config/menu.json` |
| Onde a câmera fica em cada seção (paisagem e retrato) | `config/camera-poses.json` |
| Duração de cada movimento | `config/timings.json` |
| Luzes, materiais e níveis de qualidade | `config/scene.json` |
| Cores, fontes e espaçamentos | `src/styles/main.css` (tokens no `:root`) e `DESIGN.md` |

## Como o código se organiza

- `src/main.ts`: escolhe entre a experiência 3D e a página estática. Se o 3D falhar, cai para a estática.
- `src/app/experience.ts`: orquestra tudo. Carregamento, máquina de estados (carregando → abertura → revelação → menu → seções), entrada do usuário e o laço de desenho.
- `src/app/quality.ts`: escolhe o nível de qualidade pela GPU e baixa um nível se os quadros passarem de 42 ms.
- `src/scene/`:
  - `stage.ts`: renderizador e pós-processamento;
  - `environment.ts`: estúdio, luzes e poeira;
  - `piano.ts`: materiais, teclas, tampa e interior;
  - `cloth.ts`: o pano tocado por textura de animação;
  - `camera-rig.ts`: movimentos de câmera, respiração e paralaxe.
- `src/menu/score.ts`: as duas páginas da partitura desenhadas em canvas, com o realce no shader e o alvo do clique pela coordenada da página.
- `src/materialization/materialize.ts`: o Diogo se formando por partículas (ou pelo feixe) a partir do recorte da foto.
- `src/ui/`: painéis das seções e formulário de contato. O formulário abre o WhatsApp com a mensagem pronta, sem servidor e sem chave no código.

## Pipelines de arquivos

Os arquivos de origem pesados ficam em `assets-src/` e não vão para o Git. Os resultados ficam em `public/`.

| O quê | Como gerar |
|---|---|
| Piano | `blender -b -P tools/blender/prepare_piano.py -- <entrada.gltf> <saida.glb> <relatorio.json>` e depois `npm run assets:piano` |
| Pano (simulação de tecido gravada em `public/cloth/pano.vat`) | `blender -b --python-exit-code 1 -P tools/blender/cloth_sim.py -- assets-src/cache/piano-prepared.glb public/cloth/pano.vat <pasta-de-previas>`. Os parâmetros podem ser trocados pela variável `CLOTH_PARAMS` (JSON). |
| Trechos de Chopin | LilyPond 2.26 a partir de `tools/score/*.ly` |
| Fotos | `npm run assets:photos`. O recorte com fundo removido sai de `tools/pipeline/cutout.py`, que roda localmente. |
| Ícones e cartão de compartilhamento | `python tools/pipeline/favicon.py` e `node tools/dev/social.mjs` (com o servidor de desenvolvimento rodando) |
| Capturas de tela para revisão | `node tools/dev/capture.mjs <intro\|revelacao\|menu\|hover\|secoes\|tudo> [largura] [altura]` |

## Publicação

Cada push na `main` dispara o workflow `.github/workflows/pages.yml`. Ele instala, gera o build e publica no GitHub Pages.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| `PRODUCT.md` | O que o site precisa fazer e para quem |
| `IDEIAS.md` | Ideias ranqueadas, as três direções visuais e o mapa de cenas |
| `DESIGN.md` | O sistema visual: cores, tipografia, componentes e regras |
| `CREDITOS.md` | Origem e licença de cada recurso de terceiros |
| `PENDENCIAS.md` | O que ainda depende do Diogo ou de você |
