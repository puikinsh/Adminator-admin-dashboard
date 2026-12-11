import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/charts.html?raw';
import { initChartExplorer, revenueRows } from '../src/assets/scripts/2026/chart-explorer.js';

const charts = vi.hoisted(() => new Map());
vi.mock('../src/assets/scripts/2026/vendor-chartjs.js', () => ({
  default: class Chart {
    static defaults = { font: {}, plugins: { legend: { labels: {} }, tooltip: {} } };
    constructor(canvas, config) {
      this.data = config.data;
      this.options = config.options;
      charts.set(canvas.dataset.chartKey, this);
    }
    update() {}
    destroy() {}
  },
}));

describe('Charts explorer', () => {
  let dispose;
  const button = group => document.querySelector(`[data-revenue-group="${group}"]`);
  beforeEach(() => {
    document.body.innerHTML = new DOMParser().parseFromString(template, 'text/html').body.innerHTML;
    history.replaceState(null, '', '/charts.html');
    charts.clear();
  });
  afterEach(() => {
    dispose?.();
    history.replaceState(null, '', '/');
  });

  it('sums the same monthly sample into quarters and calendar years', () => {
    expect(revenueRows('month')[0]).toEqual({ label: 'Jan', current: 42000, previous: 38000 });
    expect(revenueRows('quarter').map(row => row.current)).toEqual([148000, 262000, 352000, 484000]);
    expect(revenueRows('year')).toEqual([{ label: 'Full year', current: 1246000, previous: 926000 }]);
  });

  it('opens the URL grouping and keeps chart, table, and summary in agreement', async () => {
    history.replaceState(null, '', '/charts.html?group=quarter&source=test#sales');
    dispose = await initChartExplorer();
    expect(button('quarter').getAttribute('aria-pressed')).toBe('true');
    const chart = charts.get('revenue-line');
    expect(chart.data.labels).toEqual(['Q1', 'Q2', 'Q3', 'Q4']);
    expect(chart.data.datasets[1].data).toEqual([128000, 204000, 264000, 330000]);
    document.querySelector('[data-revenue-toggle]').click();
    expect(document.querySelector('#revenue-data').hidden).toBe(false);
    expect(document.querySelector('#revenue-data caption').textContent).toBe('Revenue by quarter');
    expect([...document.querySelector('#revenue-data tbody tr').cells].map(cell => cell.textContent))
      .toEqual(['Q1', '$148,000', '$128,000']);
    expect(document.querySelector('[data-revenue-current]').textContent).toBe('$1,246,000');
    expect(document.querySelector('[data-revenue-change]').textContent).toBe('+34.6%');
    button('year').click();
    expect(location.search + location.hash).toBe('?group=year&source=test#sales');
    expect(chart.data.labels).toEqual(['Full year']);
    expect(chart.data.datasets.map(dataset => dataset.type)).toEqual(['bar', 'bar']);
    expect(document.querySelectorAll('#revenue-data tbody tr')).toHaveLength(1);
    expect(document.querySelector('[data-weekly-sessions]').textContent).toBe('387');
  });

  it('redraws with the selected grouping on theme and browser history changes', async () => {
    history.replaceState(null, '', '/charts.html?group=invalid');
    dispose = await initChartExplorer();
    expect(button('month').getAttribute('aria-pressed')).toBe('true');
    button('quarter').click();
    const chart = charts.get('revenue-line');
    document.documentElement.style.setProperty('--primary', '#bca123');
    document.documentElement.setAttribute('data-theme', 'dark');
    await vi.waitFor(() => expect(chart.data.datasets[0].borderColor).toBe('#bca123'));
    expect(chart.data.labels).toHaveLength(4);
    history.replaceState(null, '', '/charts.html?group=year');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(button('year').getAttribute('aria-pressed')).toBe('true');
    expect(chart.data.datasets[0].data).toEqual([1246000]);
    button('month').click();
    expect(chart.data.datasets[0].type).toBe('line');
    expect(chart.data.labels).toHaveLength(12);
  });

  it('keeps the explorer usable after an unavailable PNG export', async () => {
    dispose = await initChartExplorer();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    document.querySelector('[data-revenue-export]').click();
    expect(document.querySelector('[data-export-status]').textContent).toMatch(/Could not export/);
    button('quarter').click();
    expect(document.querySelector('[data-export-status]').textContent).toBe('');
    expect(button('quarter').getAttribute('aria-pressed')).toBe('true');
  });
});
