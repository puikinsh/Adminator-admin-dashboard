import { t } from './i18n.js';
import { getLocale, formatNumber } from './locale-format.mjs';
import { initCharts, monthlyRevenue, SEEDS } from './charts.js';
import { initDashboardLayout } from './dashboard-layout.js';

const weatherKey = 'adminator-weather-unit';
const money = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const growth = new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });

function initWeather(root) {
  const selector = root.querySelector('[data-weather-unit]');
  const symbol = root.querySelector('[data-weather-symbol]');
  const readings = Array.from(root.querySelectorAll('[data-weather-value]'), node => ({
    node, fahrenheit: Number(node.textContent),
  }));

  function show(unit) {
    selector.value = unit === 'C' ? 'C' : 'F';
    symbol.textContent = `°${selector.value}`;
    for (const { node, fahrenheit } of readings) {
      node.textContent = formatNumber(selector.value === 'C' ? Math.round((fahrenheit - 32) * 5 / 9) : fahrenheit);
    }
  }

  function restore() {
    try { show(localStorage.getItem(weatherKey)); } catch { show(selector.value); }
  }
  restore();
  selector.addEventListener('change', () => {
    show(selector.value);
    try { localStorage.setItem(weatherKey, selector.value); } catch { /* The forecast still switches units. */ }
  });
  window.addEventListener('storage', event => {
    if (event.key === weatherKey || event.key === null) restore();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  selector.disabled = false;
}

export async function initDashboardInsights() {
  const root = document.querySelector('[data-dashboard-insights]');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = 'loading';
  initDashboardLayout(root);
  initWeather(root);

  const month = root.querySelector('[data-report-month]');
  const names = new Intl.DateTimeFormat(getLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  for (const option of month.options) option.textContent = names.format(Date.UTC(2026, Number(option.value), 1));
  const canvas = root.querySelector('[data-chart-key="dashboard-monthly"]');
  let charts;
  function showMonth() {
    const index = Number(month.value);
    const [, current, previous] = monthlyRevenue[index];
    const ytd = monthlyRevenue.slice(0, index + 1).reduce((total, row) => total + row[1], 0);
    root.querySelector('[data-month-revenue]').textContent = money.format(current * 1000);
    root.querySelector('[data-month-previous]').textContent = money.format(previous * 1000);
    root.querySelector('[data-month-change]').textContent = growth.format((current - previous) / previous);
    root.querySelector('[data-month-ytd]').textContent = money.format(ytd * 1000);
    canvas.setAttribute('aria-label', t('Monthly revenue through {month}, compared with 2025', { month: month.selectedOptions[0].textContent }));
    charts?.refresh(canvas);
  }
  showMonth();
  month.addEventListener('change', showMonth);
  month.disabled = false;
  async function loadChart() {
    try {
      charts = await initCharts({
        'dashboard-monthly': tokens => SEEDS['dashboard-monthly'](tokens, Number(month.value)),
      });
    } catch {
      canvas.parentElement.hidden = true;
      root.querySelector('[data-month-chart-notice]').hidden = false;
    }
  }

  // On narrow layouts the monthly chart sits several screens below the totals.
  if (window.IntersectionObserver) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      loadChart();
    }, { rootMargin: '200px 0px' });
    observer.observe(canvas.parentElement);
  } else {
    await loadChart();
  }
  root.dataset.ready = 'true';
}
