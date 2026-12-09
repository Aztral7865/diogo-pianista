# Pendências

O site está completo com o conteúdo que o Diogo enviou. Nenhum texto foi inventado e não há marcadores `[[PREENCHER]]` no ar. Ficam pendentes só o que depende dele, de uma conta sua ou de um teste no aparelho.

## Do Diogo

1. **Foto ao piano de cauda, para a seção Sobre.** A materialização usa o recorte da foto do estúdio. Essa foto foi tirada num piano vertical, então só a figura dele entra na cena, sentada no banco do piano 3D. Uma foto num piano de cauda deixaria o encaixe exato:
   - de lado, pela direita dele (lado dos agudos);
   - fundo escuro e mãos no teclado;
   - celular na altura do ombro.

   Com a foto nova:
   - rode `python -I tools/pipeline/cutout.py <foto> assets-src/cache/diogo-estudio-recorte.png` e depois `npm run assets:photos`;
   - ajuste a posição em `?debug=calib`;
   - exporte o JSON para `config/camera-poses.json`.
2. **Revisão dos textos.** Biografia, serviços e perguntas frequentes são os textos que ele mandou, com ajustes mínimos de forma. Vale ele ler tudo uma vez no ar, principalmente a regra de cancelamento das aulas (aviso com 24 h).
3. **Opcional:** o nome da faculdade em "Formado em Música", se ele quiser citar.

## De você (precisam de conta ou de decisão)

1. **Testar num celular de verdade.** Os testes daqui rodaram com a GPU de um desktop (RTX 3060) e com celulares emulados. Abra o link num iPhone e num Android intermediário e confira três coisas:
   - a volta de 360° fica fluida;
   - o pano não pisca;
   - a página do menu fica legível;
   - a tela de carregamento não parece travada no fim (no desktop, a preparação da cena leva cerca de 1,5 s ali, para que a primeira ida a cada seção não engasgue).

   Se o aparelho sofrer, `?q=low` força o nível baixo. O site também baixa o nível sozinho se os quadros passarem de 42 ms.
2. **Domínio próprio (opcional).** Por exemplo, `diogopianista.com.br`, no Registro.br (cerca de R$ 40 por ano). Depois de registrar, aponte o DNS para o GitHub Pages e me avise. Eu troco:
   - o `base` em `vite.config.ts`;
   - o `canonical` e o `og:url` no `index.html`;
   - o `sitemap.xml` e o `robots.txt`.

   O `robots.txt` só funciona na raiz de um domínio. No endereço atual (`aztral7865.github.io/diogo-pianista/`), ele existe mas os buscadores não o leem.
3. **Receber o formulário também por e-mail (opcional).** Hoje o formulário monta a mensagem e abre o WhatsApp do Diogo, sem servidor e sem chave no código. Como ele não usa e-mail, deixei assim. Se mudar de ideia:
   - crie uma conta no Formspree (o plano gratuito tem 50 envios por mês);
   - me passe o endereço do formulário;
   - eu ligo o envio em `src/ui/contact-form.ts`, junto com um campo-isca contra robôs. No caminho atual esse campo não protegia nada, porque a mensagem sai do aparelho de quem escreve, e por isso foi retirado.
4. **Google (opcional, faz diferença para "aulas de piano Criciúma").**
   - Cadastre o site no Google Search Console e envie o `sitemap.xml`.
   - Crie o Perfil da Empresa no Google para o Diogo, com o link do site e o WhatsApp.

   As duas coisas pedem login na conta Google.
5. **Contagem de visitas (opcional).** Não instalei analytics nenhum. Se quiser números, o GoatCounter ou o Plausible não usam cookies, mas pedem conta.

## Ideias que ficaram para depois

Detalhes em `IDEIAS.md`.

- **Modo "luz de leitura":** acenderia a sala nos textos longos. Os painéis já passam no contraste AA.
- **Foco que muda de profundidade (rack focus) nas transições:** pesado demais no celular.
- **Título refletido no laqueado da tampa:** reflexo planar, custo alto.
