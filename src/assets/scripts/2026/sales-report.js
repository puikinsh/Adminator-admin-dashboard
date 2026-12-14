import { localize, t } from './i18n.js';
import { formatNumber, getLocale } from './locale-format.mjs';
import '../../styles/2026/_sales-report.scss';
import { CHANNELS, formatMoney, getReport, normalizeFilters, salesUrl } from './sales-data.mjs';

const storageKey = 'dash26-sales-view';
const shortDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' });
const weekDay = new Intl.DateTimeFormat(getLocale(), { weekday: getLocale() === 'ar-EG' ? 'narrow' : 'short', timeZone: 'UTC' });
const compactMoney = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD', notation: 'compact' });

function dateLabel(date, formatter = shortDate) {
  return formatter.format(new Date(`${date}T00:00:00Z`));
}

function rangeLabel(start, end) {
  return `${dateLabel(start)} – ${dateLabel(end)}`;
}

function channelLabel(key) {
  return CHANNELS.find(channel => channel.key === key)?.label || 'All channels';
}

function loadSavedView() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved && typeof saved.period === 'string' ? normalizeFilters(saved) : null;
  } catch {
    return null;
  }
}

function comparison(current, previous, money = false) {
  const change = current - previous;
  const amount = money ? formatMoney(Math.abs(change)) : Math.abs(change);
  if (!change) return t('No change from previous period');
  return t('{amount} vs. previous period', { amount: `${change > 0 ? '+' : '−'}${amount.toLocaleString(getLocale())}` });
}

function chartCeiling(days) {
  const peak = Math.max(100, ...days.flatMap(day => [day.revenueCents, day.previousRevenueCents]));
  const step = 10 ** Math.floor(Math.log10(peak));
  return Math.ceil(peak / step) * step;
}

function renderChart(root, report, selectedDay) {
  const ceiling = chartCeiling(report.days);
  root.querySelector('[data-sales-axis]').replaceChildren(...[1, 0.5, 0].map(fraction => {
    const label = document.createElement('span');
    label.textContent = compactMoney.format(ceiling * fraction / 100);
    return label;
  }));

  const chart = root.querySelector('[data-sales-chart]');
  const focusedDay = chart.contains(document.activeElement) && document.activeElement.dataset.salesDay;
  chart.innerHTML = report.days.map(day => {
    const date = dateLabel(day.date);
    const description = t('{date}: {current}, previous week {previous}', {
      date, current: formatMoney(day.revenueCents), previous: formatMoney(day.previousRevenueCents),
    });
    return `<button type="button" class="sales-day" data-sales-day="${day.date}" aria-pressed="${day.date === selectedDay}" aria-label="${description}" title="${description}">
      <span class="sales-bars" aria-hidden="true">
        <i class="sales-now-bar" style="height:${100 * day.revenueCents / ceiling}%"></i>
        <i class="sales-prev-bar" style="height:${100 * day.previousRevenueCents / ceiling}%"></i>
      </span>
      <span class="sales-tick">${dateLabel(day.date, weekDay)}<small>${date}</small></span>
    </button>`;
  }).join('');
  if (focusedDay) chart.querySelector(`[data-sales-day="${focusedDay}"]`)?.focus();
}

function renderOrders(tbody, rows) {
  tbody.innerHTML = rows.map(row => `<tr>
    <td><button class="sales-order-link" type="button" data-sales-order="${row.id}" aria-expanded="false" aria-controls="details-${row.id}">${row.id}</button></td>
    <td>${row.customer}</td><td>${dateLabel(row.date)}</td><td>${channelLabel(row.channel)}</td><td>${formatMoney(row.amountCents)}</td>
  </tr>
  <tr id="details-${row.id}" class="sales-detail" hidden><td colspan="5"><dl>
    <div><dt>Item</dt><dd>${row.product}</dd></div><div><dt>Order date</dt><dd>${getLocale() === 'en-US' ? row.date : dateLabel(row.date, longDate)}</dd></div>
    <div><dt>Quantity</dt><dd>${formatNumber(row.quantity)}</dd></div><div><dt>Unit price</dt><dd>${formatMoney(row.unitPriceCents)}</dd></div>
    <div><dt>Order total</dt><dd>${formatMoney(row.amountCents)}</dd></div>
  </dl></td></tr>`).join('') || '<tr><td colspan="5">No orders match this view.</td></tr>';
  localize(tbody);
}

function exportOrders(report) {
  const lines = [
    ['Order ID', 'Date', 'Channel', 'Customer', 'Product', 'Amount (USD)'],
    ...report.rows.map(row => [row.id, row.date, channelLabel(row.channel), row.customer, row.product, (row.amountCents / 100).toFixed(2)]),
  ];
  const csv = lines.map(line => line.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `orders-${report.filters.day || report.start}-${report.filters.channel}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function initSalesReport() {
  const root = document.querySelector('[data-sales-report]');
  if (!root || root.dataset.ready) return;
  const find = name => root.querySelector(`[data-sales-${name}]`);
  const periodSelect = find('period');
  const channelSelect = find('channel');
  const restore = find('restore');
  const clearDay = find('clear-day');
  const status = find('status');
  let saved = loadSavedView();
  let filters = normalizeFilters(new URLSearchParams(location.search));
  let report;

  CHANNELS.forEach(channel => channelSelect.add(new Option(t(channel.label), channel.key)));
  for (const option of periodSelect.options) {
    const week = getReport({ period: option.value });
    option.textContent = `${rangeLabel(week.start, week.end)}, ${formatNumber(week.end.slice(0, 4), { useGrouping: false })}`;
  }

  function render() {
    report = getReport(filters);
    const week = filters.day ? getReport({ ...filters, day: '' }) : report;
    const avg = report.rows.length ? Math.round(report.revenueCents / report.rows.length) : 0;
    const prevAvg = report.previousRows.length ? Math.round(report.previousRevenueCents / report.previousRows.length) : 0;
    periodSelect.value = filters.period;
    channelSelect.value = filters.channel;
    clearDay.hidden = !filters.day;
    if (filters.day) clearDay.textContent = t('Clear {date} filter ×', { date: dateLabel(filters.day) });
    restore.hidden = !saved;
    find('save').title = t(saved ? 'Replace the saved report view on this device' : 'Save these filters on this device');
    root.querySelector('[data-analyst-open]').href = salesUrl('analyst.html', filters);
    find('revenue').textContent = formatMoney(report.revenueCents);
    find('revenue-change').textContent = comparison(report.revenueCents, report.previousRevenueCents, true);
    find('count').textContent = report.rows.length.toLocaleString(getLocale());
    find('count-change').textContent = comparison(report.rows.length, report.previousRows.length);
    find('average').textContent = report.rows.length ? formatMoney(avg) : '—';
    find('average-change').textContent = report.rows.length && report.previousRows.length
      ? comparison(avg, prevAvg, true) : t('Insufficient orders for comparison');
    find('current-label').textContent = rangeLabel(week.start, week.end);
    find('previous-label').textContent = rangeLabel(week.previousStart, week.previousEnd);
    const dates = filters.day ? dateLabel(filters.day) : rangeLabel(report.start, report.end);
    find('description').textContent = `${t(report.rows.length === 1 ? '{count} order' : '{count} orders', {
      count: report.rows.length.toLocaleString(getLocale()),
    })} · ${t(channelLabel(filters.channel))} · ${dates}`;
    renderChart(root, week, filters.day);
    renderOrders(find('rows'), report.rows);
    find('export').disabled = !report.rows.length;
  }

  function revealLinkedOrder() {
    const id = new URLSearchParams(location.search).get('order');
    if (!id) return;
    const button = [...find('rows').querySelectorAll('[data-sales-order]')].find(row => row.dataset.salesOrder === id);
    if (!button) return;
    button.setAttribute('aria-expanded', 'true');
    document.getElementById(button.getAttribute('aria-controls')).hidden = false;
    button.focus({ preventScroll: true });
    button.scrollIntoView?.({ block: 'center', inline: 'nearest' });
  }

  function update(next) {
    filters = normalizeFilters(next);
    const url = salesUrl('sales.html', filters) + location.hash;
    if (new URL(url, location.href).href !== location.href) history.pushState(null, '', url);
    render();
    status.classList.remove('is-visible');
    status.textContent = find('description').textContent;
  }

  periodSelect.addEventListener('change', () => update({ ...filters, period: periodSelect.value, day: '' }));
  channelSelect.addEventListener('change', () => update({ ...filters, channel: channelSelect.value }));
  clearDay.addEventListener('click', () => {
    const day = filters.day;
    update({ ...filters, day: '' });
    root.querySelector(`[data-sales-day="${day}"]`)?.focus();
  });
  find('chart').addEventListener('click', event => {
    const button = event.target.closest('[data-sales-day]');
    if (button) update({ ...filters, day: filters.day === button.dataset.salesDay ? '' : button.dataset.salesDay });
  });
  find('rows').addEventListener('click', event => {
    const button = event.target.closest('[data-sales-order]');
    if (!button) return;
    const detail = document.getElementById(button.getAttribute('aria-controls'));
    detail.hidden = !detail.hidden;
    button.setAttribute('aria-expanded', String(!detail.hidden));
    const url = new URL(location.href);
    if (detail.hidden && url.searchParams.get('order') === button.dataset.salesOrder) {
      url.searchParams.delete('order');
      history.replaceState(history.state, '', url);
    }
  });
  find('save').addEventListener('click', () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(filters));
      saved = filters;
      find('save').title = t('Replace the saved report view on this device');
      restore.hidden = false;
      status.textContent = t('View saved on this device.');
    } catch {
      status.textContent = t('Device storage is unavailable. Bookmark this page to save your filters.');
    }
    status.classList.add('is-visible');
  });
  restore.addEventListener('click', () => update(saved));
  find('export').addEventListener('click', () => exportOrders(report));
  window.addEventListener('popstate', () => {
    filters = normalizeFilters(new URLSearchParams(location.search));
    render();
    revealLinkedOrder();
  });
  render();
  revealLinkedOrder();
  root.dataset.ready = 'true';
}
