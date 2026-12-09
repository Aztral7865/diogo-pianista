import './styles/main.css';
import { setupContactForm } from './ui/contact-form';
import { root } from './app/env';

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

if (root.classList.contains('is-3d')) {
  import('./app/experience')
    .then(({ startExperience }) => startExperience())
    .catch(fallBackToStatic);
}
