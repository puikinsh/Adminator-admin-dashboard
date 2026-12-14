// English UI strings double as message keys. Application data stays outside the catalog.
let messages = {};
let translate;

export function t(key, values) {
  const message = Object.hasOwn(messages, key) ? messages[key] : key;
  return values ? message.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? values[name] : token) : message;
}

// Call only on new, trusted template fragments before inserting user content.
export function localize(root) {
  translate?.(root, t);
}

export async function initLanguage() {
  const root = document.documentElement;
  if (root.lang === 'es' || root.lang === 'ar') {
    try {
      const [runtime, catalog] = await Promise.all([
        import(/* webpackChunkName: "localize" */ './localize.js'),
        root.lang === 'es'
          ? import(/* webpackChunkName: "locale-es" */ './locales/es.js')
          : import(/* webpackChunkName: "locale-ar" */ './locales/ar.js'),
      ]);
      messages = catalog.default;
      translate = runtime.translateTemplate;
      runtime.translatePage(t);
    } catch {
      // If the optional language pack is offline, keep the English app usable.
      root.lang = 'en';
      root.dir = 'ltr';
      messages = {};
      translate = undefined;
    }
  }

  const host = document.querySelector('.topbar-actions, .auth-main-top, .error-brand');
  if (!host) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn';
  button.dataset.language = '';
  button.title = t('Language');
  button.setAttribute('aria-label', button.title);
  button.setAttribute('aria-haspopup', 'dialog');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
  host.insertBefore(button, host.querySelector('#themeToggle'));
  button.addEventListener('click', async () => {
    try {
      const { openLanguage } = await import(/* webpackChunkName: "language-picker" */ './language-picker.js');
      openLanguage();
    } catch {
      button.title = t('Reload page');
    }
  });
  root.dataset.languageReady = 'true';
}
