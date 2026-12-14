import { localize, t } from './i18n.js';
import { getLocale, formatNumber, formatPercent } from './locale-format.mjs';
import { STAGES } from './project-records.js';

const pageSize = 5;
const dollars = new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'USD' });
const dates = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeZone: 'UTC' });
const money = cents => dollars.format(cents / 100);
const date = value => value ? dates.format(new Date(value)) : t('No date');
const title = text => text.charAt(0).toUpperCase() + text.slice(1);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function identity(heading, detail) {
  const block = element('div');
  block.append(element('strong', heading), element('small', detail));
  return block;
}

function badge(value) {
  const tone = { active: 'green', pending: 'amber', suspended: 'rose', doing: 'blue', review: 'amber', done: 'green' };
  return element('span', t(STAGES[value] || title(value)), `rv-badge rv-${tone[value] || 'muted'}`);
}

// Only translate the built-in channel labels. Keep custom API fields as supplied.
function channelName(value) {
  return ['Online store', 'Retail', 'Partners'].includes(value) ? t(value) : value;
}

const views = {
  orders: {
    name: 'Orders', filter: 'channel',
    headings: ['Customer', 'Product', 'Date', 'Channel', 'Amount'],
    cells: row => [identity(row.customer, row.id), row.product, date(row.date), channelName(row.channel), money(row.amountCents)],
    csv: ['id', 'customer', 'product', 'date', 'channel', 'amountCents'],
    formatted: row => [date(row.date), money(row.amountCents), channelName(row.channel)],
    metrics: salesMetrics,
  },
  tasks: {
    name: 'Tasks', filter: 'stage',
    headings: ['Task', 'Assignee', 'Due date', 'Stage'],
    cells: row => [identity(row.title, row.project), row.assignee || t('Unassigned'), date(row.dueDate), badge(row.stage)],
    csv: ['id', 'title', 'project', 'assignee', 'dueDate', 'stage'],
    formatted: row => [date(row.dueDate), t(STAGES[row.stage])],
    metrics: rows => [
      ['To do', rows.filter(row => row.stage === 'todo').length],
      ['In progress or review', rows.filter(row => ['doing', 'review'].includes(row.stage)).length],
      ['Done', rows.filter(row => row.stage === 'done').length],
    ],
  },
  members: {
    name: 'Members', filter: 'status',
    headings: ['Member', 'Department', 'Role', 'Status'],
    cells: row => [identity(row.name, row.email), row.department || t('No department'), t(title(row.role)), badge(row.status)],
    formatted: row => [t(title(row.role)), t(title(row.status))],
    csv: ['id', 'name', 'email', 'department', 'role', 'status'],
    metrics: rows => ['active', 'pending', 'suspended'].map(status => [
      title(status), rows.filter(row => row.status === status).length,
    ]),
  },
};

// Aggregate the entire filtered result. The mini charts show the latest ten sales days.
function salesMetrics(rows) {
  const days = new Map();
  let total = 0;
  for (const { date, amountCents } of rows) {
    total += amountCents;
    const day = days.get(date) || { amount: 0, count: 0 };
    day.count++;
    day.amount += amountCents;
    days.set(date, day);
  }
  const recent = [...days.keys()].sort().slice(-10);
  const average = day => day.amount / day.count;
  const series = (value, format) => recent.map(key => {
    const number = value(days.get(key));
    return { number, label: `${date(key)} · ${format(number)}` };
  });
  return [
    ['Revenue', money(total), series(day => day.amount, money)],
    ['Orders', rows.length, series(day => day.count, formatNumber)],
    ['Average order', rows.length ? money(total / rows.length) : '—', series(average, money)],
  ];
}

function metric([label, value, series], count) {
  const card = element('div', undefined, 'card rv-metric');
  const text = element('div');
  text.append(element('span', t(label)), element('strong', typeof value === 'number' ? formatNumber(value) : value));
  card.append(text);
  if (!count) return card;
  if (series) {
    const bars = element('div', undefined, 'rv-bars');
    bars.setAttribute('aria-hidden', 'true');
    const peak = Math.max(1, ...series.map(point => point.number));
    for (const point of series) {
      const bar = element('i');
      bar.style.height = `${100 * point.number / peak}%`;
      bar.title = point.label;
      bars.append(bar);
    }
    card.append(bars);
  } else {
    const percentage = formatPercent(value / count, { maximumFractionDigits: 0 });
    const ring = element('span', percentage, 'rv-ring');
    ring.style.setProperty('--share', `${Math.round(value * 100 / count)}%`);
    card.append(ring);
  }
  return card;
}

function csvCell(value) {
  if (typeof value === 'number') return String(value);
  const text = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function download(resource, rows) {
  const keys = views[resource].csv;
  const lines = rows.map(row => keys.map(key => csvCell(row[key])).join(','));
  const csv = [keys.join(','), ...lines].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = `${resource}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function tableRow(view, row) {
  const tr = element('tr');
  // Keep the table semantics when narrow screens switch to grid rows.
  tr.setAttribute('role', 'row');
  for (const value of view.cells(row)) {
    const cell = element('td');
    cell.setAttribute('role', 'cell');
    cell.append(value);
    tr.append(cell);
  }
  return tr;
}

export function renderResourceView(host, { resource, rows, canExport }) {
  const view = views[resource];
  const name = view.name.toLowerCase();
  const root = element('div', undefined, 'resource-view');
  root.dataset.resourceView = resource;
  root.innerHTML = `
    <div class="rv-summary" role="group" aria-label="Metrics for matching ${name}"></div>
    <div class="card rv-panel">
      <div class="rv-toolbar">
        <h2 class="card-title">${view.name}</h2>
        <label class="rv-search">
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input class="input" type="search" aria-label="Search ${name}" placeholder="Search ${name}" data-resource-search>
        </label>
        <select class="select" aria-label="Filter by ${view.filter}" data-resource-filter>
          <option value="">All ${view.filter === 'status' ? 'statuses' : `${view.filter}s`}</option>
        </select>
        ${canExport ? `<button type="button" class="btn btn--ghost" data-resource-export>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Export CSV
        </button>` : ''}
      </div>
      <table class="table" role="table" aria-label="${view.name}">
        <thead role="rowgroup"><tr role="row">${view.headings.map(heading => `<th scope="col" role="columnheader">${heading}</th>`).join('')}</tr></thead>
        <tbody role="rowgroup"></tbody>
      </table>
      <p class="rv-empty" hidden>No matching ${name}. <button type="button" class="card-action" data-resource-clear>Clear filters</button></p>
      <div class="rv-pager">
        <span role="status" data-resource-count></span>
        <button type="button" aria-label="Previous ${name}" data-resource-prev><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>
        <button type="button" aria-label="Next ${name}" data-resource-next><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>
      </div>
    </div>`;
  localize(root);
  const find = key => root.querySelector(`[data-resource-${key}]`);
  const search = find('search');
  const filter = find('filter');
  const exportButton = find('export');
  const label = value => view.filter === 'channel' ? channelName(value) : t(STAGES[value] || title(value));
  for (const value of new Set(rows.map(row => row[view.filter]))) {
    filter.append(new Option(label(value), value));
  }
  let matches;
  let page;

  function show(index) {
    page = index;
    const start = index * pageSize;
    const visible = matches.slice(start, start + pageSize);
    root.querySelector('tbody').replaceChildren(...visible.map(row => tableRow(view, row)));
    const total = formatNumber(matches.length);
    const count = visible.length ? t('{first}–{last} of {total}', {
      first: formatNumber(start + 1), last: formatNumber(start + visible.length), total,
    }) : total;
    find('count').textContent = t(`{count} ${matches.length === 1 ? name.slice(0, -1) : name}`, { count });
    find('prev').disabled = page === 0;
    find('next').disabled = start + pageSize >= matches.length;
  }

  function update() {
    const query = search.value.toLowerCase().trim();
    matches = rows.filter(row => {
      if (filter.value && filter.value !== row[view.filter]) return false;
      if (!query) return true;
      return view.csv.some(key => String(row[key]).toLowerCase().includes(query))
        || view.formatted?.(row).some(value => value.toLowerCase().includes(query));
    });
    root.querySelector('.rv-summary').replaceChildren(...view.metrics(matches).map(item => metric(item, matches.length)));
    root.querySelector('.rv-empty').hidden = matches.length > 0;
    if (exportButton) exportButton.disabled = matches.length === 0;
    show(0);
  }

  search.addEventListener('input', update);
  filter.addEventListener('change', update);
  find('prev').addEventListener('click', () => show(page - 1));
  find('next').addEventListener('click', () => show(page + 1));
  find('clear').addEventListener('click', () => {
    search.value = filter.value = '';
    update();
    search.focus();
  });
  exportButton?.addEventListener('click', () => download(resource, matches));
  update();
  host.replaceChildren(root);
}
