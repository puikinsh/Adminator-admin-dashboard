import { t } from './i18n.js';
import { getLocale, formatNumber } from './locale-format.mjs';
import '../../styles/2026/_chart-explorer.scss';
import { channelVisitors, dailySessions, initCharts, monthlyRevenue, quarterLabel, SEEDS } from './charts.js';

const currency = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat(getLocale(), { notation: 'compact', style: 'currency', currency: 'USD' });

function groupFromUrl() {
  const group = new URL(location.href).searchParams.get('group');
  return group === 'year' || group === 'quarter' ? group : 'month';
}

export function revenueRows(group) {
  const size = group === 'year' ? 12 : group === 'quarter' ? 3 : 1;
  const rows = [];
  for (let start = 0; start < monthlyRevenue.length; start += size) {
    const months = monthlyRevenue.slice(start, start + size);
    const label = group === 'year' ? t('Full year') : group === 'quarter' ? quarterLabel(1 + start / 3) : months[0][0];
    const current = months.reduce((total, month) => total + month[1] * 1000, 0);
    const previous = months.reduce((total, month) => total + month[2] * 1000, 0);
    rows.push({ label, current, previous });
  }
  return rows;
}

function revenueConfig(tokens, rows) {
  const config = SEEDS['revenue-line'](tokens);
  config.options.animation = false;
  config.options.scales.y.beginAtZero = true;
  config.options.scales.y.ticks = { color: tokens.muted, callback: value => compact.format(value) };
  config.options.scales.x.ticks.color = tokens.muted;
  config.options.plugins = { tooltip: { callbacks: {
    label: item => `${item.dataset.label}: ${currency.format(item.parsed.y)}`,
  } } };
  config.data.labels = rows.map(row => row.label);
  const annual = rows.length === 1;
  config.data.datasets.forEach((dataset, index) => {
    dataset.data = rows.map(row => index === 0 ? row.current : row.previous);
    dataset.type = annual ? 'bar' : 'line';
    if (annual) {
      dataset.backgroundColor = dataset.borderColor;
      dataset.maxBarThickness = 72;
    }
  });
  return config;
}

function tableRow(label, values) {
  const row = document.createElement('tr');
  const header = document.createElement('th');
  header.scope = 'row';
  header.textContent = label;
  row.append(header);
  for (const value of values) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.append(cell);
  }
  return row;
}

function downloadRevenue(canvas, group) {
  const output = document.createElement('canvas');
  const scale = canvas.width / canvas.clientWidth;
  const headingHeight = Math.round(44 * scale);
  output.width = canvas.width;
  output.height = canvas.height + headingHeight;
  const ctx = output.getContext('2d');
  const style = getComputedStyle(document.documentElement);
  ctx.fillStyle = style.getPropertyValue('--bg-card').trim();
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.fillStyle = style.getPropertyValue('--t-base').trim();
  ctx.font = `600 ${16 * scale}px system-ui, sans-serif`;
  const rtl = document.documentElement.dir === 'rtl';
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.fillText(`${t(`Revenue by ${group}`)} · USD`, rtl ? output.width - 12 * scale : 12 * scale, 27 * scale);
  ctx.drawImage(canvas, 0, headingHeight);
  const link = document.createElement('a');
  link.href = output.toDataURL('image/png');
  link.download = `revenue-by-${group}.png`;
  link.click();
}

export async function initChartExplorer() {
  const root = document.querySelector('[data-chart-explorer]');
  if (!root || root.dataset.ready) return;
  const canvas = root.querySelector('[data-chart-key="revenue-line"]');
  const periods = root.querySelectorAll('[data-revenue-group]');
  const container = root.querySelector('#revenue-data');
  const toggle = root.querySelector('[data-revenue-toggle]');
  const download = root.querySelector('[data-revenue-export]');
  const status = root.querySelector('[data-export-status]');
  let group = groupFromUrl();
  let rows = revenueRows(group);
  const charts = await initCharts({ 'revenue-line': tokens => revenueConfig(tokens, rows) });

  function renderData() {
    const name = t(`Revenue by ${group}`);
    canvas.setAttribute('aria-label', t('{name} for 2026 and 2025', { name }));
    for (const button of periods) button.setAttribute('aria-pressed', String(button.dataset.revenueGroup === group));
    container.querySelector('caption').textContent = name;
    container.querySelector('tbody').replaceChildren(...rows.map(row =>
      tableRow(row.label, [currency.format(row.current), currency.format(row.previous)])));
    const current = rows.reduce((total, row) => total + row.current, 0);
    const previous = rows.reduce((total, row) => total + row.previous, 0);
    root.querySelector('[data-revenue-current]').textContent = currency.format(current);
    root.querySelector('[data-revenue-previous]').textContent = currency.format(previous);
    root.querySelector('[data-revenue-change]').textContent = new Intl.NumberFormat(getLocale(), {
      style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1,
    }).format((current - previous) / previous);
    status.textContent = '';
  }

  function changeGroup() {
    group = groupFromUrl();
    rows = revenueRows(group);
    charts.refresh(canvas);
    renderData();
  }

  renderData();
  const controller = new AbortController();
  const options = { signal: controller.signal };
  for (const button of periods) {
    button.disabled = false;
    button.addEventListener('click', () => {
      if (group === button.dataset.revenueGroup) return;
      const url = new URL(location.href);
      url.searchParams.set('group', button.dataset.revenueGroup);
      history.pushState(history.state, '', url);
      changeGroup();
    }, options);
  }
  window.addEventListener('popstate', changeGroup, options);
  toggle.disabled = false;
  toggle.addEventListener('click', () => {
    container.hidden = !container.hidden;
    toggle.textContent = container.hidden ? 'View data' : 'Hide data';
    toggle.setAttribute('aria-expanded', String(!container.hidden));
  }, options);
  download.disabled = false;
  download.addEventListener('click', () => {
    try {
      downloadRevenue(canvas, group);
      status.textContent = 'PNG download started.';
    } catch {
      status.textContent = 'Could not export the chart. Try again.';
    }
  }, options);
  root.querySelector('.chart-channel-data tbody').replaceChildren(...Object.entries(channelVisitors)
    .map(([channel, visitors]) => tableRow(t(channel), [formatNumber(visitors)])));
  const week = dailySessions.slice(-7);
  root.querySelector('[data-latest-sessions]').textContent = formatNumber(dailySessions.at(-1));
  root.querySelector('[data-weekly-sessions]').textContent = formatNumber(Math.round(week.reduce((sum, day) => sum + day, 0) / week.length));
  root.dataset.ready = 'true';
  return () => {
    controller.abort();
    charts.destroy();
    delete root.dataset.ready;
  };
}
