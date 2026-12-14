import { getLocale } from './locale-format.mjs';
import { t } from './i18n.js';
import { dateLabel, money, planFor } from './billing-store.js';

function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// The downloaded invoice works offline and prints directly from the browser.
export function invoiceHtml(invoice) {
  const { id, date, renewal, planId, cycle, workspace, priceCents, creditCents, amountCents, balanceCents } = invoice;
  const applied = Math.min(priceCents, creditCents);
  const title = escapeText(t('Invoice {id}', { id }));
  return `<!doctype html>
<html lang="${getLocale()}" dir="${document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
  <title>${title}</title>
  <style>
    body { font: 16px/1.5 system-ui, sans-serif; color: #172335; margin: auto; max-width: 42rem; padding: 5%; overflow-wrap: anywhere }
    header, dt, footer { color: #475569 }
    header, h1, .total { font-weight: 700 }
    header, dl div { display: flex; justify-content: space-between; gap: .75rem; flex-wrap: wrap }
    header { color: #3455d1 }
    h1 { font-size: clamp(1.3rem, 5vw, 2rem); margin: 1.5em 0 .6em }
    dl { margin: 0 0 2rem }
    dl div { padding: .6rem 0; border-top: 1px solid #d6deea }
    dd { margin: 0; font-variant-numeric: tabular-nums }
    .total { font-size: 1.2rem }
    .total dt { color: inherit }
    footer { font-size: .875rem }
    @media print { body { padding: 0 } }
  </style>
</head>
<body>
  <header>Adminator <span>${t('Paid · Demo')}</span></header>
  <h1>${title}</h1>
  <dl>
    <div><dt>${t('Workspace')}</dt><dd>${escapeText(workspace)}</dd></div>
    <div><dt>${t('Issued and effective')}</dt><dd>${dateLabel(date)}</dd></div>
    <div><dt>${t('Period ends')}</dt><dd>${dateLabel(renewal)}</dd></div>
  </dl>
  <dl>
    <div><dt>${planFor(planId).name} · ${t(cycle === 'annual' ? 'Annual' : 'Monthly')}</dt><dd>${money(priceCents)}</dd></div>
    ${applied ? `<div><dt>${t('Credit applied')}</dt><dd>−${money(applied)}</dd></div>` : ''}
    <div class="total"><dt>${t('Total paid (USD)')}</dt><dd>${money(amountCents)}</dd></div>
    ${balanceCents ? `<div><dt>${t('Credit carried forward')}</dt><dd>${money(balanceCents)}</dd></div>` : ''}
  </dl>
  <footer>${t('This sample invoice was generated locally. No payment was collected.')}</footer>
</body>
</html>`;
}

export function downloadInvoice(invoice) {
  const url = URL.createObjectURL(new Blob([invoiceHtml(invoice)], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${invoice.id}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
