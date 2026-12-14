import '../../styles/2026/_locale-picker.scss';
import { localize, t } from './i18n.js';
import { getLocale } from './locale-format.mjs';

const languages = { en: 'English', es: 'Español', ar: 'العربية' };

export function saveLanguage(language, url) {
  if (!Object.hasOwn(languages, language)) throw new Error('Unsupported language');
  const next = new URL(url);
  next.searchParams.delete('lang');
  try {
    localStorage.setItem('adminator-language', language);
    sessionStorage.removeItem('adminator-preview-language');
  } catch {
    // When storage is blocked keep the chosen language on at least this URL.
    next.searchParams.set('lang', language);
  }
  return next;
}

export function openLanguage() {
  if (document.querySelector('.locale-picker')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'locale-picker';
  dialog.setAttribute('aria-labelledby', 'locale-heading');
  dialog.innerHTML = `
    <form>
      <h2 id="locale-heading">Language</h2>
      <p>Choose the language for this browser.</p>
      <div class="locale-options" role="radiogroup" aria-labelledby="locale-heading" translate="no"></div>
      <div class="locale-example" aria-live="polite">
        <div><strong>Format preview</strong><small></small></div>
        <div><span>Date</span><bdi></bdi></div>
        <div><span>Number</span><bdi></bdi></div>
        <div><span>Currency</span><bdi></bdi></div>
      </div>
      <p>Applying a language reloads this page. Save any edits first.</p>
      <div class="locale-actions">
        <button class="btn btn--ghost" type="button">Cancel</button>
        <button class="btn btn--primary" type="submit">Apply language</button>
      </div>
    </form>`;
  localize(dialog);
  const form = dialog.querySelector('form');
  const group = form.querySelector('.locale-options');
  const current = document.documentElement.lang;
  for (const [lang, label] of Object.entries(languages)) {
    const row = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'language';
    radio.value = lang;
    radio.checked = current === lang;
    const name = document.createElement('bdi');
    name.textContent = label;
    name.lang = lang;
    row.append(radio, name);
    group.append(row);
  }
  function preview() {
    const lang = form.elements.language.value;
    const locale = getLocale(lang);
    const rtl = lang === 'ar';
    dialog.querySelector('small').textContent = t(rtl ? 'Right to left' : 'Left to right');
    const samples = [
      new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date()),
      new Intl.NumberFormat(locale).format(12345.67),
      new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(1234.5),
    ];
    dialog.querySelectorAll('.locale-example bdi').forEach((el, i) => {
      el.lang = lang;
      el.dir = rtl ? 'rtl' : 'ltr';
      el.textContent = samples[i];
    });
  }
  group.addEventListener('change', preview);
  form.querySelector('[type="button"]').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = saveLanguage(form.elements.language.value, location.href);
    dialog.close();
    if (next.href === location.href) location.reload();
    else location.replace(next.href);
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  preview();
  dialog.showModal();
  form.querySelector(':checked').focus();
}
