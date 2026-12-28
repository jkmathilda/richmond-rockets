/** What every admin page shares: the login check, messages, dialogs and the unsaved-changes warning. */
import { adminSignOut, currentAdmin, resetPreview } from '../club/store';
import { byId, el } from './dom';

const FLASH_KEY = 'rr-admin-flash';

/* ---------- Unsaved changes ---------- */

let isDirty: () => boolean = () => false;

export function guardUnsaved(check: () => boolean): void {
  isDirty = check;
}

window.addEventListener('beforeunload', (e) => {
  if (isDirty()) e.preventDefault();
});

/** Goes to another page without the unsaved-changes warning. */
function leave(href: string): void {
  isDirty = () => false;
  location.href = href;
}

/* ---------- Messages ---------- */

let toastTimer: number | undefined;

/** Short message at the bottom of the screen; also read out by screen readers. */
export function say(message: string): void {
  const toast = byId('adm-toast');
  toast.textContent = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.textContent = ''), 8000);
}

/** Shows a message on the next page. */
function flash(message: string): void {
  sessionStorage.setItem(FLASH_KEY, message);
}

/* ---------- Dialogs ---------- */

/** Asks before something that is hard to undo. The safe choice has the focus. */
export function confirmAction(title: string, text: string, yes: string, no = 'Keep as it is'): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = el('dialog', { class: 'adm-dialog', 'aria-labelledby': 'adm-dialog-title', 'aria-describedby': 'adm-dialog-text' },
      el('h2', { id: 'adm-dialog-title' }, title),
      el('p', { id: 'adm-dialog-text' }, text),
      el('div', { class: 'button-row' },
        el('button', { type: 'button', class: 'button adm-quiet', autofocus: true, onclick: () => dialog.close('no') }, no),
        el('button', { type: 'button', class: 'button button--primary', onclick: () => dialog.close('yes') }, yes)));
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/* ---------- Start of a page ---------- */

async function signOut(): Promise<void> {
  if (isDirty() && !(await confirmAction('Sign out without saving?', 'Your unsaved changes will be lost.', 'Sign out', 'Stay here'))) return;
  await adminSignOut();
  leave('/admin/');
}

async function reset(): Promise<void> {
  const yes = await confirmAction(
    'Reset the sample data?',
    'Everything added or changed in this browser is removed and the original samples come back. This also removes test sign-ups made on the public volunteer pages.',
    'Reset sample data',
  );
  if (!yes) return;
  await resetPreview();
  flash('The sample data is back to how it started.');
  leave('/admin/');
}

/** Shows the page (it is hidden until the login check is done). */
export function reveal(admin: string | null): void {
  document.body.classList.toggle('is-signed-in', admin !== null);
  byId('adm-who').textContent = admin ?? '';
  byId('adm-main').hidden = false;
  document.getElementById('adm-loading')?.remove();
  const message = sessionStorage.getItem(FLASH_KEY);
  if (message) {
    sessionStorage.removeItem(FLASH_KEY);
    say(message);
  }
}

/** Every page except the login screen starts with this. */
export async function requireAdmin(): Promise<void> {
  const admin = await currentAdmin();
  if (admin === null) {
    location.replace(`/admin/?next=${encodeURIComponent(location.pathname + location.search)}`);
    await new Promise(() => {}); // stop here while the browser moves on
  }
  reveal(admin);
}

byId('adm-sign-out').addEventListener('click', signOut);
document.getElementById('adm-reset')?.addEventListener('click', reset);

// Coming back with the Back button: show current data, and check the login again.
window.addEventListener('pageshow', (e) => {
  if (e.persisted && !isDirty()) location.reload();
});

/** Replaces the page content when the address has an unknown id. */
export function showNotFound(what: string, listHref: string, listLabel: string): void {
  document.title = `Not found - ${document.title}`;
  byId('adm-main').replaceChildren(
    el('div', { class: 'adm-empty' },
      el('h1', { class: 'adm-title' }, `${what} not found`),
      el('p', {}, 'It may have been created in another browser, or removed when the sample data was reset.'),
      el('p', {}, el('a', { class: 'button', href: listHref }, listLabel))));
}
