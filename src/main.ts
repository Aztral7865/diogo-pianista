import './styles/main.css';
import { setupContactForm } from './ui/contact-form';
import { params, root } from './app/env';

/** Sem WebGL2 (ou se a cena falhar), o site continua inteiro em modo estático. */
function fallBackToStatic(reason: unknown): void {
  root.classList.remove('is-3d');
  root.classList.add('is-static');
  root.dataset.state = 'estatico';
  document.querySelectorAll<HTMLElement>('[inert]').forEach((el) => el.removeAttribute('inert'));
  document.querySelectorAll<HTMLElement>('.panel').forEach((el) => el.classList.remove('is-open'));
  const canvas = document.getElementById('palco');
  canvas?.remove();
  if (import.meta.env.DEV) console.warn('Modo estático:', reason);
}

setupContactForm();

// Última forma de interação, para o CSS mostrar o anel de foco dos títulos só a quem veio pelo teclado
// (o :focus-visible do navegador acende também depois de um clique na tela 3D). Começa como ponteiro:
// um link direto que abre uma seção na carga não deve acender o anel.
const setModality = (m: 'pointer' | 'keyboard'): void => { if (root.dataset.modality !== m) root.dataset.modality = m; };
setModality('pointer');
window.addEventListener('pointerdown', () => setModality('pointer'), { capture: true, passive: true });
window.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey) setModality('keyboard'); }, { capture: true });

// Dados de pior caso para testar a interface (?dados=pior). Só em desenvolvimento: some do build.
if (import.meta.env.DEV && params.has('dados')) {
  void import('./debug/pior-caso').then(({ startWorstCase }) => startWorstCase(params.get('dados')));
}

if (root.classList.contains('is-3d')) {
  import('./app/experience')
    .then(({ startExperience }) => startExperience())
    .catch(fallBackToStatic);
} else {
  document.getElementById('palco')?.remove(); // sem 3D, a tela de desenho não serve para nada
}
