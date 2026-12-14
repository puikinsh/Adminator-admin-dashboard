import { afterEach, describe, expect, it } from 'vitest';
import { preferences, setAppearance, toggleTheme } from '../src/assets/scripts/2026/appearance.mjs';
import { initPalettePreview } from '../src/assets/scripts/2026/dashboard-insights.js';

afterEach(() => {
  history.replaceState({}, '', '/');
  preferences.apply(preferences.defaults);
});

describe('Dashboard palette links', () => {
  it.each(['/index.html?accent=red&mode=light', '/index.html?accent=abcdff&mode=bad',
    '/theme.html?accent=abcdff&mode=dark', '/?accent=000000'])('ignores malformed or unrelated links %s', url => {
    history.replaceState({}, '', url);
    expect(preferences.preview()).toBeUndefined();
  });

  it.each(['save', 'revert'])('can %s a temporary accent and mode while preserving URL and layout preferences', action => {
    const original = { ...preferences.defaults, sidebar: 'ink', accent: '#ABCDEF' };
    setAppearance(original);
    history.replaceState({}, '', '/index.html?accent=0f766e&mode=dark&lang=en#tasks');
    document.body.innerHTML = `<div data-palette-preview hidden><bdi></bdi>
      <button data-save-palette></button><button data-revert-palette></button></div><div data-palette-result></div>`;
    expect(preferences.apply()).toEqual({ ...original, mode: 'dark', accent: '#0F766E' });
    initPalettePreview(document);
    const panel = document.querySelector('[data-palette-preview]');
    expect(panel.hidden).toBe(false);
    toggleTheme();
    expect(preferences.read()).toEqual(original);
    expect(preferences.preview().mode).toBe('light');
    panel.querySelector(`[data-${action}-palette]`).click();
    expect(panel.hidden).toBe(true);
    expect(location.search + location.hash).toBe('?lang=en#tasks');
    expect(preferences.read()).toEqual(action === 'save' ? { ...original, mode: 'light', accent: '#0F766E' } : original);
    expect(preferences.apply()).toEqual(preferences.read());
  });
});
