import { COPYRIGHT_NOTICE } from './copyright';

/** Shown on phones and tablets instead of the game. */
export function showMobileNotice(container: HTMLElement): void {
  const notice = document.createElement('div');
  notice.className = 'mobile-notice';
  notice.dataset.role = 'mobile-notice';
  notice.setAttribute('role', 'alert');
  const title = document.createElement('h1');
  title.textContent = 'MERSİN';
  const message = document.createElement('p');
  message.textContent = 'This game is playable only on laptops and desktops.';
  const hint = document.createElement('small');
  hint.textContent = 'Please open this page on a computer with a keyboard and mouse.';
  const copyright = document.createElement('small');
  copyright.textContent = COPYRIGHT_NOTICE;
  notice.append(title, message, hint, copyright);
  container.appendChild(notice);
}
