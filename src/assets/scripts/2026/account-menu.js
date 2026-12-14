import { t } from './i18n.js';
import { endSession, getSession, SESSION_KEY } from './auth-session.js';

export function initAccountMenu() {
  const menu = document.getElementById('account-links');
  if (!menu) return;
  const trigger = document.querySelector('[aria-controls="account-links"]');
  const workspace = document.querySelector('.sidebar-footer .workspace');
  const email = menu.querySelector('[data-account-email]');
  const workspaceName = menu.querySelector('[data-account-workspace]');
  const signOut = menu.querySelector('[data-auth-signout]');
  const error = menu.querySelector('[data-signout-error]');
  const greeting = document.querySelector('[data-account-greeting]');

  function refresh() {
    const account = getSession();
    menu.querySelector('[data-account-name]').textContent = account?.name || t('Guest preview');
    email.textContent = account?.email || '';
    email.hidden = !account;
    workspaceName.textContent = account?.workspace || '';
    workspaceName.hidden = !account;
    menu.querySelector('[data-auth-signin]').hidden = Boolean(account);
    signOut.hidden = !account;
    menu.querySelector('[data-account-profile-label]').textContent = t(account ? 'Sample owner profile' : 'Profile');
    const names = account?.name.trim().split(/\s+/u);
    trigger.textContent = names ? names.slice(0, 2).map(part => [...part][0]).join('').toUpperCase() : 'G';
    if (greeting) greeting.textContent = names ? names[0] : 'John';
    if (workspace) {
      workspace.querySelector('.workspace-name').textContent = account?.workspace || 'John Doe';
      workspace.querySelector('.workspace-role').textContent = t(account ? 'Demo workspace' : 'Owner');
      workspace.querySelector('.workspace-avatar').textContent = account ? account.workspace[0].toUpperCase() : 'JD';
      workspace.href = account ? 'workspace.html#members' : 'workspace.html#profile';
      workspace.setAttribute('aria-label', t(account ? 'View sample workspace members' : 'View John Doe’s profile'));
    }
    error.hidden = true;
  }

  signOut.addEventListener('click', () => {
    try {
      endSession();
    } catch (failure) {
      error.textContent = failure.message;
      error.hidden = false;
      return;
    }
    window.location.assign('signin.html');
  });
  trigger.addEventListener('click', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', event => {
    if (event.key === SESSION_KEY || event.key === null) refresh();
  });
  refresh();
}
