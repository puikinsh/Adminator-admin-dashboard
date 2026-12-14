import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/theme.html?raw';
import { preferences, setAppearance, toggleTheme } from '../src/assets/scripts/2026/appearance.mjs';
import { initThemeCustomizer, parseTheme } from '../src/assets/scripts/2026/theme-customizer.js';

const root = document.documentElement;
const brand = { accent: '#7C3AED', font: 'serif', sidebar: 'ink', density: 'compact', mode: 'dark' };
const find = name => document.querySelector(`[data-theme-${name}]`);
let dispose;

function mount() {
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceWith(page.body);
  dispose = initThemeCustomizer();
  return document.querySelector('form').elements;
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
  preferences.apply(preferences.defaults);
});

describe('Appearance preferences', () => {
  it('respects existing mode settings and ignores invalid or incomplete brand data', () => {
    localStorage.setItem(preferences.themeKey, 'dark');
    for (const data of ['null', '{', '{}', JSON.stringify({ ...brand, accent: 'var(--danger)' })]) {
      localStorage.setItem(preferences.key, data);
      expect(preferences.apply()).toEqual({ ...preferences.defaults, mode: 'dark' });
      expect(root.dataset.accent).toBeUndefined();
      expect(root.dataset.theme).toBe('dark');
    }
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true });
    localStorage.setItem(preferences.themeKey, 'unknown');
    expect(preferences.apply().mode).toBe('system');
    expect(root.dataset.theme).toBe('dark');
  });

  it('keeps brand choices intact on a topbar or palette toggle', () => {
    setAppearance(brand);
    const before = localStorage.getItem(preferences.key);
    toggleTheme();
    expect(preferences.read()).toEqual({ ...brand, mode: 'light' });
    expect(localStorage.getItem(preferences.key)).toBe(before);
    expect(root.dataset.theme).toBe('light');
    expect(root.style.getPropertyValue('--accent-day')).toBe('#7c3aed');
  });

  it('produces hex chart colors even at the extremes of the picker', () => {
    for (const accent of ['#FFFFFF', '#000000', '#FFFF00', '#0000FF', '#777777']) {
      preferences.apply({ ...brand, accent });
      const day = root.style.getPropertyValue('--accent-day');
      const night = root.style.getPropertyValue('--accent-night');
      expect(day).toMatch(/^#[a-f0-9]{6}$/);
      expect(night).toMatch(/^#[a-f0-9]{6}$/);
      expect(day).not.toBe(night);
      expect(day).not.toBe('#ffffff');
      expect(night).not.toBe('#000000');
    }
  });

  it('limits imported settings to a recognized version, plain hex and supported options', () => {
    const data = { version: 1, ...brand, accent: '#7c3aed', unknown: 'discard this' };
    expect(parseTheme(JSON.stringify(data))).toEqual(brand);
    for (const invalid of [{ version: 2 }, { accent: ['#FFFFFF'] }, { accent: 'red' }, { font: 'url(file)' },
      { sidebar: 'none' }, { density: 'random' }, { mode: 'blue' }]) {
      expect(() => parseTheme(JSON.stringify({ ...data, ...invalid }))).toThrow();
    }
    expect(() => setAppearance({ ...brand, accent: 'red' })).toThrow();
    expect(localStorage.getItem(preferences.key)).toBeNull();
  });
});

describe('Theme customizer', () => {
  it('mounts once, shows persisted settings and can undo a reset without touching workspace data', () => {
    expect(initThemeCustomizer()).toBeUndefined();
    localStorage.setItem('adminator-other', 'untouched');
    setAppearance(brand);
    const fields = mount();
    expect(initThemeCustomizer()).toBeUndefined();
    expect(fields.font.value).toBe('serif');
    expect(fields.hex.value).toBe(brand.accent);
    expect(fields.mode.value).toBe('dark');
    find('reset').click();
    expect(preferences.read()).toEqual(preferences.defaults);
    expect(root.style.getPropertyValue('--accent-night')).toBe('');
    expect(localStorage.getItem(preferences.key)).toBeNull();
    expect(localStorage.getItem(preferences.themeKey)).toBeNull();
    expect(localStorage.getItem('adminator-other')).toBe('untouched');
    find('undo').click();
    expect(preferences.read()).toEqual(brand);
    expect(find('undo').hidden).toBe(true);
  });

  it('syncs the swatches and both color fields, rejecting invalid input', () => {
    const { hex, color } = mount();
    const violet = find('swatches').querySelector('[aria-label="Violet"]');
    violet.click();
    expect(hex.value).toBe(brand.accent);
    expect(color.value).toBe('#7c3aed');
    hex.value = '#xyz';
    hex.dispatchEvent(new Event('change'));
    expect(hex.getAttribute('aria-invalid')).toBe('true');
    expect(preferences.read().accent).toBe(brand.accent);
    hex.value = '0145ab';
    hex.dispatchEvent(new Event('input'));
    expect(hex.hasAttribute('aria-invalid')).toBe(false);
    expect(color.value).toBe('#0145ab');
    expect(preferences.read().accent).toBe('#0145AB');
    expect(violet.getAttribute('aria-pressed')).toBe('false');
    color.value = '#7c3aed';
    color.dispatchEvent(new Event('input'));
    expect(violet.getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps a local preview available when storage is denied', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Offline'); });
    const fields = mount();
    find('swatches').querySelector('[aria-label="Violet"]').click();
    expect(find('notice').textContent).toContain('only on this page');
    toggleTheme();
    expect(root.dataset.accent).toBe(brand.accent);
    expect(fields.mode.value).toBe('dark');
    expect(fields.hex.value).toBe(brand.accent);
  });

  it('uses the selected preview period for the chart, daily links and report', () => {
    mount();
    const initial = find('total').textContent;
    find('period').value = 'prior';
    find('period').dispatchEvent(new Event('change'));
    expect(find('total').textContent).not.toBe(initial);
    expect(find('days').children).toHaveLength(7);
    expect(find('channels').children).toHaveLength(3);
    expect(find('days').firstElementChild.href).toContain('period=prior&day=2026-11-23');
    expect(find('report').href).toContain('sales.html?period=prior');
  });
});
