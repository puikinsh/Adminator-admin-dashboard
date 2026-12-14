import { t } from './i18n.js';
import { getLocale, formatUsd, formatPercent } from './locale-format.mjs';
import '../../styles/2026/_usage.scss';
import { getPlanSnapshot } from './billing-store.js';
import {
  MODELS, PERIODS, LATEST_DAY, getUsageReport, formatCost, getBudgetSnapshot, saveBudget,
} from './usage-model.js';

const number = new Intl.NumberFormat(getLocale());
const shortDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat(getLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });

function dateLabel(date, format = shortDate) {
  return format.format(new Date(`${date}T00:00:00Z`));
}

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function renderTrend(root, daily) {
  const peak = daily.reduce((largest, day) => day.costMicros > largest.costMicros ? day : largest);
  root.querySelector('[data-usage-peak]').textContent = t('Peak of {amount} on {date}.', { amount: formatCost(peak.costMicros), date: dateLabel(peak.date) });
  const step = 10 ** Math.floor(Math.log10(Math.max(1, peak.costMicros / 2)));
  const ceiling = Math.ceil(peak.costMicros / (2 * step)) * (2 * step) || 1;
  const points = daily.map((day, i) => {
    const x = 400 * i / Math.max(1, daily.length - 1);
    const y = 120 * (1 - day.costMicros / ceiling);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const line = `M${points.join(' L')}`;
  root.querySelector('[data-usage-line]').setAttribute('d', line);
  root.querySelector('[data-usage-area]').setAttribute('d', `${line} L400,120 L0,120 Z`);
  root.querySelector('[data-usage-axis]').replaceChildren(...[ceiling, ceiling / 2, 0].map(value =>
    element('span', formatUsd(value / 1_000_000, { minimumFractionDigits: 0 }))
  ));
  root.querySelector('[data-usage-dates]').replaceChildren(...[daily[0], daily[daily.length - 1]].map(day => element('span', dateLabel(day.date))));
  root.querySelector('[data-usage-days]').replaceChildren(...daily.map(day => {
    const row = document.createElement('tr');
    const date = element('th', dateLabel(day.date, longDate));
    date.scope = 'row';
    row.append(date, element('td', formatCost(day.costMicros)));
    return row;
  }));
}

function renderModels(body, report) {
  const sorted = [...report.byModel].sort((a, b) => b.costMicros - a.costMicros);
  body.replaceChildren(...sorted.map(model => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    const title = document.createElement('span');
    title.className = 'usage-model-name';
    const dot = document.createElement('span');
    dot.className = 'usage-model-dot';
    dot.dataset.tone = String(MODELS.findIndex(item => item.id === model.id));
    dot.setAttribute('aria-hidden', 'true');
    title.append(dot, model.name);
    name.append(title);
    const share = report.totals.costMicros ? 100 * model.costMicros / report.totals.costMicros : 0;
    const shareCell = document.createElement('td');
    const display = document.createElement('span');
    display.className = 'usage-share-value';
    const track = document.createElement('span');
    track.className = 'usage-share-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    fill.style.width = `${share}%`;
    track.append(fill);
    display.append(track, formatPercent(share / 100));
    shareCell.append(display);
    row.append(name, element('td', number.format(model.requests)), element('td', formatCost(model.costMicros)), shareCell);
    return row;
  }));
}

export function initUsage() {
  const root = document.querySelector('[data-usage-page]');
  if (!root || root.dataset.ready) return;
  const find = name => root.querySelector(`[data-usage-${name}]`);
  const period = find('period');
  const model = find('model');
  const edit = find('edit');
  const form = find('budget-form');
  const input = find('budget-input');
  const error = form.querySelector('[role=alert]');
  const feedback = find('budget-feedback');
  period.replaceChildren(...PERIODS.map(item => new Option(item.label, item.id)));
  model.replaceChildren(new Option('All models', 'all'), ...MODELS.map(item => new Option(item.name, item.id)));
  find('as-of').textContent = t('Sample usage through {date} · USD', { date: dateLabel(LATEST_DAY, longDate) });

  function renderReport() {
    const params = new URLSearchParams(location.search);
    const report = getUsageReport({ period: params.get('period'), model: params.get('model') });
    const { totals } = report;
    period.value = report.period;
    model.value = report.model;
    find('cost').textContent = formatCost(totals.costMicros);
    find('range').textContent = `${dateLabel(report.start)} – ${dateLabel(report.end)}`;
    find('requests').textContent = number.format(totals.requests);
    find('average').textContent = totals.requests ? t('{amount} per {count} requests', {
      amount: formatCost(1000 * totals.costMicros / totals.requests), count: number.format(1000),
    }) : t('No requests');
    find('tokens').textContent = number.format(totals.tokens);
    find('token-detail').textContent = t('{input} input · {output} output', {
      input: number.format(totals.inputTokens), output: number.format(totals.outputTokens),
    });
    renderTrend(root, report.daily);
    renderModels(find('models'), report);
    const modelsInView = MODELS.filter(item => report.model === 'all' || report.model === item.id);
    find('rates').replaceChildren(...modelsInView.map(item => {
      const row = document.createElement('tr');
      const name = element('th', item.name);
      name.scope = 'row';
      row.append(name, ...[item.inputRate, item.outputRate].map(rate => element('td', formatCost(rate * 1_000_000))));
      return row;
    }));
    find('announcement').textContent = `${period.selectedOptions[0].text}, ${model.selectedOptions[0].text}. Estimated cost ${formatCost(totals.costMicros)}.`;
  }

  function changeFilters() {
    const url = new URL(location.href);
    url.searchParams.set('period', period.value);
    if (model.value === 'all') url.searchParams.delete('model');
    else url.searchParams.set('model', model.value);
    history.pushState(null, '', url);
    renderReport();
  }

  function renderBudget() {
    const { plan, requests } = getPlanSnapshot();
    find('plan').textContent = t('{name} plan · {used} of {total} requests', {
      name: plan.name, used: number.format(requests), total: number.format(plan.requests),
    });
    const { asOf, spendMicros, budgetCents, percentUsed } = getBudgetSnapshot();
    const limit = budgetCents * 10000;
    const remaining = limit - spendMicros;
    find('budget-month').textContent = `${dateLabel(asOf, monthName)} · ${t('All models')}`;
    find('spend').textContent = formatCost(spendMicros);
    find('limit').textContent = t('of {limit}', { limit: formatCost(limit) });
    find('remaining').textContent = `${formatCost(Math.abs(remaining))} ${t(remaining < 0 ? 'over budget' : 'remaining')}`;
    find('percent').textContent = t('{percent} used', { percent: formatPercent(percentUsed / 100) });
    find('progress').value = Math.min(100, percentUsed);
    find('progress').setAttribute('aria-valuetext', find('percent').textContent);
    form.closest('.usage-budget').classList.toggle('is-over', remaining < 0);
  }

  function toggleEditor(open) {
    edit.setAttribute('aria-expanded', String(open));
    form.hidden = !open;
    input.removeAttribute('aria-invalid');
    error.textContent = '';
    if (open) {
      feedback.textContent = '';
      input.value = (getBudgetSnapshot().budgetCents / 100).toFixed(2);
      input.focus();
    } else {
      edit.focus();
    }
  }

  period.addEventListener('change', changeFilters);
  model.addEventListener('change', changeFilters);
  edit.addEventListener('click', () => toggleEditor(form.hidden));
  find('cancel').addEventListener('click', () => toggleEditor(false));
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      toggleEditor(false);
    }
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      saveBudget(input.value);
      toggleEditor(false);
      feedback.textContent = t('Monthly budget updated.');
    } catch (reason) {
      error.textContent = reason.message;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }
  });
  window.addEventListener('popstate', renderReport);
  window.addEventListener('usage-budget-change', renderBudget);
  window.addEventListener('storage', renderBudget);
  window.addEventListener('pageshow', renderBudget);
  renderReport();
  renderBudget();
  root.dataset.ready = 'true';

  return () => {
    window.removeEventListener('popstate', renderReport);
    window.removeEventListener('usage-budget-change', renderBudget);
    window.removeEventListener('storage', renderBudget);
    window.removeEventListener('pageshow', renderBudget);
  };
}
