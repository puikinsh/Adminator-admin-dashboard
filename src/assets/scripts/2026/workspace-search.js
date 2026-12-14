import { conversationUrl, readConversations } from './analyst-store.js';
import { money, planFor, readBilling } from './billing-store.js';
import { CATEGORIES, readEvents } from './calendar-store.js';
import { chatHref } from './chat-members.js';
import { readChats } from './chat-store.js';
import { readMail } from './mail-store.js';
import { readProjects, STAGES } from './project-records.js';
import { CHANNELS, formatMoney, getReport } from './sales-data.mjs';
import { readTasks, taskAssigneeName } from './task-store.js';
import { readWorkspace } from './workspace-store.js';

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// Only these two weeks have a selectable report. Older orders exist for comparisons.
const orders = ['week', 'prior'].flatMap(period => getReport({ period }).rows.map(order => {
  const params = new URLSearchParams();
  if (period === 'prior') params.set('period', period);
  params.set('order', order.id);
  const channel = CHANNELS.find(item => item.key === order.channel).label;
  return {
    id: order.id, label: `${order.id} · ${order.customer}`, href: `sales.html?${params}`,
    detail: [order.product, formatMoney(order.amountCents), channel, order.date].join(' · '),
  };
}));

function excerpt(text, term) {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= 96) return line;
  const start = Math.max(0, line.toLowerCase().indexOf(term) - 24);
  return (start ? '…' : '') + line.slice(start, start + 94) + (line.length > start + 94 ? '…' : '');
}

// Read live stores on each search. Only include fields the destination displays,
// never drafts, access history, account data or arbitrary browser storage.
export function searchWorkspace(query) {
  const phrase = typeof query === 'string' ? normalize(query) : '';
  if (phrase.length < 2) return [];
  const terms = phrase.split(' ');
  const groups = new Map();

  function add(group, { label, detail, href, id = '', keywords = '', messages = [] }) {
    const title = normalize(label);
    const fields = `${title} ${normalize(detail)} ${normalize(keywords)}`;
    const missing = terms.filter(term => !fields.includes(term));
    let rank = 0;
    if (missing.length) {
      // Match within one message and show the relevant excerpt, even for an old reply.
      const message = messages.find(text => {
        const body = normalize(text);
        return missing.every(term => body.includes(term));
      });
      if (!message) return;
      detail = excerpt(message, missing[0]);
      rank = 4;
    } else if (title !== phrase && normalize(id) !== phrase) {
      if (title.startsWith(phrase)) rank = 1;
      else if (title.includes(phrase)) rank = 2;
      else rank = 3;
    }
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({ rank, result: { group, label, detail, href } });
  }

  const { members } = readWorkspace();
  for (const member of members) {
    add('Members', {
      id: member.id, label: member.name, detail: [member.department, member.email].filter(Boolean).join(' · '),
      keywords: `${member.id} ${member.role} ${member.status}`, href: `workspace.html#member-${member.id}`,
    });
  }
  for (const thread of readChats()) {
    if (!thread.messages.length) continue;
    add('Chat', {
      label: thread.name, detail: thread.group, href: chatHref(thread.id),
      messages: thread.messages.map(message => message.body),
    });
  }
  for (const thread of readMail().threads) {
    const first = thread.messages[0];
    const folder = thread.archived ? 'archive' : first.outgoing ? 'sent' : 'inbox';
    const contact = first.outgoing ? first.to : first.fromName;
    add('Mail', {
      label: thread.subject || '(No subject)', detail: contact, keywords: thread.labels.join(' '),
      href: `email.html?${new URLSearchParams({ folder, thread: thread.id })}`,
      messages: thread.messages.map(message => {
        const sender = message.outgoing ? message.to : `${message.fromName} ${message.fromEmail}`;
        return `${sender} · ${message.body}`;
      }),
    });
  }
  const projects = new Map(readProjects().map(item => [item.id, item.name]));
  for (const [id, label] of projects) {
    add('Projects', { label, detail: 'Project board', href: `projects.html?project=${id}` });
  }
  for (const task of readTasks()) {
    const project = projects.get(task.projectId);
    const status = project ? `${project} · ${STAGES[task.stage]}` : task.completed ? 'Completed' : 'Due';
    add('Tasks', {
      label: task.title, detail: `${status} · ${task.dueDate} · ${taskAssigneeName(task.assigneeId, members)}`,
      keywords: task.milestone ? 'milestone' : '',
      href: project ? `projects.html?project=${task.projectId}&task=${task.id}` : `calendar.html?task=${task.id}`,
    });
  }
  for (const event of readEvents()) {
    add('Events', {
      label: event.title, detail: `${event.start.replace('T', ' ')} · ${CATEGORIES[event.category]}`,
      href: `calendar.html?event=${event.id}`,
    });
  }
  for (const chat of readConversations()) {
    add('Analyst', {
      label: chat.name, detail: 'AI sales analyst', href: conversationUrl(chat),
      messages: chat.turns.map(turn => turn.question),
    });
  }
  for (const invoice of readBilling().invoices) {
    const { id, date, planId, cycle, amountCents } = invoice;
    add('Invoices', {
      id, label: id, detail: [planFor(planId).name, cycle, date, money(amountCents)].join(' · '),
      keywords: 'billing invoice', href: `billing.html?invoice=${encodeURIComponent(id)}`,
    });
  }
  for (const order of orders) add('Orders', order);

  // Keep related results together but lead with the strongest match across groups.
  const byRank = (a, b) => a.rank - b.rank;
  return [...groups.values()].map(group => group.sort(byRank).slice(0, 4))
    .sort((a, b) => byRank(a[0], b[0])).flatMap(group => group.map(hit => hit.result));
}
