import { t } from './i18n.js';
import { formatNumber } from './locale-format.mjs';
import '../../styles/2026/_auth-forms.scss';
import { registerAccount, verifyAccount } from './auth-store.js';
import { startSession } from './auth-session.js';

const prefillKey = 'adminator-new-account-email';

function validationError(field, signup) {
  const value = field.id === 'password' ? field.value : field.value.trim();
  switch (field.id) {
  case 'name':
    return value && value.length <= 80 ? '' : 'Enter a name of up to 80 characters.';
  case 'email':
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !field.validity.typeMismatch
      ? '' : 'Enter a valid email address.';
  case 'workspace':
    return value.length <= 48 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
      ? '' : 'Use 1 to 48 lowercase letters or numbers, with single hyphens between words.';
  case 'password':
    if (!value) return 'Enter your demo password.';
    return signup && (value.length < 12 || value.length > 128) ? 'Use 12 to 128 characters.' : '';
  default:
    return '';
  }
}

function showError(field, message) {
  const error = document.getElementById(`${field.id}-error`);
  error.textContent = t(message);
  error.hidden = !message;
  field.classList.toggle('is-invalid', Boolean(message));
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

function consumePrefill() {
  try {
    const email = sessionStorage.getItem(prefillKey);
    sessionStorage.removeItem(prefillKey);
    return email || '';
  } catch {
    return '';
  }
}

export function initAuthForms() {
  const root = document.querySelector('[data-auth-page]');
  if (!root || root.dataset.ready === 'true') return;
  const signup = root.dataset.authPage === 'signup';
  const form = root.querySelector('.auth-form');
  const fieldset = form.querySelector('fieldset');
  const fields = Array.from(fieldset.querySelectorAll('input[required]'));
  const password = form.querySelector('#password');
  const email = form.querySelector('#email');
  const reveal = form.querySelector('[data-auth-reveal]');
  const action = form.querySelector('[data-auth-action]');
  const defaultAction = action.textContent;
  const status = form.querySelector('[data-auth-status]');
  const notice = root.querySelector('[data-auth-notice]');
  const length = form.querySelector('[data-auth-length]');
  let busy = false;

  function setBusy(value) {
    busy = value;
    fieldset.disabled = value;
    form.setAttribute('aria-busy', String(value));
    action.textContent = value ? (signup ? t('Creating account…') : t('Signing in…')) : defaultAction;
  }

  function showPassword(visible) {
    password.type = visible ? 'text' : 'password';
    reveal.textContent = visible ? t('Hide') : t('Show');
    reveal.setAttribute('aria-label', visible ? t('Hide password') : t('Show password'));
  }

  function updateLength() {
    if (!length) return;
    const count = password.value.length;
    length.value = Math.min(count, 12);
    document.getElementById('password-help').textContent = count === 0 ? t('Use 12 to 128 characters.')
      : count < 12 ? t('{count} of 12 characters required', { count: formatNumber(count) }) : t('Minimum length met.');
  }

  function edit(event) {
    const field = event.target;
    if (!fields.includes(field)) return;
    status.textContent = '';
    if (field.hasAttribute('aria-invalid')) showError(field, validationError(field, signup));
    if (field === password) updateLength();
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    for (const field of fields) showError(field, validationError(field, signup));
    const firstInvalid = form.querySelector('[aria-invalid="true"]');
    if (firstInvalid) {
      status.textContent = t('Check the highlighted fields.');
      firstInvalid.focus();
      return;
    }

    status.textContent = '';
    setBusy(true);
    try {
      if (signup) {
        const account = await registerAccount({
          name: form.querySelector('#name').value,
          email: email.value,
          workspace: form.querySelector('#workspace').value,
          password: password.value,
        });
        try { sessionStorage.setItem(prefillKey, account.email); } catch { /* The account can still sign in manually. */ }
        password.value = '';
        location.assign('signin.html?created=1');
      } else {
        const account = await verifyAccount({ email: email.value, password: password.value });
        startSession(account, form.querySelector('#remember').checked);
        password.value = '';
        location.assign('index.html');
      }
    } catch (error) {
      setBusy(false);
      const invalid = fields.find(field => field.id === error?.field);
      if (invalid) {
        showError(invalid, error.message);
        status.textContent = t('Check the highlighted field.');
        invalid.focus();
      } else {
        status.textContent = t(error?.message || 'Something went wrong. Please try again.');
        form.querySelector('[type="submit"]').focus();
      }
    }
  }

  reveal.addEventListener('click', () => showPassword(password.type === 'password'));
  form.addEventListener('input', edit);
  form.addEventListener('focusout', event => {
    const field = event.target;
    if (fields.includes(field) && field.value) showError(field, validationError(field, signup));
  });
  form.addEventListener('submit', submit);

  const url = new URL(location.href);
  if (!signup && url.searchParams.get('created') === '1') {
    url.searchParams.delete('created');
    history.replaceState(history.state, '', url);
    email.value = consumePrefill();
    notice.textContent = t('Account created. Sign in to open the dashboard.');
    notice.hidden = false;
  }
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    setBusy(false);
    password.value = '';
    showPassword(false);
    updateLength();
  });
  fieldset.disabled = false;
  root.dataset.ready = 'true';
}
