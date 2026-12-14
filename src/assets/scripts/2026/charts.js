/**
 * Chart.js wiring for the 2026 design system.
 *
 * Pages declare charts as <canvas data-chart-key="<seed>"></canvas>.
 * This module reads CSS variables for theme colors so charts match the active
 * theme, instantiates a Chart.js instance, and re-renders on theme toggle.
 *
 * To keep the chart-page demo visually rich, the seeds are baked-in samples
 * keyed by data-chart-key.
 *
 * Chart.js (~192 KB) is loaded with a dynamic import() so only the two pages
 * that actually draw charts pay for it. initCharts() bails before the import
 * when the page has no [data-chart-key] canvas.
 */

import { getLocale, formatNumber } from './locale-format.mjs';
import { t as translate } from './i18n.js';

let Chart = null;

async function loadChartJs() {
  if (Chart) return Chart;
  const mod = await import(/* webpackChunkName: "vendor-chartjs" */ './vendor-chartjs.js');
  Chart = mod.default;
  return Chart;
}

function tokens() {
  const cs = getComputedStyle(document.documentElement);
  return {
    primary: cs.getPropertyValue('--primary').trim(),
    success: cs.getPropertyValue('--success').trim(),
    danger:  cs.getPropertyValue('--danger').trim(),
    warning: cs.getPropertyValue('--warning').trim(),
    info:    cs.getPropertyValue('--info').trim(),
    purple:  cs.getPropertyValue('--purple').trim(),
    pink:    cs.getPropertyValue('--pink').trim(),
    orange:  cs.getPropertyValue('--orange').trim(),
    teal:    cs.getPropertyValue('--teal').trim(),
    text:    cs.getPropertyValue('--t-base').trim(),
    muted:   cs.getPropertyValue('--t-muted').trim(),
    light:   cs.getPropertyValue('--t-light').trim(),
    border:  cs.getPropertyValue('--border').trim(),
    soft:    cs.getPropertyValue('--border-soft').trim(),
    bg:      cs.getPropertyValue('--bg-card').trim(),
  };
}

function applyDefaults(t) {
  const rtl = document.documentElement.dir === 'rtl';
  Chart.defaults.locale = getLocale();
  Chart.defaults.plugins.legend.rtl = rtl;
  Chart.defaults.plugins.legend.textDirection = rtl ? 'rtl' : 'ltr';
  Chart.defaults.plugins.tooltip.rtl = rtl;
  Chart.defaults.plugins.tooltip.textDirection = rtl ? 'rtl' : 'ltr';
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 12;
  Chart.defaults.color = t.muted;
  Chart.defaults.borderColor = t.soft;
  Chart.defaults.plugins.legend.position = 'bottom';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.padding = 16;
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
  Chart.defaults.plugins.legend.labels.boxHeight = 8;
  Chart.defaults.plugins.tooltip.backgroundColor = t.text;
  Chart.defaults.plugins.tooltip.titleColor = t.bg;
  Chart.defaults.plugins.tooltip.bodyColor = t.bg;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 6;
  Chart.defaults.plugins.tooltip.displayColors = false;
}

// The sample series use thousands of US dollars.
const month = new Intl.DateTimeFormat(getLocale(), { month: 'short', timeZone: 'UTC' });
const year = new Intl.DateTimeFormat(getLocale(), { year: 'numeric', timeZone: 'UTC' });
const compact = new Intl.NumberFormat(getLocale(), { notation: 'compact', style: 'currency', currency: 'USD' });
export const monthlyRevenue = [
  [42, 38], [56, 44], [50, 46], [78, 60], [88, 70], [96, 74],
  [110, 82], [124, 90], [118, 92], [142, 102], [158, 110], [184, 118],
].map((values, i) => [month.format(Date.UTC(2026, i, 1)), ...values]);

export function quarterLabel(number) {
  return translate('Q{number}', { number: formatNumber(number) });
}

export const dailySessions = [120, 132, 110, 145, 162, 158, 175, 188, 172, 195, 210, 224, 218, 240, 256, 248, 272, 290, 282, 308, 322, 318, 340, 358, 352, 376, 392, 388, 410, 432];

export const channelVisitors = { Direct: 124, Search: 88, Social: 72, Email: 54, Affiliate: 36, Display: 28, Other: 18 };

export const SEEDS = {
  'revenue-line': (t) => ({
    type: 'line',
    data: {
      labels: monthlyRevenue.map(row => row[0]),
      datasets: [
        {
          label: year.format(Date.UTC(2026, 0, 1)),
          data: monthlyRevenue.map(row => row[1]),
          borderColor: t.primary,
          backgroundColor: `${t.primary}20`,
          tension: 0.35,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 5,
          borderWidth: 2.5,
        },
        {
          label: year.format(Date.UTC(2025, 0, 1)),
          data: monthlyRevenue.map(row => row[2]),
          borderColor: t.muted,
          backgroundColor: 'transparent',
          tension: 0.35,
          fill: false,
          pointRadius: 0,
          pointHoverRadius: 5,
          borderWidth: 2,
          borderDash: [4, 4],
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { grid: { color: t.soft, drawBorder: false }, ticks: { color: t.light } },
        x: { grid: { display: false }, ticks: { color: t.light } },
      },
    },
  }),

  'channels-bar': (t) => ({
    type: 'bar',
    data: {
      labels: Object.keys(channelVisitors).map(label => translate(label)),
      datasets: [{
        label: translate('Visitors'),
        data: Object.values(channelVisitors),
        backgroundColor: [t.primary, t.success, t.purple, t.info, t.warning, t.pink, t.muted],
        borderRadius: 6, borderSkipped: false,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { color: t.soft, drawBorder: false }, ticks: { color: t.light } },
        x: { grid: { display: false }, ticks: { color: t.muted } },
      },
    },
  }),

  'devices-doughnut': (t) => ({
    type: 'doughnut',
    data: {
      labels: ['Desktop', 'Mobile', 'Tablet'].map(label => translate(label)),
      datasets: [{
        data: [62, 30, 8],
        backgroundColor: [t.primary, t.purple, t.info],
        borderColor: t.bg,
        borderWidth: 3,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '68%',
      plugins: { legend: { position: document.documentElement.dir === 'rtl' ? 'left' : 'right' } },
    },
  }),

  'sources-radar': (t) => ({
    type: 'radar',
    data: {
      labels: ['Speed', 'UX', 'Reliability', 'Pricing', 'Support', 'Features'].map(label => translate(label)),
      datasets: [
        {
          label: 'Adminator',
          data: [85, 92, 88, 76, 80, 95],
          borderColor: t.primary,
          backgroundColor: `${t.primary}30`,
          pointBackgroundColor: t.primary,
        },
        {
          label: translate('Competitor'),
          data: [70, 65, 75, 82, 60, 70],
          borderColor: t.muted,
          backgroundColor: `${t.muted}20`,
          pointBackgroundColor: t.muted,
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        r: { angleLines: { color: t.soft }, grid: { color: t.soft }, pointLabels: { color: t.muted, font: { size: 11 } }, ticks: { display: false } },
      },
    },
  }),

  'mrr-stacked': (t) => ({
    type: 'bar',
    data: {
      labels: [1, 2, 3, 4].map(quarterLabel),
      datasets: [
        { label: 'Starter', data: [12, 18, 22, 28], backgroundColor: t.info,    borderRadius: 4, stack: 'a' },
        { label: 'Pro',     data: [38, 48, 56, 64], backgroundColor: t.primary, borderRadius: 4, stack: 'a' },
        { label: 'Team',    data: [22, 28, 36, 44], backgroundColor: t.purple,  borderRadius: 4, stack: 'a' },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { stacked: true, grid: { color: t.soft, drawBorder: false }, ticks: { color: t.light } },
        x: { stacked: true, grid: { display: false }, ticks: { color: t.muted } },
      },
    },
  }),

  'dashboard-monthly': (t, lastMonth = monthlyRevenue.length - 1) => {
    const config = SEEDS['revenue-line'](t);
    config.data.labels = config.data.labels.slice(0, lastMonth + 1);
    for (const dataset of config.data.datasets) {
      dataset.data = dataset.data.slice(0, lastMonth + 1);
      dataset.pointRadius = lastMonth === 0 ? 4 : 0;
    }
    config.options.animation = false;
    config.options.scales.y.beginAtZero = true;
    config.options.scales.y.ticks.callback = value => compact.format(value * 1000);
    config.options.plugins = { tooltip: { callbacks: {
      label: item => `${item.dataset.label}: ${compact.format(item.parsed.y * 1000)}`,
    } } };
    return config;
  },

  'sessions-area': (t) => ({
    type: 'line',
    data: {
      labels: Array.from({ length: 30 }, (_, i) => formatNumber(i + 1)),
      datasets: [{
        label: translate('Sessions'),
        data: [...dailySessions],
        borderColor: t.success,
        backgroundColor: `${t.success}24`,
        tension: 0.4,
        fill: true,
        pointRadius: 0,
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { color: t.soft, drawBorder: false }, ticks: { color: t.light } },
        x: { grid: { display: false }, ticks: { color: t.light, maxTicksLimit: 6 } },
      },
    },
  }),
};

const instances = new WeakMap();

export async function initCharts(overrides = {}) {
  const canvases = [...document.querySelectorAll('canvas[data-chart-key]')];
  if (!canvases.length) return;
  await loadChartJs();

  function refresh(canvas, palette = tokens()) {
    const key = canvas.dataset.chartKey;
    const seed = overrides[key] || SEEDS[key];
    if (!seed) return;
    const config = seed(palette);
    const scales = config.options.scales;
    if (document.documentElement.dir === 'rtl' && scales?.x && scales.y) {
      scales.x.reverse = true;
      scales.y.position = 'right';
    }
    const existing = instances.get(canvas);
    if (existing) {
      existing.data.labels = config.data.labels;
      existing.data.datasets.forEach((dataset, i) => Object.assign(dataset, config.data.datasets[i]));
      // A regular update refreshes shared bar and point colors. Disable animations
      // explicitly so switching themes or periods paints the new data immediately.
      existing.options = { ...config.options, animation: false };
      existing.update();
      return existing;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) config.options.animation = false;
    const chart = new Chart(canvas, config);
    instances.set(canvas, chart);
    return chart;
  }

  function renderAll() {
    const palette = tokens();
    applyDefaults(palette);
    canvases.forEach(canvas => refresh(canvas, palette));
  }

  renderAll();
  const observer = new MutationObserver(renderAll);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-font', 'data-accent'] });
  return {
    refresh,
    destroy() {
      observer.disconnect();
      for (const canvas of canvases) {
        instances.get(canvas)?.destroy();
        instances.delete(canvas);
      }
    },
  };
}
