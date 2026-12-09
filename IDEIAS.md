# Fase 1: ideias, direções e plano

Documento de proposta (briefing, seção 11). Você pediu que eu seguisse sem esperar suas respostas, então escolhi a direção e o conjunto de ideias. Tudo aqui pode ser trocado depois, e o código foi organizado para isso: poses, tempos e regiões ficam em `config/*.json`.

## 1. Ideias ranqueadas

Nota = impacto × (6 − esforço) × (6 − risco de desempenho). Cada fator vai de 1 a 5.

| # | Ideia | Impacto | Esforço | Risco | Nota | Decisão |
|---|---|---|---|---|---|---|
| 1 | **Partitura real de Chopin como menu.** Quatro incipits gravados com LilyPond (domínio público e CC BY-SA). Cada opção é um "movimento" com o seu trecho. | 5 | 3 | 1 | 75 | Entra |
| 2 | **Teclas que descem no hover.** Passar sobre uma opção afunda no piano as notas do primeiro acorde daquele trecho, sem som. | 4 | 2 | 1 | 80 | Trocada na construção: as teclas fora do quadro distraíam da leitura do menu. Agora elas tocam um arpejo lento e mudo na seção Estudos. |
| 3 | **Placa com o nome do Diogo** gravada em latão na tampa do teclado, onde fica a marca do fabricante (a marca original foi removida do modelo). | 4 | 1 | 1 | 100 | Entra |
| 4 | **Giro de 360° em velocidade constante** que desacelera direto na estante, sem parada intermediária. Botão "Pular" disponível. | 5 | 2 | 1 | 100 | Entra |
| 5 | **Pano com física de verdade.** Simulação de tecido no Blender, gravada quadro a quadro numa textura de animação (VAT) e tocada por shader. | 5 | 4 | 2 | 40 | Entra (com fallback por shader) |
| 6 | **Luz de palco que segue o ponteiro.** O foco desliza de leve e o laqueado responde. Desligada em toque e em movimento reduzido. | 3 | 2 | 1 | 60 | Entra |
| 7 | **Tampa que abre no "Noturno" (eventos)** e mostra cordas, martelos e a moldura dourada sob luz quente. | 5 | 3 | 3 | 45 | Entra, em todos os níveis de qualidade (o interior custa ~107 mil triângulos) |
| 8 | **Materialização do Diogo** por partículas amostradas da máscara do recorte, mais a alternativa "feixe de luz" para comparar. | 5 | 4 | 3 | 30 | Entra (as duas) |
| 9 | **CTA fixo de WhatsApp**, discreto, depois da revelação. | 5 | 1 | 1 | 125 | Entra |
| 10 | **Cartão de compartilhamento** com o piano real e o nome, capturado da própria cena. | 4 | 1 | 1 | 100 | Entra |
| 11 | **Grão de filme e vinheta** muito sutis (pós-processamento, só nos níveis alto e médio). | 2 | 1 | 2 | 40 | Entra |
| 12 | **Modo "luz de leitura"**: acende a sala para textos longos. | 3 | 3 | 1 | 45 | Fica para depois: os painéis já têm contraste AA |
| 13 | **Rack focus** (profundidade de campo) nas transições. | 3 | 3 | 4 | 18 | Fica de fora: custo alto no celular para pouco ganho |
| 14 | **Título refletido no laqueado** por reflexo planar na tampa. | 3 | 3 | 4 | 18 | Fica de fora nesta versão |
| — | Vídeos, agenda, imprensa, depoimentos, galeria | — | — | — | — | Fora: não há material (resposta 9) |

## 2. Três direções visuais

As três respeitam o que o briefing fixou: sala de concerto à noite, preto quente, marfim e um único acento de latão. Elas mudam a forma de escrever esse clima. O moodboard está em `docs/direcoes.html`.

**A. Noturno (escolhida).** O site é o programa impresso de um recital noturno. A tipografia é Didone, como nas primeiras edições de Chopin dos anos 1830, impressas com tipos de Didot. Os títulos usam versaletes e numeração romana, separados por filetes finos de latão. Os painéis são escuros e opacos, sem vidro fosco nem brilho. O único papel claro é a partitura dentro da cena, e por isso ela chama o olhar.
- Cores: preto quente `#0F0D0B`, marfim `#ECE4D3`, cinza de texto `#9A9083` e latão `#B79A62`, este só em filetes, números e foco.
- Fontes: Bodoni Moda (títulos, eixo de tamanho óptico) e Jost (interface e legendas).

**B. Primeira edição.** A interface inteira vira papel: painéis marfim com tinta sépia e filetes duplos (grosso e fino) de frontispício, flutuando sobre a sala escura. A leitura é ótima, mas cada painel claro compete com o piano, e o briefing pede que o texto nunca dispute com ele.

**C. Câmara.** Mais intimista: tons de feltro vinho e nogueira, contraste mais baixo e um serif humanista mais macio. É acolhedora, mas perde o ar de palco e de alto padrão que vende casamentos.

**Por que A.** Mantém o piano como protagonista e leva o "clássico" para a tipografia, onde ele não pesa. A Didone tem um motivo concreto para estar aqui, e não é um palpite de categoria: é a letra das partituras de Chopin. As fontes sugeridas no briefing (Cormorant, Fraunces, Playfair) ficaram de fora porque viraram padrão de sites gerados por IA. Instrument Serif tem contraste baixo demais para os títulos grandes.

## 3. Mapa de cenas e câmeras

```mermaid
stateDiagram-v2
  [*] --> LOADING
  LOADING --> INTRO: tudo carregado e 1º quadro desenhado
  INTRO --> REVEAL: "Ver site"
  REVEAL --> MENU: pano sai → giro 360° → estante
  REVEAL --> MENU: "Pular"
  MENU --> SOBRE: I. Prelúdio
  MENU --> AULAS: II. Estudos
  MENU --> EVENTOS: III. Noturno
  MENU --> CONTATO: IV. Coda
  SOBRE --> MENU: Voltar (libera partículas)
  AULAS --> MENU: Voltar
  EVENTOS --> MENU: Voltar (fecha a tampa)
  CONTATO --> MENU: Voltar
```

| Estado | Câmera | Cena | Interface |
|---|---|---|---|
| INTRO | Alta, 3/4 frontal pelo lado dos graves, com micro-movimento de respiração | Piano coberto pelo pano, um foco de luz | Nome, frase de Chopin, botão "Ver site" |
| REVEAL | Órbita de 360° a 5,4 m, velocidade angular constante, depois aproximação com desaceleração contínua | O pano é puxado para trás e sai de quadro | Só o "Pular" |
| MENU | Frontal à estante, a partitura aberta ocupa a tela; no retrato, enquadra só a página direita | Estante erguida, partitura, topo do teclado | Opções desenhadas no papel e menu HTML equivalente |
| SOBRE | Por trás e à direita do banco (lado dos agudos), como na foto do estúdio, tirada do lado direito dele | Partículas formam o Diogo no banco | Biografia num painel do lado livre |
| AULAS | Rasante sobre o teclado, do agudo para o grave | As teclas tocam um arpejo lento, mudo | Teoria, piano e FAQ de aulas |
| EVENTOS | Alta, sobre a tampa aberta | A tampa abre e a luz quente cai sobre cordas e moldura | Casamentos e eventos, região atendida, FAQ de eventos |
| CONTATO | Ampla, piano pequeno no palco | O foco abre e o chão aparece | WhatsApp, Instagram e formulário |

## 4. Análise do modelo do piano

- **Fonte:** "grand piano", de local.yany (Sketchfab), licença CC BY 4.0, que permite uso comercial com crédito. A licença foi conferida na API pública do Sketchfab e está registrada em `CREDITOS.md`.
- **Original:** 584 mil triângulos, todos ligados a um esqueleto de 277 ossos. Só as cordas somavam 322 mil.
- **Problemas encontrados e corrigidos** (`tools/blender/prepare_piano.py`):
  - a tampa vinha aberta a 180°, caída ao lado do piano;
  - o banco estava atrás da cauda;
  - os ossos estavam espelhados em relação à malha, então os pivôs foram recalculados pela geometria;
  - havia arestas soltas e uma esfera auxiliar esquecida no arquivo;
  - a marca do fabricante foi removida.
- **Resultado:**
  - 153 mil triângulos e 2,7 MB, com meshopt e texturas WebP;
  - o gabinete laqueado não foi simplificado: só as cordas, os pinos e a mecânica, que ficam dentro da caixa;
  - peças separadas e com pivô próprio: `Lid`, `LidFront`, `LidProp`, `Fallboard`, `MusicStand`, `Keys` (88 teclas com atributo `_keyid`, do lá0 ao dó8) e `Bench`;
  - o interior (`Strings`, `Pins`, `Interior`, `Action`) fica escondido com a tampa fechada e aparece quando ela abre, em todos os níveis.
- **Limites:** o material laqueado é refeito no three.js (`MeshPhysicalMaterial` com clearcoat), com micro-variação de rugosidade procedural. O modelo não tem mapas de poeira nem de marcas de dedo, então essas marcas também são procedurais.

## 5. Plano de calibração (Sobre)

1. A foto de referência é `diogo-piano-estudio-escuro.jpg`: Diogo de perfil, mãos no teclado, fundo escuro. O recorte, feito localmente com BiRefNet, está em `public/img/diogo-estudio-recorte.webp`.
2. Com `?debug=calib`, a foto aparece sobreposta à cena com opacidade ajustável. No `lil-gui` dá para mexer em:
   - posição, alvo e FOV da câmera;
   - posição, escala e inclinação do plano onde o Diogo se materializa.

   O botão "Exportar" copia o JSON pronto para `config/camera-poses.json`.
3. Deixei uma calibração inicial feita por mim, alinhando a linha do teclado e a borda do gabinete.
4. **Aviso:** o piano da foto parece ser outro modelo (provavelmente um vertical, pelo reflexo da mão no tampo à frente). O alinhamento fica bom na linha do teclado e nas mãos, mas o corpo do piano nunca vai coincidir. Por isso a materialização usa só a figura do Diogo, e não o piano da foto. Uma foto dele ao lado de um piano de cauda, de perfil e com fundo escuro, deixaria o resultado perfeito (está em `PENDENCIAS.md`).

## 6. O que mudou durante a construção

- **Acorde no hover:** saiu do menu. A ideia 2 virou o arpejo mudo da seção Estudos.
- **Sobre:**
  - a câmera foi para trás e à direita do banco, porque a foto do estúdio mostra o Diogo por esse lado;
  - a figura tem a escala de uma pessoa sentada no banco;
  - as bordas cortadas da foto (costas e quadril) somem no escuro, em vez de virar linhas retas.
- **Telas em pé:**
  - celular e tablet abrem as seções numa folha que sobe de baixo;
  - a câmera desloca o enquadramento para cima, sem girar, e o assunto fica na parte livre da tela;
  - a página do menu é redesenhada com letras maiores.
- **Pano:** a simulação só assentou bem com um colisor refeito por voxels (remesh) e uma forma inicial que já cai em cortina e tenda. Os detalhes estão em `tools/blender/cloth_sim.py`.
