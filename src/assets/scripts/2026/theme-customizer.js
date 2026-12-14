import { localize, t } from './i18n.js';
import { getLocale } from './locale-format.mjs';
import '../../styles/2026/_theme-customizer.scss';
import { preferences, setAppearance } from './appearance.mjs';
import { formatMoney, getReport, salesUrl } from './sales-data.mjs';

const swatches = {
  Blue: '#2563EB', Indigo: '#4F46E5', Violet: '#7C3AED', Rose: '#E11D48',
  Orange: '#EA580C', Green: '#15803D', Teal: '#0D9488', Slate: '#475569',
};
const tokens = {
  primary: 'Brand', 'primary-dark': 'Hover', 'primary-soft': 'Tint', 'bg-body': 'Canvas', 't-base': 'Text',
};

export function parseTheme(text) {
  const data = JSON.parse(text);
  if (data?.version !== 1 || !preferences.valid(data)) throw new Error('Invalid theme');
  const { accent, mode, sidebar, font, density } = data;
  return { accent: accent.toUpperCase(), mode, sidebar, font, density };
}

function downloadTheme(settings) {
  const file = new Blob([JSON.stringify({ version: 1, ...settings }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = 'adminator-theme.json';
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function colorCSS() {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const names = [...Object.keys(tokens), 'primary-light', 'primary-ring', 'bg-card', 't-inverse'];
  const declarations = names.map(name => `  --${name}: ${styles.getPropertyValue(`--${name}`).trim()};`);
  return `:root[data-theme="${root.dataset.theme}"] {\n${declarations.join('\n')}\n}`;
}

function renderPreview(find) {
  const report = getReport({ period: find('period').value });
  const { days, channels, rows, revenueCents, filters } = report;
  find('total').textContent = formatMoney(revenueCents);
  find('order-count').textContent = t('{count} orders', { count: rows.length.toLocaleString(getLocale()) });
  find('report').href = `sales.html?period=${filters.period}`;
  find('channels').innerHTML = channels.map(({ key, label, revenueCents }) => `<tr>
    <td><a href="${salesUrl('sales.html', { ...filters, channel: key })}">${label}</a></td>
    <td>${rows.filter(row => row.channel === key).length}</td>
    <td>${formatMoney(revenueCents)}</td>
  </tr>`).join('');

  localize(find('channels'));
  const peak = Math.max(...days.map(day => day.revenueCents));
  const points = days.map(day => 134 - 126 * day.revenueCents / peak);
  let line = `M0 ${points[0]}`;
  for (let i = 1; i < points.length; i++) {
    const x = 100 * i;
    line += ` C${x - 50} ${points[i - 1]} ${x - 50} ${points[i]} ${x} ${points[i]}`;
  }
  find('line').setAttribute('d', line);
  find('area').setAttribute('d', `${line} L600 140 H0 Z`);
  const weekday = new Intl.DateTimeFormat(getLocale(), { weekday: getLocale() === 'ar-EG' ? 'narrow' : 'short', timeZone: 'UTC' });
  find('days').innerHTML = days.map(day => {
    const label = weekday.format(new Date(day.date));
    const description = `${label} · ${formatMoney(day.revenueCents)}`;
    const href = salesUrl('sales.html', { ...filters, day: day.date });
    return `<a href="${href}" title="${description}" aria-label="${description}">${label}</a>`;
  }).join('');
}

export function initThemeCustomizer() {
  const page = document.querySelector('[data-theme-page]');
  if (!page || page.dataset.ready) return;

  const find = id => page.querySelector(`[data-theme-${id}]`);
  const form = page.querySelector('form');
  const { color, hex } = form.elements;
  const file = find('file');
  const undo = find('undo');
  let previous;
  let current = preferences.apply();

  find('swatches').innerHTML = Object.entries(swatches).map(([name, value]) => `
    <button type="button" aria-label="${name}" title="${name}" value="${value}" style="--swatch:${value}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>
    </button>`).join('');
  find('tokens').innerHTML = Object.entries(tokens).map(([name, label]) =>
    `<span title="--${name}"><i style="background:var(--${name})"></i>${label}</span>`
  ).join('');

  localize(find('tokens'));
  localize(find('swatches'));

  function show(settings, saved) {
    current = settings;
    for (const name of ['mode', 'sidebar', 'font', 'density']) form.elements[name].value = settings[name];
    for (const button of find('swatches').children) {
      button.setAttribute('aria-pressed', String(settings.accent === button.value));
    }
    color.value = settings.accent;
    hex.value = settings.accent;
    hex.removeAttribute('aria-invalid');
    find('notice').textContent = saved === false ? 'Storage unavailable. Changes apply only on this page.' : '';
    find('feedback').textContent = '';
    find('css').hidden = true;
    undo.hidden = true;
  }

  function onAppearance({ detail }) {
    show(detail.settings, detail.saved);
  }

  function replace(settings, message) {
    previous = current;
    setAppearance(settings);
    if (!find('notice').textContent) find('notice').textContent = message;
    undo.hidden = false;
  }

  function applyHex() {
    const value = hex.value.trim().replace(/^#/, '').toUpperCase();
    if (/^[A-F0-9]{6}$/.test(value)) {
      setAppearance({ ...current, accent: `#${value}` });
    } else {
      hex.setAttribute('aria-invalid', 'true');
      find('notice').textContent = 'Enter a six-digit hex color, such as #2563EB.';
      undo.hidden = true;
    }
  }

  window.addEventListener('appearance-change', onAppearance);
  form.addEventListener('change', ({ target }) => {
    if (target.type === 'radio') setAppearance({ ...current, [target.name]: target.value });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    applyHex();
  });
  color.addEventListener('input', () => setAppearance({ ...current, accent: color.value.toUpperCase() }));
  hex.addEventListener('change', applyHex);
  hex.addEventListener('input', () => {
    if (/^#?[A-F0-9]{6}$/i.test(hex.value)) applyHex();
  });
  hex.addEventListener('keydown', event => {
    if (event.key === 'Escape') show(current);
  });
  find('swatches').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) setAppearance({ ...current, accent: button.value });
  });
  find('reset').addEventListener('click', () => replace(preferences.defaults, 'Default theme restored.'));
  undo.addEventListener('click', () => {
    setAppearance(previous);
    find('reset').focus();
  });
  find('export').addEventListener('click', () => downloadTheme(current));
  find('import').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const [selected] = file.files;
    if (!selected) return;
    file.value = '';
    try {
      if (selected.size > 16384) throw new Error('File too large');
      replace(parseTheme(await selected.text()), 'Theme imported.');
    } catch {
      find('notice').textContent = 'Could not import this file. Choose an Adminator theme JSON file up to 16 KB.';
      undo.hidden = true;
    }
  });
  find('copy').addEventListener('click', async () => {
    const css = colorCSS();
    try {
      await navigator.clipboard.writeText(css);
      find('feedback').textContent = 'Color variables copied for the current mode.';
    } catch {
      const field = find('css');
      field.value = css;
      field.hidden = false;
      field.select();
      find('feedback').textContent = 'Copy the selected color variables for the current mode.';
    }
  });
  find('period').addEventListener('change', () => renderPreview(find));
  renderPreview(find);
  show(current);
  page.dataset.ready = 'true';
  return () => window.removeEventListener('appearance-change', onAppearance);
}
