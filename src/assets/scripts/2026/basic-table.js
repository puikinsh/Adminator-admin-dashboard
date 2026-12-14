import { t } from './i18n.js';
import { getLocale, formatNumber, formatUsd, formatDate } from './locale-format.mjs';
import '../../styles/2026/_basic-table.scss';

const previewSize = 8;
const collator = new Intl.Collator(getLocale(), { numeric: true, sensitivity: 'base' });

function originalLabel(cell) {
  return cell.querySelector('[data-value]')?.dataset.value ?? cell.textContent.trim();
}

function readOrder(row) {
  const [id, customer, plan, status, date, amount] = row.cells;
  const time = date.querySelector('time');
  const price = amount.querySelector('data');
  if (getLocale() !== 'en-US') {
    time.textContent = formatDate(time.dateTime, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    price.textContent = formatUsd(price.value, { minimumFractionDigits: 0 });
  }
  return {
    row,
    order: id.textContent.trim(),
    customer: customer.textContent.trim(),
    plan: originalLabel(plan),
    status: originalLabel(status),
    date: time.dateTime,
    amount: Number(price.value),
  };
}

function csvCell(value) {
  if (typeof value === 'number') return String(value);
  const text = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function exportOrders(orders) {
  const lines = [
    ['Order', 'Customer', 'Plan', 'Status', 'Date', 'Amount (USD)'],
    ...orders.map(({ order, customer, plan, status, date, amount }) => [order, customer, plan, status, date, amount]),
  ];
  const csv = lines.map(cells => cells.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'monthly-orders-2026-04.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function initOrders(root) {
  const body = root.querySelector('#orders-table tbody');
  const orders = Array.from(body.rows, readOrder);
  const search = root.querySelector('[data-orders-search]');
  const status = root.querySelector('[data-orders-status]');
  const sortButtons = root.querySelectorAll('[data-orders-sort]');
  const reset = root.querySelector('[data-orders-reset]');
  const expand = root.querySelector('[data-orders-expand]');
  const download = root.querySelector('[data-orders-export]');
  const count = root.querySelector('[data-orders-count]');
  const empty = root.querySelector('[data-orders-empty]');
  let sort = 'order';
  let direction = 'descending';
  let expanded = false;
  let results = [];

  function render() {
    const query = search.value.trim().toLowerCase();
    results = orders.filter(record =>
      (!status.value || status.value === record.status) &&
      (record.order.includes(query) || record.customer.toLowerCase().includes(query))
    ).sort((a, b) => {
      const comparison = sort === 'amount' ? a.amount - b.amount : collator.compare(a[sort], b[sort]);
      return direction === 'ascending' ? comparison : -comparison;
    });
    const visible = expanded ? results : results.slice(0, previewSize);
    body.replaceChildren(...visible.map(record => record.row));
    for (const button of sortButtons) {
      if (button.dataset.ordersSort === sort) button.parentElement.setAttribute('aria-sort', direction);
      else button.parentElement.removeAttribute('aria-sort');
    }

    const noun = results.length === 1 ? 'order' : 'orders';
    const qualifier = query || status.value ? 'matching ' : '';
    count.textContent = t(`Showing {visible} of {total} ${qualifier}${noun}`, {
      visible: formatNumber(visible.length), total: formatNumber(results.length),
    });
    empty.hidden = results.length > 0;
    download.disabled = results.length === 0;
    expand.hidden = results.length <= previewSize;
    expand.setAttribute('aria-expanded', String(expanded));
    expand.textContent = t(expanded ? 'Show fewer orders' : 'Show all orders');
    reset.disabled = !search.value && !status.value && sort === 'order' && direction === 'descending' && !expanded;
  }

  function filter() {
    expanded = false;
    render();
  }

  search.addEventListener('input', filter);
  status.addEventListener('change', filter);
  for (const button of sortButtons) {
    button.addEventListener('click', () => {
      const column = button.dataset.ordersSort;
      direction = column === sort && direction === 'ascending' ? 'descending' : 'ascending';
      sort = column;
      render();
    });
  }
  expand.addEventListener('click', () => {
    expanded = !expanded;
    render();
  });
  reset.addEventListener('click', () => {
    search.value = '';
    status.value = '';
    sort = 'order';
    direction = 'descending';
    filter();
    search.focus();
  });
  download.addEventListener('click', () => exportOrders(results));
  render();
}

function initServices(root) {
  const rows = Array.from(root.querySelector('#services-table tbody').rows);
  const attention = root.querySelector('[data-services-attention]');
  const count = root.querySelector('[data-services-count]');
  const healthyRows = rows.filter(row => originalLabel(row.cells[4]) === 'Up');

  function render(filtered) {
    for (const row of healthyRows) row.hidden = filtered;
    attention.setAttribute('aria-pressed', String(filtered));
    count.textContent = filtered
      ? t('Showing {visible} of {total} services', { visible: formatNumber(rows.length - healthyRows.length), total: formatNumber(rows.length) })
      : t('Showing all {total} services', { total: formatNumber(rows.length) });
  }

  attention.addEventListener('click', () => render(attention.getAttribute('aria-pressed') === 'false'));
  render(false);
}

export function initBasicTable() {
  const root = document.querySelector('[data-basic-table]');
  if (!root || root.dataset.ready === 'true') return;
  initOrders(root);
  initServices(root);
  root.dataset.ready = 'true';
}
