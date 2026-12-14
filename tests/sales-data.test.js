import { describe, expect, it } from 'vitest';
import { CHANNELS, formatMoney, getReport, normalizeFilters, salesUrl } from '../src/assets/scripts/2026/sales-data.mjs';

describe('sales reports', () => {
  it('uses the same orders for each weekly comparison and its channel and day totals', () => {
    const report = getReport();
    const prior = getReport({ period: 'prior' });
    expect(report.previousRows).toEqual(prior.rows);
    expect(report.previousRevenueCents).toBe(prior.revenueCents);
    expect(report.channels.find(channel => channel.key === 'online').deltaCents).toBeLessThan(report.deltaCents);
    expect(report.deltaCents).toBeLessThan(0);

    for (const period of ['week', 'prior']) {
      for (const channel of ['all', ...CHANNELS.map(item => item.key)]) {
        const weekly = getReport({ period, channel });
        expect(weekly.days).toHaveLength(7);
        for (const field of ['revenueCents', 'previousRevenueCents', 'deltaCents']) {
          expect(weekly.days.reduce((total, day) => total + day[field], 0)).toBe(weekly[field]);
          expect(weekly.channels.reduce((total, item) => total + item[field], 0)).toBe(weekly[field]);
        }
        for (const day of weekly.days) {
          const daily = getReport({ period, channel, day: day.date });
          expect(daily.days).toEqual([day]);
          expect(daily.rows.every(row => row.date === day.date)).toBe(true);
          expect(daily.previousRows.every(row => row.date === day.previousDate)).toBe(true);
          expect(daily.rows.reduce((total, row) => total + row.amountCents, 0)).toBe(day.revenueCents);
          expect(daily.previousRows.reduce((total, row) => total + row.amountCents, 0)).toBe(day.previousRevenueCents);
        }
      }
    }
  });

  it('retains a zero total and gives an unavailable percentage for a missing baseline', () => {
    const quietDay = getReport({ period: 'week', channel: 'partner', day: '2026-12-06' });
    expect(quietDay.rows).toHaveLength(0);
    expect(quietDay.revenueCents).toBe(0);
    expect(quietDay.deltaPercent).toBe(-100);
    const newSales = getReport({ period: 'prior', channel: 'partner', day: '2026-11-29' });
    expect(newSales.rows.length).toBeGreaterThan(0);
    expect(newSales.deltaPercent).toBeNull();
  });

  it('keeps order IDs unique and reconciles each amount with its line item', () => {
    const current = getReport();
    const orders = [...current.rows, ...current.previousRows, ...getReport({ period: 'prior' }).previousRows];
    expect(new Set(orders.map(order => order.id)).size).toBe(orders.length);
    for (const order of orders) {
      expect(Number.isInteger(order.amountCents)).toBe(true);
      expect(order.amountCents).toBe(order.quantity * order.unitPriceCents);
    }
    expect(formatMoney(125050)).toBe('$1,250.50');
  });

  it('round-trips valid report filters and discards invalid or out-of-period inputs', () => {
    const filters = { period: 'prior', channel: 'retail', day: '2026-11-25' };
    const url = new URL(salesUrl('sales.html', filters), 'https://example.test/');
    expect(normalizeFilters(url.searchParams)).toEqual(filters);
    expect(normalizeFilters(null)).toEqual({ period: 'week', channel: 'all', day: '' });
    expect(normalizeFilters({ ...filters, period: 'week' }).day).toBe('');
    expect(salesUrl('sales.html', { day: '2026-11-31', period: 'other', channel: 'unlisted' })).toBe('sales.html');
  });
});
