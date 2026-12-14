import { afterEach, describe, expect, it, vi } from 'vitest';
import basicTable from '../src/basic-table.html?raw';
import orders from '../src/api/orders.json';
import { getLocale, formatDate, formatNumber, formatPercent, formatUsd } from '../src/assets/scripts/2026/locale-format.mjs';

async function start(lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  const { initLanguage } = await import('../src/assets/scripts/2026/i18n.js');
  await initLanguage();
}

afterEach(() => {
  document.documentElement.removeAttribute('lang');
  document.documentElement.removeAttribute('dir');
  vi.resetModules();
});

describe('language-aware display formats', () => {
  it('resolves supported languages and falls back to English', () => {
    expect(getLocale('AR-eg')).toBe('ar-EG');
    expect(getLocale('es')).toBe('es-ES');
    expect(getLocale('unknown')).toBe('en-US');
    expect(formatUsd(49.75)).toBe('$49.75');
  });

  it.each([['es', 'es-ES'], ['ar', 'ar-EG']])('uses %s conventions for money, counts, percentages and UTC dates', (lang, locale) => {
    document.documentElement.lang = lang;
    expect(formatNumber(12345)).toBe((12345).toLocaleString(locale));
    expect(formatUsd(4582.5)).toBe((4582.5).toLocaleString(locale, { style: 'currency', currency: 'USD' }));
    expect(formatPercent(0.512)).toBe((0.512).toLocaleString(locale, { style: 'percent', maximumFractionDigits: 1 }));
    const options = { month: 'long', day: 'numeric', timeZone: 'UTC' };
    expect(formatDate('2026-03-01', options)).toBe(new Intl.DateTimeFormat(locale, options).format(Date.UTC(2026, 2, 1)));
  });

  it('localizes a generated table without rewriting application data or CSV source fields', async () => {
    await start('ar');
    const { renderResourceView } = await import('../src/assets/scripts/2026/resource-view.js');
    const rows = orders.items.map(row => ({ ...row }));
    rows[0].customer = 'Orders';
    renderResourceView(document.body, { resource: 'orders', rows });
    expect(document.querySelector('tbody strong').textContent).toBe('Orders');
    expect(document.querySelector('[data-resource-count]').textContent).toContain(formatNumber(rows.length));
    expect(document.querySelector('[data-resource-filter] option:nth-child(2)').value).toBe('Online store');
    expect(document.querySelector('tbody td:last-child').textContent).toBe(formatUsd(189));
    expect(rows[0].amountCents).toBe(18900);
    expect(rows[0].date).toBe('2026-12-14');
  });

  it('keeps table filters and sort values independent of translated cell labels', async () => {
    document.body.replaceWith(new DOMParser().parseFromString(basicTable, 'text/html').body);
    await start('es');
    const { initBasicTable } = await import('../src/assets/scripts/2026/basic-table.js');
    initBasicTable();
    const status = document.querySelector('[data-orders-status]');
    status.value = 'Active';
    status.dispatchEvent(new Event('change'));
    expect(document.querySelector('[data-orders-count]').textContent).toBe('Mostrando 8 de 9 pedidos coincidentes');
    expect(document.querySelector('tbody time').dateTime).toBe('2026-04-22');
    expect(document.querySelector('tbody data').value).toBe('228');
    document.querySelector('[data-services-attention]').click();
    expect(document.querySelectorAll('#services-table tbody tr:not([hidden])')).toHaveLength(2);
  });

  it('localizes the chart labels and a standalone invoice while preserving record IDs', async () => {
    await start('ar');
    const { quarterLabel, monthlyRevenue } = await import('../src/assets/scripts/2026/charts.js');
    expect(quarterLabel(3)).toContain(formatNumber(3));
    expect(monthlyRevenue[0][0]).toBe(formatDate('2026-01-01', { month: 'short', timeZone: 'UTC' }));
    const { invoiceHtml } = await import('../src/assets/scripts/2026/billing-invoice.js');
    const { readBilling } = await import('../src/assets/scripts/2026/billing-store.js');
    const invoice = readBilling().invoices[0];
    const page = new DOMParser().parseFromString(invoiceHtml(invoice), 'text/html');
    expect(page.documentElement.lang).toBe('ar-EG');
    expect(page.documentElement.dir).toBe('rtl');
    expect(page.title).toBe(`فاتورة ${invoice.id}`);
    expect(page.querySelector('.total dd').textContent).toBe(formatUsd(invoice.amountCents / 100));
  });
});
