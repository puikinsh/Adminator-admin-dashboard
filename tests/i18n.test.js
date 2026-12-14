import { afterEach, describe, expect, it, vi } from 'vitest';
import { appearance } from '../src/assets/scripts/2026/appearance.mjs';
import { translateTemplate } from '../src/assets/scripts/2026/localize.js';
import { saveLanguage } from '../src/assets/scripts/2026/language-picker.js';
import es from '../src/assets/scripts/2026/locales/es.js';
import ar from '../src/assets/scripts/2026/locales/ar.js';
import { NAV } from '../src/assets/scripts/2026/Shell.js';

const root = document.documentElement;
const placeholders = text => (text.match(/\{\w+\}/g) || []).sort();

afterEach(() => {
  sessionStorage.clear();
  history.replaceState(null, '', '/');
  root.removeAttribute('lang');
  root.removeAttribute('dir');
  delete root.dataset.languageReady;
  vi.resetModules();
});

describe('language preferences', () => {
  it.each([['en', 'en', 'ltr'], ['es', 'es', 'ltr'], ['ar', 'ar', 'rtl'], ['unsupported', 'en', 'ltr']])(
    'applies %s at first paint without changing theme settings', (saved, lang, dir) => {
      localStorage.setItem('adminator-language', saved);
      localStorage.setItem('dash26-theme', 'dark');
      appearance().apply();
      expect([root.lang, root.dir, root.dataset.theme]).toEqual([lang, dir, 'dark']);
    });

  it('previews a locale in one tab and clears the override on explicit save', () => {
    localStorage.setItem('adminator-language', 'es');
    history.replaceState(null, '', '/sales.html?lang=ar&order=1#orders');
    appearance().apply();
    expect(root.dir).toBe('rtl');
    expect(localStorage.getItem('adminator-language')).toBe('es');
    expect(sessionStorage.getItem('adminator-preview-language')).toBe('ar');
    const next = saveLanguage('en', location.href);
    expect(next.pathname + next.search + next.hash).toBe('/sales.html?order=1#orders');
    expect(sessionStorage.getItem('adminator-preview-language')).toBeNull();
    expect(localStorage.getItem('adminator-language')).toBe('en');
    expect(() => saveLanguage('other', location.href)).toThrow();
  });

  it('retains the page and uses its URL when storage is denied', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Denied'); });
    const next = saveLanguage('ar', location.href);
    expect(next.searchParams.get('lang')).toBe('ar');
    history.replaceState(null, '', next);
    appearance().apply();
    expect(root.lang).toBe('ar');
  });
});

describe('translation catalogs', () => {
  it('has matching message keys and placeholders in both languages', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(es).sort());
    for (const [key, value] of Object.entries(ar)) {
      expect(value.trim(), key).toBeTruthy();
      expect(es[key].trim(), key).toBeTruthy();
      expect(placeholders(value), key).toEqual(placeholders(key));
      expect(placeholders(es[key]), key).toEqual(placeholders(key));
    }
  });

  it('covers navigation and reserves both custom page titles and unknown keys for fallback', () => {
    for (const section of NAV) {
      expect(ar[section.label]).toBeTruthy();
      if (section.label === 'Pages') continue;
      for (const item of section.items.flatMap(item => [item, ...(item.children || [])])) {
        expect(ar[item.text], item.text).toBeTruthy();
      }
    }
  });

  it('preserves form values and literal text in protected elements, even in templates', () => {
    document.body.innerHTML = `<button title="Open"><i></i> Open </button><select><option>Open</option></select>
      <code>Open</code><span translate="no">Open</span><textarea placeholder="Open">Open</textarea>
      <template><strong>Open</strong></template>`;
    translateTemplate(document.body, text => text === 'Open' ? '<Nuevo>' : text);
    const el = tag => document.querySelector(tag);
    expect(el('button').title).toBe('<Nuevo>');
    expect(el('button').textContent).toBe(' <Nuevo> ');
    expect(el('select').value).toBe('Open');
    expect(el('option').textContent).toBe('<Nuevo>');
    expect(el('code').textContent).toBe('Open');
    expect(el('span').textContent).toBe('Open');
    expect(el('textarea').placeholder).toBe('<Nuevo>');
    expect(el('textarea').value).toBe('Open');
    expect(el('template').content.textContent).toBe('<Nuevo>');
    expect(el('nuevo')).toBeNull();
  });

  it('translates top-level text in fragments and honors a protected root', () => {
    const fragment = document.createElement('template');
    fragment.innerHTML = 'Open <code>Open</code>';
    const translate = text => text === 'Open' ? 'Abrir' : text;
    translateTemplate(fragment.content, translate);
    translateTemplate(fragment.content.querySelector('code'), translate);
    expect(fragment.content.textContent).toBe('Abrir Open');
  });

  it('uses the English message as fallback and leaves interpolated content intact', async () => {
    root.lang = 'es';
    const { t, initLanguage } = await import('../src/assets/scripts/2026/i18n.js');
    await initLanguage();
    expect(t('Dashboard')).toBe('Panel');
    expect(t('New section')).toBe('New section');
    expect(t('constructor')).toBe('constructor');
    expect(t('Edit {title}', { title: '<tag> $& {name}' })).toBe('Editar <tag> $& {name}');
  });
});
