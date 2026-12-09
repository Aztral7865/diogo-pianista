// Formulário de contato: valida no navegador e entrega a mensagem pronta no WhatsApp do Diogo.
// Não há backend nem chave no front-end. Um adaptador para Formspree fica em PENDENCIAS.md.

const WHATSAPP = '5548992183310';
/** A contagem da mensagem só aparece quando faltam estes caracteres (o limite está no maxlength do HTML). */
const COUNT_FROM = 150;
const number = new Intl.NumberFormat('pt-BR');

type Field = 'nome' | 'email' | 'assunto' | 'mensagem';

const MESSAGES: Record<Field, (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => string | null> = {
  nome: (el) => (el.value.trim().length < 2 ? 'Escreva seu nome para o Diogo saber com quem fala.' : null),
  email: (el) => {
    const v = el.value.trim();
    if (!v) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'Este e-mail parece incompleto. Confira ou deixe em branco.';
  },
  assunto: (el) => (el.value ? null : 'Escolha um assunto.'),
  mensagem: (el) => (el.value.trim().length < 8 ? 'Conte um pouco mais: data, cidade ou o que você quer aprender.' : null),
};

export function buildWhatsAppUrl(data: Record<Field, string>): string {
  const lines = [
    `Olá, Diogo! Vim pelo site.`,
    ``,
    `*Assunto:* ${data.assunto}`,
    `*Nome:* ${data.nome}`,
    data.email ? `*E-mail:* ${data.email}` : '',
    ``,
    data.mensagem,
  ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lines.join('\n').trim())}`;
}

export function setupContactForm(): void {
  const form = document.getElementById('form-contato') as HTMLFormElement | null;
  if (!form) return;
  const status = form.querySelector<HTMLElement>('.form__status')!;
  const fields = (Object.keys(MESSAGES) as Field[]).map((name) => ({
    name,
    el: form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
    error: form.querySelector<HTMLElement>(`[data-error-for="${name}"]`)!,
  }));

  const check = (f: (typeof fields)[number]): boolean => {
    const msg = MESSAGES[f.name](f.el);
    f.error.textContent = msg ?? '';
    if (msg) f.el.setAttribute('aria-invalid', 'true'); else f.el.removeAttribute('aria-invalid');
    return !msg;
  };

  fields.forEach((f) => {
    f.el.addEventListener('blur', () => { if (f.el.value) check(f); });
    f.el.addEventListener('input', () => { if (f.el.getAttribute('aria-invalid')) check(f); });
  });

  // Perto do limite, a contagem aparece; no limite, avisa que o resto não entrou (o navegador corta
  // em silêncio o que passa do maxlength, inclusive num texto colado).
  const message = form.elements.namedItem('mensagem') as HTMLTextAreaElement;
  const counter = form.querySelector<HTMLElement>('#f-mensagem-conta');
  const updateCount = (): void => {
    if (!counter || message.maxLength < 0) return;
    const left = message.maxLength - message.value.length;
    counter.hidden = left > COUNT_FROM;
    counter.textContent = left <= 0
      ? `Limite de ${number.format(message.maxLength)} caracteres: o que passar disso fica de fora da mensagem.`
      : left === 1 ? 'Resta 1 caractere.' : `Restam ${number.format(left)} caracteres.`;
  };
  message.addEventListener('input', updateCount);
  updateCount();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    status.textContent = '';
    const results = fields.map(check);
    if (results.includes(false)) {
      const first = fields.find((f) => f.el.getAttribute('aria-invalid'));
      first?.el.focus();
      status.textContent = 'Revise os campos marcados.';
      return;
    }
    const data = Object.fromEntries(fields.map((f) => [f.name, f.el.value.trim()])) as Record<Field, string>;
    const url = buildWhatsAppUrl(data);
    // sem 'noopener' na chamada: com ele window.open sempre devolve null e não daria para saber se o navegador bloqueou
    const win = window.open(url, '_blank');
    if (win) win.opener = null;
    status.textContent = '';
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'abrir o WhatsApp';
    status.append(win ? 'Pronto: a conversa abriu no WhatsApp. Se não apareceu, toque para ' : 'O navegador bloqueou a janela. Toque para ', link, '.');
  });
}
