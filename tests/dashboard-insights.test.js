import { beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/index.html?raw';
import vectorMap from '../src/vector-maps.html?raw';
import { initDashboardInsights } from '../src/assets/scripts/2026/dashboard-insights.js';

const charts = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('../src/assets/scripts/2026/vendor-chartjs.js', () => ({
  default: class Chart {
    static defaults = { font: {}, plugins: { legend: { labels: {} }, tooltip: {} } };
    constructor(canvas, config) {
      this.data = config.data;
      this.options = config.options;
      this.update = charts.update;
      charts.create(this);
    }
    destroy() {}
  },
}));

const find = selector => document.querySelector(selector);
const read = selector => find(selector).textContent.trim();
const values = () => [...document.querySelectorAll('[data-weather-value]')].map(node => Number(node.textContent));
function choose(selector, value) {
  const input = find(selector);
  input.value = value;
  input.dispatchEvent(new Event('change'));
}

describe('dashboard insights', () => {
  beforeEach(() => {
    document.body.innerHTML = new DOMParser().parseFromString(template, 'text/html').body.innerHTML;
    charts.create.mockClear();
  });

  it('links each regional total to the matching vector-map view without JavaScript', () => {
    const map = new DOMParser().parseFromString(vectorMap, 'text/html');
    const cities = [...map.querySelectorAll('[data-vector-city]')];
    const total = cities.reduce((sum, city) => sum + Number(city.querySelector('.vector-city-value').textContent), 0);
    const links = [...document.querySelectorAll('#site-visits .sv-region')];
    expect(links).toHaveLength(4);
    for (const link of links) {
      const url = new URL(link.href);
      expect(url.pathname).toBe('/vector-maps.html');
      const region = url.searchParams.get('region');
      const count = cities.filter(city => city.dataset.region === region)
        .reduce((sum, city) => sum + Number(city.querySelector('.vector-city-value').textContent), 0);
      expect(link.querySelector('.sv-region-value').firstChild.textContent).toBe(count.toLocaleString('en-US'));
      expect(link.querySelector('.pct').textContent).toBe((count / total).toLocaleString('en-US', { style: 'percent', maximumFractionDigits: 1 }));
    }
  });

  it('reports the selected month using the same two series as the chart after a theme change', async () => {
    const fallback = read('.monthly-footer');
    await Promise.all([initDashboardInsights(), initDashboardInsights()]);
    expect(charts.create).toHaveBeenCalledTimes(1);
    expect(read('.monthly-footer')).toBe(fallback);
    const chart = charts.create.mock.calls[0][0];
    expect(chart.data.labels).toEqual(['Jan', 'Feb', 'Mar', 'Apr']);
    choose('[data-report-month]', '1');
    expect(read('[data-month-revenue]')).toBe('$56,000');
    expect(read('[data-month-previous]')).toBe('$44,000');
    expect(read('[data-month-change]')).toBe('+27.3%');
    expect(read('[data-month-ytd]')).toBe('$98,000');
    expect(chart.data.datasets.map(series => series.data)).toEqual([[42, 56], [38, 44]]);
    document.documentElement.style.setProperty('--primary', '#112233');
    document.documentElement.dataset.theme = 'dark';
    await vi.waitFor(() => expect(chart.data.datasets[0].borderColor).toBe('#112233'));
    expect(chart.data.labels).toEqual(['Jan', 'Feb']);
    choose('[data-report-month]', '0');
    expect(chart.data.datasets[0].pointRadius).toBeGreaterThan(0);
    expect(chart.data.labels).toEqual(['Jan']);
  });

  it('restores Celsius for the current weather and every forecast day, then switches back exactly', async () => {
    const original = values();
    localStorage.setItem('adminator-weather-unit', 'C');
    await initDashboardInsights();
    expect(values()).toEqual([0, 0, -1, -2, 0, -4, -2, 0]);
    expect(read('[data-weather-symbol]')).toBe('°C');
    choose('[data-weather-unit]', 'F');
    expect(values()).toEqual(original);
    expect(localStorage.getItem('adminator-weather-unit')).toBe('F');
    localStorage.setItem('adminator-weather-unit', 'C');
    window.dispatchEvent(new StorageEvent('storage', { key: 'adminator-weather-unit' }));
    expect(read('[data-weather-symbol]')).toBe('°C');
  });
});
