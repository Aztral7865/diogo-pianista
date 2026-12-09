---
name: Diogo Pianista
description: Um recital noturno num piano de cauda 3D, com a partitura de Chopin como menu.
colors:
  stage-black: "#0f0d0b"
  panel-black: "#14110f"
  raised-black: "#1d1916"
  ivory: "#ece4d3"
  warm-text: "#d6ccba"
  stone: "#a79d91"
  brass: "#b79a62"
  brass-light: "#d6bd88"
  error-rose: "#e3a08f"
  hairline: "rgb(236 228 211 / 0.14)"
  hairline-strong: "rgb(236 228 211 / 0.28)"
  score-paper: "#efe7d6"
  score-ink: "#241c15"
  score-sepia: "#7a5424"
typography:
  display:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "clamp(3rem, 2.2rem + 4vw, 5.5rem)"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.01em"
    fontVariation: "'opsz' 96"
  headline:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "clamp(2.5rem, 2rem + 1.8vw, 3.625rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.012em"
    fontVariation: "'opsz' 72"
  title:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "1.625rem"
    fontWeight: 400
    lineHeight: 1.15
    fontVariation: "'opsz' 36"
  lede:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.4
  body:
    fontFamily: "Jost Variable, Jost, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Jost Variable, Jost, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.18em"
  loader:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "clamp(2.5rem, 2rem + 2vw, 3.5rem)"
    fontWeight: 400
    letterSpacing: "0.01em"
    fontVariation: "'opsz' 96"
  headline-compact:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "2.375rem"
    fontWeight: 400
    lineHeight: 1
    fontVariation: "'opsz' 72"
  quote:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "clamp(1.0625rem, 1rem + 0.4vw, 1.3125rem)"
    fontWeight: 400
    lineHeight: 1.45
  value:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "1.5rem"
    fontWeight: 400
  value-compact:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "1.25rem"
    fontWeight: 400
  wordmark:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "1.375rem"
    fontWeight: 500
    fontVariation: "'opsz' 28"
  wordmark-compact:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, serif"
    fontSize: "1.1875rem"
    fontWeight: 500
    fontVariation: "'opsz' 28"
  input:
    fontFamily: "Jost Variable, Jost, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  small:
    fontFamily: "Jost Variable, Jost, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
  error:
    fontFamily: "Jost Variable, Jost, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  fine:
    fontFamily: "Jost Variable, Jost, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  none: "0px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
  s8: "64px"
  s9: "96px"
components:
  button-primary:
    backgroundColor: "transparent"
    textColor: "{colors.ivory}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "rgb(183 154 98 / 0.14)"
    textColor: "{colors.ivory}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.stone}"
    typography: "{typography.label}"
    padding: "0 12px"
    height: "48px"
  button-quiet-hover:
    textColor: "{colors.ivory}"
  masthead-cta:
    backgroundColor: "transparent"
    textColor: "{colors.ivory}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  input:
    backgroundColor: "{colors.raised-black}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
    height: "48px"
  section-panel:
    backgroundColor: "{colors.panel-black}"
    textColor: "{colors.warm-text}"
    width: "min(32rem, 40vw)"
  score-page:
    backgroundColor: "{colors.score-paper}"
    textColor: "{colors.score-ink}"
---

# Design System: Diogo Pianista

## Overview

**Creative North Star: "O programa de um recital noturno"**

O site é o programa impresso de um recital à noite, entregue dentro da sala de concerto. O palco é preto quente e o único objeto claro é a partitura na estante. A interface fala como um programa de concerto: títulos em Didone, numeração romana em itálico, versaletes espaçados e filetes finos de latão. A Didone não é um palpite de categoria. É a letra das primeiras edições de Chopin, impressas com tipos de Didot nos anos 1830.

A densidade é baixa e a hierarquia é feita de tamanho e espaço, nunca de caixas. Os painéis são planos, opacos e escuros. Ficam no lado livre da tela, para que o texto nunca dispute com o piano. O movimento pertence à câmera: ela anda primeiro, em movimentos longos e suaves, e a interface só entra quando a câmera assenta.

Recusas confirmadas na direção escolhida (`IDEIAS.md`, direção A):

- vidro fosco, cartões com sombra e quadradinhos de ícone;
- cantos arredondados;
- uma segunda cor de acento;
- papel claro na interface;
- som de qualquer tipo.

**Key Characteristics:**
- Palco preto quente, texto marfim, um único acento de latão.
- Bodoni Moda com tamanho óptico casado ao corpo; Jost em versaletes espaçados para rótulos.
- Cantos retos em tudo; profundidade vem da cena 3D e da luz, não de sombras na interface.
- O menu é uma partitura de verdade dentro da cena, com um menu HTML equivalente para teclado e leitores de tela.

## Colors

Uma paleta de sala de concerto à noite: três pretos quentes em camadas, dois tons de marfim para texto, um cinza-pedra e o latão como única cor.

### Primary
- **Latão** (`brass`): filetes sob os títulos dos painéis, numerais romanos, rótulos de dados (`DESDE OS 13`, `WHATSAPP`), a borda do botão principal e os traços do "+" das perguntas. Contraste de ≈ 7,2:1 sobre o palco.
- **Latão claro** (`brass-light`): anel de foco (2 px) e cursor dos campos. É o latão "aceso" e aparece só em interação.

### Neutral
- **Preto de palco** (`stage-black`): fundo da página, da cena e do véu que cobre os cortes de câmera no modo de movimento reduzido.
- **Preto de painel** (`panel-black`): painéis das seções e o item do menu acessível quando recebe foco.
- **Preto elevado** (`raised-black`): fundo dos campos do formulário e das molduras de foto enquanto a imagem carrega.
- **Marfim** (`ivory`): títulos, valores (telefone, Instagram), texto dos botões e a frase de destaque de cada seção.
- **Marfim de leitura** (`warm-text`): corpo de texto, um passo abaixo do marfim para não ofuscar no escuro.
- **Pedra** (`stone`): subtítulos, rótulos dos campos, botão discreto e o "Pianista" em itálico da marca. Contraste de ≈ 7:1 sobre o painel e ≈ 7,3:1 sobre o palco (AAA para texto).
- **Filete** e **filete forte** (`hairline`, `hairline-strong`): divisórias de listas e bordas de campos e do botão do cabeçalho.

### Tertiary
- **Rosa de erro** (`error-rose`): só para erros do formulário: borda do campo inválido e mensagem.

### A partitura (só dentro da cena 3D)
- **Papel** (`score-paper`), **tinta** (`score-ink`) e **sépia** (`score-sepia`): as duas páginas desenhadas em canvas na estante. O sépia marca os numerais romanos. O realce do movimento sob o ponteiro escurece a tinta para `#7a4f1c`.

### Named Rules
**A Regra do Latão Raro.** O latão só aparece em linhas de 1 px, numerais, rótulos, foco e no tom de 14% do botão principal em hover. Nunca em áreas preenchidas.

**A Regra do Único Papel.** O único papel claro é a partitura dentro da cena. Nenhum painel, cartão ou botão da interface é claro.

## Typography

**Display Font:** Bodoni Moda Variable (com `serif` de reserva)
**Body Font:** Jost Variable (com `sans-serif` de reserva)

**Character:** A Bodoni de alto contraste dá o tom de programa de concerto e de edição antiga de Chopin. A Jost, geométrica e calma, faz o trabalho de leitura e de rótulo sem competir com ela.

### Hierarchy
- **Display** (400, `clamp(3rem, 2.2rem + 4vw, 5.5rem)`, 0.95, tamanho óptico 96): só o nome "Diogo Pianista" na abertura e na página estática.
- **Headline** (400, `clamp(2.5rem, 2rem + 1.8vw, 3.625rem)`, 1, tamanho óptico 72): título de cada painel, precedido do numeral romano em itálico latão a 0,62 em.
- **Title** (400, 1.625rem, 1.15, tamanho óptico 36): subtítulos dentro do painel ("Aulas de instrumento…", "Perguntas sobre as aulas", "Mensagem pelo WhatsApp").
- **Lede** (400 itálico, 1.375rem, 1.4): a frase de abertura de cada seção, em marfim.
- **Body** (Jost 400, 1.0625rem, 1.65): textos corridos, em colunas de 52ch (cerca de 75 caracteres por linha, porque a Jost é estreita).
- **Label** (Jost 500, 0.75rem, espaçamento 0.18em, maiúsculas): subtítulos de seção, rótulos de dados e campos, botões e a dica sob a partitura.
- **Passos de apoio:**
  - **Loader:** o nome na tela de carregamento.
  - **Quote:** a frase de Chopin, em itálico.
  - **Value:** telefone, Instagram e região no Contato. Em telas compactas vira **Value compact**.
  - **Wordmark:** a marca no cabeçalho. Em telas compactas vira **Wordmark compact**.
  - **Headline compact:** o título do painel no celular.
  - **Input:** texto dos campos. É 1rem em toda tela, para o iPhone não ampliar a página.
  - **Small:** notas e status do formulário.
  - **Error:** mensagens de erro.
  - **Fine:** rodapé de créditos.

### Named Rules
**A Regra do Tamanho Óptico.** Cada uso da Bodoni declara o seu tamanho óptico: 96 na abertura, 72 nos títulos, 36 nos subtítulos e 28 na marca. A mesma letra nunca é só ampliada.

**A Regra Sem Sobretítulo.** Não há linha em versaletes acima de um título. O subtítulo vem embaixo, como num programa impresso.

## Layout

A tela inteira é o palco WebGL. Por cima dele há três camadas fixas:

- **Cabeçalho:** marca à esquerda e WhatsApp à direita. Fica a 24 px do topo e 32 px das laterais, e 16 px no celular.
- **Painel da seção.**
- **Dica sob a partitura.**

Na tela deitada, o painel ocupa a direita, com `min(32rem, 40vw)` de largura e altura total. O topo tem 96 px de respiro e as laterais têm `clamp(24px, 3.2vw, 56px)`. A câmera desloca o enquadramento para a esquerda, sem girar, e o assunto fica na parte livre.

Nas telas em pé, o painel vira uma folha que sobe de baixo, com `min(60dvh, 620px)` de altura. Isso vale para celulares (até 760 px) e para telas com proporção até 17/20 e até 1100 px de largura. A câmera desloca o enquadramento para cima. O limite 17/20 é o mesmo que escolhe as poses em pé no código.

O espaçamento segue a escala de 4 a 96 px. O ritmo dentro do painel é de 32 px entre blocos e de 24 px no celular. As listas de dados usam uma coluna de rótulo de 7,5 rem (6 a 7 rem no celular). Numa coluna mais estreita que 20 rem, o rótulo passa para cima do valor.

A página estática é uma coluna única de 46 rem, com 96 px entre as seções.

## Elevation & Depth

A interface é plana. A profundidade vem da cena 3D: luz de recorte, foco de palco, reflexo do laqueado e névoa. A única sombra é a que separa o painel da cena:

- `-18px 0 60px rgb(0 0 0 / 0.55)` na lateral;
- `0 -18px 50px rgb(0 0 0 / 0.55)` na folha de baixo.

Nas telas em pé, um véu em degradê atrás do cabeçalho mantém a marca legível sobre a cena.

### Named Rules
**A Regra da Luz, Não da Sombra.** Nada na interface flutua com sombra. Se algo precisa se destacar, ganha luz na cena (o realce da partitura, o foco que abre no Contato) ou um filete de latão.

## Shapes

Cantos retos em tudo (0 px): botões, campos, painéis, fotos e o item de menu com foco. As formas recorrentes são o filete de 1 px de latão (56 px sob os títulos), a borda de 1 px dos botões e o "+" das perguntas, que gira 90° ao abrir. As fotos são recortadas em proporções fixas: 4:3, 5:4 e 3:4 em dupla.

## Components

### Botões
- **Forma:** retos, 48 px de altura (44 px no botão do cabeçalho), rótulo em versaletes.
- **Principal:** fundo transparente, borda de 1 px em latão, texto marfim. No hover, um tom de 14% de latão e a borda em latão claro. Ao pressionar, encolhe para 97% em 160 ms.
- **Discreto:** sem borda, texto pedra, que vira marfim no hover. Usado em "Voltar à partitura".
- **Pular:** borda de filete forte e texto pedra, no canto inferior direito durante a revelação.

### Cabeçalho
A marca "Diogo *Pianista*" usa Bodoni 500, com "Pianista" em itálico pedra. O WhatsApp é um botão de borda com ícone. No celular sobra só o ícone, num quadrado de 44 px. O cabeçalho só aparece depois da revelação.

### Painel de seção
Abre depois que a câmera assenta: opacidade em 380 ms e deslocamento de 28 px em 520 ms, com saída suave. O título recebe o foco ao abrir. A ordem interna é:

1. numeral e título, com o subtítulo embaixo e o filete de latão;
2. frase de destaque em itálico;
3. texto;
4. lista de dados ou serviços;
5. fotos;
6. perguntas frequentes;
7. ações.

### Listas de dados e de contato
Pares de rótulo em latão e valor em marfim, separados por filetes. Os valores de contato usam Bodoni a 1.5rem (1.25rem no celular) e são links inteiros.

### Perguntas frequentes
Elementos `details` nativos, separados por filetes, com o "+" desenhado por dois traços de latão.

### Campos
Fundo preto elevado, borda de filete forte, cantos retos e 48 px de altura. O texto tem 16 px no celular, para o iPhone não ampliar a página. O foco é um anel de 2 px em latão claro. O erro deixa a borda em rosa e põe a mensagem logo abaixo, e o envio leva o foco ao primeiro campo inválido.

### A partitura (componente assinatura)
Duas páginas A4 desenhadas em canvas e postas na estante do piano 3D, com uma curvatura leve:

- **Página da esquerda:** a folha de rosto, com o nome, a cidade, os serviços, a frase de Chopin e os contatos.
- **Página da direita:** o "Programa", com os quatro movimentos. Cada um tem numeral romano em sépia, título em Bodoni, rótulo em Jost e o início real da peça de Chopin.

O movimento sob o ponteiro, ou com foco de teclado, acende no papel por shader e aparece nomeado na dica sob a partitura. Na chegada, as opções são escritas da esquerda para a direita. Nas telas em pé, a página do menu é redesenhada com letras maiores. Um menu HTML equivalente fica escondido e aparece como uma etiqueta de borda latão quando recebe foco de teclado.

## Do's and Don'ts

### Do:
- **Do** usar o latão só em filetes de 1 px, numerais, rótulos, foco e no tom de 14% do botão principal em hover.
- **Do** declarar o tamanho óptico da Bodoni em cada uso: 96, 72, 36 ou 28.
- **Do** escrever rótulos em Jost 500, maiúsculas, 0.75rem e espaçamento 0.18em.
- **Do** manter cantos retos (0 px) em botões, campos, painéis e fotos.
- **Do** abrir os painéis só depois que a câmera assenta. A câmera anda de 1,6 a 2,4 s; a interface responde de 150 a 520 ms.
- **Do** pôr o texto no lado livre da cena: à direita na tela deitada, na folha de baixo na tela em pé.

### Don't:
- **Don't** usar vidro fosco, cartões com sombra, quadradinhos de ícone ou cantos arredondados.
- **Don't** criar uma segunda cor de acento. O rosa de erro serve só para erros do formulário.
- **Don't** usar papel claro na interface. O único papel claro é a partitura dentro da cena.
- **Don't** pôr sobretítulo em versaletes acima de um título.
- **Don't** usar som de qualquer tipo.
