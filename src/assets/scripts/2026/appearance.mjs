// The HTML templates also run this function before first paint. Keep it
// self-contained so webpack can inline the same defaults and validation.
export function appearance() {
  const key = 'adminator-appearance-v1';
  const themeKey = 'dash26-theme';
  const defaults = { accent: '#2563EB', font: 'inter', sidebar: 'classic', density: 'regular', mode: 'system' };

  function valid(value) {
    return typeof value?.accent === 'string' && /^#[\da-f]{6}$/i.test(value.accent)
      && ['inter', 'system', 'serif'].includes(value.font)
      && ['classic', 'tinted', 'ink'].includes(value.sidebar)
      && ['compact', 'regular', 'relaxed'].includes(value.density)
      && ['system', 'light', 'dark'].includes(value.mode);
  }

  function read() {
    let mode = 'system';
    try {
      const preference = localStorage.getItem(themeKey);
      if (preference === 'dark' || preference === 'light') mode = preference;
      const data = JSON.parse(localStorage.getItem(key));
      if (data && valid({ ...data, mode })) {
        const { accent, font, sidebar, density } = data;
        return { accent: accent.toUpperCase(), font, sidebar, density, mode };
      }
    } catch { /* Invalid or blocked storage leaves the defaults in place. */ }
    return { ...defaults, mode };
  }

  // Keep the hue where possible, mixing toward black or white until the
  // accent is readable on the corresponding surface. Chart.js needs hex.
  function shade(accent, dark) {
    const rgb = accent.slice(1).match(/../g).map(pair => parseInt(pair, 16));
    for (let step = 0; step <= 100; step++) {
      const channels = rgb.map(n => Math.round(n + ((dark ? 255 : 0) - n) * step / 100));
      const [r, g, b] = channels.map(n => n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4);
      const luminance = r * 0.2126 + g * 0.7152 + b * 0.0722;
      if (dark ? luminance >= 0.39 : luminance <= 0.15) {
        return `#${channels.map(n => n.toString(16).padStart(2, '0')).join('')}`;
      }
    }
  }

  // A palette link previews only this dashboard URL until the visitor saves it.
  function preview() {
    if (!/\/(index\.html)?$/.test(location.pathname)) return;
    const params = new URLSearchParams(location.search);
    const accent = params.get('accent');
    const mode = params.get('mode');
    if (/^[0-9a-f]{6}$/i.test(accent) && ['light', 'dark'].includes(mode)) {
      return { accent: `#${accent.toUpperCase()}`, mode };
    }
  }

  function apply(settings = { ...read(), ...preview() }) {
    const root = document.documentElement;
    // This same bootstrap runs in the head of every template, including CLI pages.
    // Preview links apply to this tab. The picker saves a browser-wide default.
    if (!root.dir) {
      const language = new URLSearchParams(window.location.search).get('lang');
      const supported = lang => ['en', 'es', 'ar'].includes(lang);
      let lang = language;
      try {
        if (supported(lang)) sessionStorage.setItem('adminator-preview-language', lang);
        else lang = sessionStorage.getItem('adminator-preview-language');
      } catch { /* A URL preview works without storage. */ }
      if (!supported(lang)) {
        try { lang = localStorage.getItem('adminator-language'); } catch { /* Use English. */ }
      }
      root.lang = supported(lang) ? lang : 'en';
      root.dir = root.lang === 'ar' ? 'rtl' : 'ltr';
    }
    const { mode, accent, font, sidebar, density } = settings;
    const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = mode === 'system' ? (dark ? 'dark' : 'light') : mode;
    Object.assign(root.dataset, { mode, font, sidebar, density });
    if (accent === defaults.accent) {
      delete root.dataset.accent;
      root.style.removeProperty('--accent-day');
      root.style.removeProperty('--accent-night');
    } else {
      root.dataset.accent = accent;
      root.style.setProperty('--accent-day', shade(accent, false));
      root.style.setProperty('--accent-night', shade(accent, true));
    }
    return settings;
  }

  return { key, themeKey, defaults, valid, read, preview, apply };
}

export const preferences = appearance();

export function setAppearance(settings, modeOnly = false) {
  if (!preferences.valid(settings)) throw new Error('Invalid appearance settings');
  const { mode, ...brand } = settings;
  let saved = true;
  try {
    if (!modeOnly) {
      if (Object.entries(brand).every(([name, value]) => preferences.defaults[name] === value)) {
        localStorage.removeItem(preferences.key);
      } else {
        localStorage.setItem(preferences.key, JSON.stringify(brand));
      }
    }
    if (mode === 'system') localStorage.removeItem(preferences.themeKey);
    else localStorage.setItem(preferences.themeKey, mode);
  } catch {
    saved = false;
  }
  preferences.apply(settings);
  window.dispatchEvent(new CustomEvent('appearance-change', { detail: { settings, saved } }));
  return saved;
}

export function toggleTheme() {
  const { theme, accent, font, density, sidebar } = document.documentElement.dataset;
  const mode = theme === 'dark' ? 'light' : 'dark';
  if (preferences.preview()) {
    const url = new URL(location.href);
    url.searchParams.set('mode', mode);
    history.replaceState(history.state, '', url);
    const settings = preferences.apply();
    window.dispatchEvent(new CustomEvent('appearance-change', { detail: { settings } }));
    return;
  }
  const brand = font ? { accent: accent || preferences.defaults.accent, font, density, sidebar } : preferences.read();
  setAppearance({ ...brand, mode }, true);
}
