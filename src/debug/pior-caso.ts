// Só em desenvolvimento (main.ts carrega com import.meta.env.DEV e ?dados=...): troca os textos e o
// formulário pelo pior caso realista, para ver o que quebra. Não entra no build de produção.
//   ?dados=demo   o site como está
//   ?dados=pior   textos mais longos que o cliente pode mandar, contatos sem quebra, formulário cheio
// Os valores imitam dados reais (nomes brasileiros longos, @ e e-mail compridos, pergunta de FAQ mais
// longa); domínios de e-mail em example.com, para não apontar para caixa de ninguém.

type Mode = 'demo' | 'pior';

const WORST = {
  nav: { aulas: 'Estudos, aulas de piano, teclado e teoria musical para todas as idades' },
  facts: 'Pianista e tecladista convidado da Orquestra Harmonia Celeste de Criciúma (SC), em concertos e turnês regionais',
  serviceTitle: 'Aulas Instrumentais (Foco em Piano, Teclado Digital e Iniciação Musical Infantil)',
  faqQuestion: 'Preciso ter um piano acústico em casa ou um teclado digital de 61 teclas já serve para começar as aulas?',
  instagram: '@diogopianista.criciuma.oficial',
  email: 'contato.diogopianista.criciuma@northwind-eventos-e-producoes.example.com',
  form: {
    nome: 'Maria Eduarda Albuquerque de Oliveira Cavalcanti Nogueira',
    email: 'bartholomew.fitzgerald@northwind-industries-holdings.example.com',
    assunto: 'Casamento',
    mensagem: [
      'Oi, Diogo! Tudo bem? 💍',
      'Vamos casar no dia 14/11 às 16h30 na Capela Nossa Senhora de Fátima, em Nova Veneza, e a recepção é no salão da Sociedade Recreativa Mampituba, em Criciúma (uns 25 min de carro).',
      'Queríamos piano na entrada dos padrinhos, da noiva (pensamos em "A Thousand Years" ou Canon em Ré) e na saída, e talvez 1h de música ambiente no coquetel & jantar. Dá para fazer as duas partes?',
      'Orçamento: estamos entre R$ 1.500 e R$ 2.000, mas é negociável #ansiosos. Precisa de 50% de sinal? Tem algum vídeo seu tocando em cerimônia para mostrar para a família?',
      'Detalhes: a cerimônia deve durar uns 40 minutos, com entrada dos pais, padrinhos (8 casais), daminhas e pajem, noiva, assinaturas e saída. No coquetel, pensamos em bossa nova e MPB (Tom Jobim, Djavan, Marisa Monte) e, no jantar, clássicos (Chopin, Debussy, Einaudi). O salão tem piano? Se não tiver, você leva o seu teclado? Precisamos de som/microfone para o celebrante também.',
      'Obrigada desde já!! Maria & João',
    ].join('\n\n'),
  },
};

function setText(selector: string, text: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (el) el.textContent = text;
}

function applyWorst(): void {
  // textos que o cliente pode trocar (a mesma fronteira dos dados: o conteúdo do HTML)
  const aulas = document.querySelector<HTMLElement>('.score-nav a[data-nav="aulas"]');
  if (aulas) aulas.lastChild!.textContent = ` ${WORST.nav.aulas}`;
  setText('#sobre .facts > div:nth-child(2) dd', WORST.facts);
  setText('#aulas .service h3', WORST.serviceTitle);
  setText('#aulas .faq details:nth-child(2) summary', WORST.faqQuestion);
  setText('.channels li:nth-child(2) .channels__value', WORST.instagram);
  const channels = document.querySelector('.channels');
  if (channels && !channels.querySelector('[data-pior]')) {
    const li = document.createElement('li');
    li.dataset.pior = '';
    li.innerHTML = '<a href="mailto:x@example.com"><span class="channels__label">E-mail</span><span class="channels__value"></span></a>';
    li.querySelector('.channels__value')!.textContent = WORST.email;
    channels.insertBefore(li, channels.lastElementChild);
  }
  // formulário: entra pela mesma porta que a pessoa usa (os campos), com eventos de input
  const form = document.getElementById('form-contato') as HTMLFormElement | null;
  if (!form) return;
  for (const [name, value] of Object.entries(WORST.form)) {
    const el = form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
    if (!el) continue;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function toggle(current: Mode): void {
  const bar = document.createElement('div');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Dados de teste (só em desenvolvimento)');
  Object.assign(bar.style, {
    position: 'fixed', left: '50%', bottom: '12px', transform: 'translateX(-50%)', zIndex: '9999',
    display: 'flex', gap: '2px', padding: '3px', borderRadius: '999px', background: '#d4d4d4',
    font: '500 12px/1 system-ui, sans-serif', boxShadow: '0 1px 4px rgb(0 0 0 / 0.3)',
  });
  for (const [mode, label] of [['demo', 'Demo'], ['pior', 'Pior caso']] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(mode === current));
    Object.assign(b.style, {
      border: '0', borderRadius: '999px', padding: '7px 12px', cursor: 'pointer', color: '#111',
      background: mode === current ? '#fff' : 'transparent', font: 'inherit',
    });
    b.addEventListener('click', () => {
      const url = new URL(location.href);
      url.searchParams.set('dados', mode);
      location.assign(url);
    });
    bar.append(b);
  }
  document.body.append(bar);
}

export function startWorstCase(param: string | null): void {
  const mode: Mode = param === 'pior' ? 'pior' : 'demo';
  if (mode === 'pior') applyWorst();
  toggle(mode);
}
