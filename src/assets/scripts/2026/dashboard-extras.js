import { listMail, readMail } from './mail-store.js';
import { getBudgetSnapshot, formatCost } from './usage-model.js';

function node(tag, value) {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
}

function renderBudget(card) {
  const snapshot = getBudgetSnapshot();
  const amount = node('strong', formatCost(snapshot.spendMicros));
  const limit = node('span', ` of ${formatCost(snapshot.budgetCents * 10000)} budget`);
  const bar = document.createElement('progress');
  bar.max = 100;
  bar.value = Math.min(100, snapshot.percentUsed);
  bar.setAttribute('aria-label', 'Monthly budget used');
  const percent = snapshot.percentUsed.toLocaleString('en-US', { maximumFractionDigits: 1 });
  const date = new Date(`${snapshot.asOf}T00:00Z`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  const label = node('p', `${percent}% used · ${snapshot.requests.toLocaleString('en-US')} requests`);
  const asOf = node('small', `Sample usage through ${date}`);
  card.querySelector('[data-budget-summary]').replaceChildren(amount, limit, bar, label, asOf);
}

function renderInbox(card) {
  const list = card.querySelector('[data-unread-list]');
  const unread = listMail(readMail()).filter(row => row.unread);
  const links = unread.slice(0, 3).map(thread => {
    const link = document.createElement('a');
    link.href = `email.html?thread=${encodeURIComponent(thread.threadId)}`;
    link.append(node('strong', thread.name), node('span', thread.subject));
    return link;
  });
  list.replaceChildren(...links);
  if (!links.length) list.append(node('p', 'You’re all caught up.'));
}

export function renderExtras(budget, inbox) {
  if (!budget.hidden) renderBudget(budget);
  if (!inbox.hidden) renderInbox(inbox);
}
