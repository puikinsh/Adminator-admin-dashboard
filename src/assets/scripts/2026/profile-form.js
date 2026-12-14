import { t } from './i18n.js';
import { formatNumber } from './locale-format.mjs';
import '../../styles/2026/_profile-form.scss';

const storageKey = 'adminator-profile-form-v1';

function profileValues(fields) {
  return Object.fromEntries(fields.map(field => [
    field.name, field.type === 'checkbox' ? field.checked : field.value,
  ]));
}

function restoreValues(record, defaults, fields) {
  const values = { ...defaults };
  for (const field of fields) {
    const value = record?.[field.name];
    if (typeof value !== typeof defaults[field.name]) continue;
    if (field.options && ![...field.options].some(option => option.value === value)) continue;
    values[field.name] = value;
  }
  return values;
}

function validationMessage(field) {
  const value = field.value.trim();
  if (field.required && !value) return `Enter your ${field.name} name.`;
  if (field.maxLength >= 0 && field.value.length > field.maxLength) return t('Use {count} characters or fewer.', { count: formatNumber(field.maxLength) });
  if (field.type === 'email' && field.validity.typeMismatch) return 'Enter a valid email address.';
  if (field.type === 'url' && value) {
    try {
      const url = new URL(value);
      if (/^https?:\/\//i.test(value) && url.hostname) return '';
    } catch { /* Show the same field error for invalid and unsupported URLs. */ }
    return 'Enter a website starting with https:// or http://.';
  }
  return '';
}

export function initProfileForm() {
  const form = document.querySelector('[data-profile-form]');
  if (!form || form.dataset.ready) return;
  const fields = [...form.querySelectorAll('input[name], select[name], textarea[name]')];
  const defaults = profileValues(fields);
  const status = form.querySelector('[data-profile-status]');
  const count = form.querySelector('[data-bio-count]');
  const save = form.querySelector('[type="submit"]');
  const discard = form.querySelector('[data-profile-discard]');
  const reload = form.querySelector('[data-profile-reload]');
  let saved = defaults;
  let previous = null;
  let hasSaved = false;

  function setStatus(message) {
    const label = t(message);
    if (status.textContent !== label) status.textContent = label;
  }

  function refreshControls() {
    const dirty = JSON.stringify(profileValues(fields)) !== JSON.stringify(saved);
    count.textContent = t('{count} of 280 characters', { count: formatNumber(form.elements.bio.value.length) });
    discard.disabled = !dirty || !reload.hidden;
    save.disabled = !dirty || !reload.hidden;
    return dirty;
  }

  function showError(field, message) {
    if (!field.id) return;
    const error = form.querySelector(`#${field.id}-error`);
    if (!error) return;
    field.classList.toggle('is-invalid', Boolean(message));
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    error.textContent = t(message);
    error.hidden = !message;
  }

  function display(values) {
    for (const field of fields) {
      if (field.type === 'checkbox') field.checked = values[field.name];
      else field.value = values[field.name];
      showError(field, '');
    }
    refreshControls();
  }

  function load() {
    let record;
    let message = '';
    reload.hidden = true;
    try {
      previous = window.localStorage.getItem(storageKey);
      record = JSON.parse(previous);
    } catch {
      message = 'Could not load a saved profile in this browser.';
    }
    hasSaved = Boolean(record?.saved);
    saved = restoreValues(record?.saved, defaults, fields);
    display(record?.draft ? restoreValues(record.draft, saved, fields) : saved);
    const savedState = hasSaved ? 'Profile saved.' : 'Sample profile.';
    setStatus(message || (record?.draft ? 'Draft restored.' : savedState));
  }

  function persist(profile, draft) {
    try {
      if (previous !== window.localStorage.getItem(storageKey)) {
        reload.hidden = false;
        refreshControls();
        setStatus('Another tab changed this profile. Load the latest version to continue.');
        return false;
      }
      const next = JSON.stringify({ saved: profile, draft });
      if (next !== previous) window.localStorage.setItem(storageKey, next);
      previous = next;
      return true;
    } catch {
      setStatus('Changes could not be saved in this browser. Your edits are still in the form.');
      return false;
    }
  }

  function edit(event) {
    const field = event.target;
    if (!fields.includes(field)) return;
    if (field.hasAttribute('aria-invalid')) showError(field, validationMessage(field));
    const dirty = refreshControls();
    if (!persist(hasSaved ? saved : null, dirty ? profileValues(fields) : null)) return;
    setStatus(dirty ? 'Draft saved.' : (hasSaved ? 'Profile saved.' : 'Sample profile.'));
  }

  function saveProfile(event) {
    event.preventDefault();
    let firstError;
    for (const field of fields) {
      const message = validationMessage(field);
      showError(field, message);
      if (message && !firstError) firstError = field;
    }
    if (firstError) {
      setStatus('Check the highlighted fields.');
      firstError.focus();
      return;
    }
    const values = profileValues(fields);
    for (const field of fields) {
      if (typeof values[field.name] === 'string') values[field.name] = values[field.name].trim();
    }
    if (!persist(values, null)) return;
    const returnFocus = document.activeElement === save;
    saved = values;
    hasSaved = true;
    display(saved);
    setStatus('Profile saved.');
    if (returnFocus) status.focus();
  }

  function discardDraft() {
    if (!persist(hasSaved ? saved : null, null)) return;
    display(saved);
    setStatus('Draft discarded.');
    fields[0].focus();
  }

  const controller = new AbortController();
  const options = { signal: controller.signal };
  form.addEventListener('input', edit, options);
  form.addEventListener('change', edit, options);
  form.addEventListener('submit', saveProfile, options);
  discard.addEventListener('click', discardDraft, options);
  reload.addEventListener('click', () => { load(); fields[0].focus(); }, options);
  // A page restored from the back/forward cache may have missed storage events.
  window.addEventListener('pageshow', event => { if (event.persisted && discard.disabled && reload.hidden) load(); }, options);
  window.addEventListener('storage', event => {
    if ((event.key === storageKey || event.key === null) && discard.disabled && reload.hidden) load();
  }, options);

  load();
  form.dataset.ready = 'true';
  return () => {
    controller.abort();
    delete form.dataset.ready;
  };
}
