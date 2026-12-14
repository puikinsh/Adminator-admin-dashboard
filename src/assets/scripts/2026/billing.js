import { t } from './i18n.js';
import { formatNumber as count, formatUsd, formatPercent } from './locale-format.mjs';
import '../../styles/2026/_billing.scss';
import {
  AS_OF, BILLING_KEY, PLANS, changePlan, changeQuote, dateLabel, money, planBlocker,
  planFor, planPrice, readBilling, readUsage, setCancellation,
} from './billing-store.js';
import { downloadInvoice } from './billing-invoice.js';
import { readWorkspace, subscribeWorkspace } from './workspace-store.js';

const pageSize = 6;
const rate = cents => formatUsd(cents / 100, { minimumFractionDigits: 0 });
const period = cycle => t(cycle === 'annual' ? '/ year' : '/ month');
const description = item => `${planFor(item.planId).name} · ${t(item.cycle === 'annual' ? 'Annual' : 'Monthly')}`;

function renderLimit(card, used, limit, label) {
  const ratio = used / limit * 100;
  const remaining = limit - used;
  card.querySelector('.billing-value strong').textContent = count(used);
  card.querySelector('.billing-value span').textContent = `/ ${count(limit)}`;
  card.querySelector('p').textContent = remaining < 0
    ? t('{count} over the limit', { count: count(-remaining) })
    : `${count(remaining)} ${t(label)}`;
  card.querySelector('.billing-ring strong').textContent = formatPercent(used / limit, { maximumFractionDigits: 0 });
  card.querySelector('circle:last-child').setAttribute('stroke-dasharray', `${Math.min(ratio, 100)} 100`);
  card.classList.toggle('is-full', remaining <= 0);
}

function invoiceRoute(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set('invoice', id);
  else url.searchParams.delete('invoice');
  history.replaceState(history.state, '', url);
}

function charges(item, totalLabel, amount) {
  return [
    ['Plan price', money(item.priceCents)],
    ['Credit applied', item.creditCents ? `−${money(Math.min(item.creditCents, item.priceCents))}` : null],
    ['Credit carried forward', item.balanceCents ? money(item.balanceCents) : null],
    [totalLabel, money(amount)],
  ];
}

function setupDialog(find, onSave) {
  const dialog = find('dialog');
  const error = dialog.querySelector('[role="alert"]');
  const cycles = dialog.querySelectorAll('[data-billing-cycle]');
  const back = find('back');
  const confirm = find('confirm');
  let original;
  let cycle;
  let saveChanges;

  function show(view, title, note, rows = [], action = '') {
    dialog.dataset.view = view;
    find('title').textContent = t(title);
    find('note').textContent = t(note);
    find('compare').hidden = view !== 'plans';
    const details = find('details');
    details.hidden = !rows.length;
    details.replaceChildren();
    for (const [label, value] of rows) {
      if (value === null) continue;
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = t(label);
      detail.textContent = value;
      details.append(term, detail);
    }
    error.textContent = '';
    back.hidden = !action;
    back.textContent = t(view === 'review' ? 'Back' : 'Go back');
    confirm.hidden = !action;
    confirm.textContent = t(action);
    find('save').hidden = view !== 'invoice';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    find('title').focus({ preventScroll: true });
  }

  function review(plan) {
    const quote = changeQuote(original, plan.id, cycle);
    show('review', 'Review plan change', 'This demo credits unused time and any existing balance. No real payment will be taken.', [
      [t('Current plan'), description(original)],
      ['New plan', description({ planId: plan.id, cycle })],
      ['Starts', dateLabel(AS_OF)],
      ['Renews', dateLabel(quote.renewal)],
      ...charges(quote, 'Due now (USD)', quote.totalCents),
    ], 'Confirm change');
    saveChanges = () => changePlan(original, plan.id, cycle);
  }

  function renderChoices() {
    const usage = readUsage();
    cycles.forEach(button => button.setAttribute('aria-pressed', button.dataset.billingCycle === cycle));
    find('choices').replaceChildren(...PLANS.map(plan => {
      const current = original.planId === plan.id && original.cycle === cycle;
      const blocker = planBlocker(plan.id, usage);
      const option = find('option').content.firstElementChild.cloneNode(true);
      option.classList.toggle('is-current', current);
      option.querySelector('h3').textContent = plan.name;
      option.querySelector('strong').textContent = rate(planPrice(plan.id, cycle));
      option.querySelector('span').textContent = period(cycle);
      option.querySelector('li').textContent = t('{count} active seats', { count: count(plan.seats) });
      option.querySelector('li:last-child').textContent = t('{count} AI requests per month', { count: count(plan.requests) });
      option.querySelector('p').textContent = blocker;
      const choose = option.querySelector('button');
      choose.dataset.billingChoose = plan.id;
      choose.disabled = current || Boolean(blocker);
      choose.classList.add(choose.disabled ? 'btn--ghost' : 'btn--primary');
      choose.textContent = current ? t('Current plan') : blocker ? t('Over limit') : t('Choose {name}', { name: plan.name });
      choose.addEventListener('click', () => review(plan));
      return option;
    }));
  }

  function compare() {
    renderChoices();
    show('plans', 'Change plan', 'All prices are in USD. Review the cost before you confirm.');
  }

  function renewal() {
    original = readBilling();
    const resume = original.cancelAtEnd;
    const plan = planFor(original.planId).name;
    const due = Math.max(0, planPrice(original.planId, original.cycle) - original.balanceCents);
    const note = resume
      ? `Your ${plan} plan will renew for ${money(due)} on ${dateLabel(original.renewal)}. No real charges will be made.`
      : `Your workspace keeps the ${plan} plan until ${dateLabel(original.renewal)}. You can resume before then. This only changes your local demo.`;
    show('renewal', resume ? 'Resume subscription?' : 'Cancel subscription?', note, [], resume ? 'Confirm renewal' : 'Confirm cancellation');
    saveChanges = () => setCancellation(original, !resume);
  }

  function invoice(item) {
    invoiceRoute(item.id);
    show('invoice', item.id, 'Download a printable HTML invoice. Open it in your browser to print or save as PDF.', [
      ['Workspace', item.workspace],
      ['Plan', description(item)],
      ['Issued', dateLabel(item.date)],
      ['Period ends', dateLabel(item.renewal)],
      ...charges(item, 'Paid (USD)', item.amountCents),
    ]);
    find('save').onclick = () => downloadInvoice(item);
  }

  cycles.forEach(button => button.addEventListener('click', () => {
    cycle = button.dataset.billingCycle;
    renderChoices();
  }));
  find('change').addEventListener('click', () => {
    original = readBilling();
    cycle = original.cycle;
    compare();
  });
  find('cancel').addEventListener('click', renewal);
  find('resume').addEventListener('click', renewal);
  find('close').addEventListener('click', () => dialog.close());
  back.addEventListener('click', () => {
    if (dialog.dataset.view === 'review') compare();
    else dialog.close();
  });
  confirm.addEventListener('click', () => {
    if (!dialog.open || confirm.hidden) return;
    let saved;
    try {
      saved = saveChanges();
    } catch (reason) {
      error.textContent = reason.message;
      return;
    }
    dialog.close();
    onSave(saved, dialog.dataset.view === 'review');
  });
  dialog.addEventListener('close', () => {
    if (dialog.dataset.view === 'invoice') invoiceRoute(null);
  });
  return { invoice, renderChoices };
}

export function initBilling() {
  const root = document.querySelector('[data-billing-page]');
  if (!root || root.dataset.ready) return;
  const find = key => root.querySelector(`[data-billing-${key}]`);
  const year = find('year');
  const search = find('search');
  const notice = find('notice');
  let state = readBilling();
  let page = 0;

  function summary() {
    const plan = planFor(state.planId);
    const cost = planPrice(plan.id, state.cycle);
    const ending = state.cancelAtEnd;
    const usage = readUsage();
    find('workspace').textContent = readWorkspace().settings.name;
    find('date').textContent = dateLabel(AS_OF);
    find('plan').textContent = plan.name;
    find('status').textContent = t(ending ? 'Ending' : 'Active');
    find('status').classList.toggle('is-ending', ending);
    find('price').textContent = rate(cost);
    find('period').textContent = period(state.cycle);
    const when = dateLabel(state.renewal);
    const due = money(Math.max(0, cost - state.balanceCents));
    find('renewal').textContent = ending ? t('Ends {date}', { date: when }) : state.balanceCents ? t('{amount} due {date}', { amount: due, date: when }) : t('Renews {date}', { date: when });
    find('credit').hidden = !state.balanceCents;
    find('credit').textContent = t('{amount} credit available', { amount: money(state.balanceCents) });
    find('change').hidden = find('cancel').hidden = ending;
    find('resume').hidden = find('paused').hidden = !ending;
    renderLimit(find('seats'), usage.seats, plan.seats, 'available');
    renderLimit(find('requests'), usage.requests, plan.requests, 'left this month');
  }

  function invoiceRow(item) {
    const row = find('row').content.firstElementChild.cloneNode(true);
    const button = row.querySelector('[data-billing-invoice]');
    button.dataset.billingInvoice = item.id;
    button.querySelector('span').textContent = item.id;
    button.setAttribute('aria-label', `View invoice ${item.id}`);
    button.addEventListener('click', () => dialog.invoice(item));
    row.querySelector('.billing-issued').textContent = dateLabel(item.date);
    row.querySelector('.billing-description').textContent = description(item);
    row.querySelector('.cell-price').textContent = money(item.amountCents);
    const download = row.querySelector('[data-billing-download]');
    download.dataset.billingDownload = item.id;
    download.title = `Download ${item.id} (HTML)`;
    download.setAttribute('aria-label', download.title);
    download.addEventListener('click', () => downloadInvoice(item));
    return row;
  }

  function renderHistory(nextPage = 0) {
    const query = search.value.toLowerCase().trim();
    const matches = state.invoices.filter(item => item.date.startsWith(year.value) &&
      [item.id, description(item), dateLabel(item.date), money(item.amountCents), item.workspace]
        .some(value => value.toLowerCase().includes(query)));
    page = Math.max(0, Math.min(nextPage, Math.ceil(matches.length / pageSize) - 1));
    const first = page * pageSize;
    const rows = matches.slice(first, first + pageSize);
    find('rows').replaceChildren(...rows.map(invoiceRow));
    find('empty').hidden = Boolean(rows.length);
    find('count').textContent = rows.length
      ? t('{first}–{last} of {total} invoices', { first: count(first + 1), last: count(first + rows.length), total: count(matches.length) })
      : t('0 invoices');
    find('prev').disabled = !page;
    find('next').disabled = first + pageSize >= matches.length;
  }

  function refresh() {
    const selected = year.value;
    const years = new Set(state.invoices.map(item => item.date.slice(0, 4)));
    year.replaceChildren(new Option('All years', ''), ...Array.from(years, value => new Option(value, value)));
    if (years.has(selected)) year.value = selected;
    summary();
    renderHistory(page);
  }

  const dialog = setupDialog(find, (saved, changedPlan) => {
    state = saved;
    if (changedPlan) {
      page = 0;
      search.value = year.value = '';
      notice.textContent = `${description(state)} saved. Invoice ${state.invoices[0].id} is ready.`;
    } else {
      notice.textContent = state.cancelAtEnd ? 'Cancellation scheduled. You can resume before your plan ends.' : 'Subscription resumed.';
    }
    refresh();
    find(state.cancelAtEnd ? 'resume' : 'change').focus();
  });
  search.addEventListener('input', () => renderHistory());
  year.addEventListener('change', () => renderHistory());
  find('prev').addEventListener('click', () => renderHistory(page - 1));
  find('next').addEventListener('click', () => renderHistory(page + 1));
  find('clear').addEventListener('click', () => {
    year.value = search.value = '';
    renderHistory();
    search.focus();
  });
  function sync(event) {
    if (event.key && event.key !== BILLING_KEY) return;
    state = readBilling();
    notice.textContent = 'Billing updated in another tab.';
    refresh();
  }
  window.addEventListener('storage', sync);
  const unsubscribe = subscribeWorkspace(() => {
    summary();
    if (find('dialog').open && find('dialog').dataset.view === 'plans') dialog.renderChoices();
  });
  refresh();
  const id = new URLSearchParams(location.search).get('invoice');
  if (id !== null) {
    const item = state.invoices.find(invoice => invoice.id === id);
    if (item) dialog.invoice(item);
    else {
      invoiceRoute(null);
      notice.textContent = 'This invoice is unavailable in this browser.';
    }
  }
  root.dataset.ready = 'true';
  return () => {
    unsubscribe();
    window.removeEventListener('storage', sync);
  };
}
