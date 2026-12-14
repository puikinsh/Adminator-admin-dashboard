import { formatNumber } from './locale-format.mjs';
import { localize, t } from './i18n.js';
import '../../styles/2026/_analyst.scss';
import { CHANNELS, formatMoney, getReport, salesUrl } from './sales-data.mjs';
import { followUps, localAnswer, questions, revenueAnswer, serverAnswer } from './analyst-answers.js';
import { conversationUrl, newConversation, openLibrary } from './analyst-store.js';
import { chatDialog, labelDate, periodLabel, renderChats, reportTitle } from './analyst-chats.js';

const spark = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/></svg>';

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function comparison(report) {
  const chart = element('figure', 'analyst-comparison');
  const legend = element('figcaption', 'analyst-legend');
  const days = element('div', 'analyst-days');
  const max = Math.max(...report.days.flatMap(day => [day.revenueCents, day.previousRevenueCents]), 1);
  legend.append(element('span', '', t('Selected {total}', { total: formatMoney(report.revenueCents) })),
    element('span', '', t('Previous {total}', { total: formatMoney(report.previousRevenueCents) })));
  for (const day of report.days) {
    const label = labelDate(day.date);
    const link = element('a', 'analyst-day');
    link.href = `${salesUrl('sales.html', { ...report.filters, day: day.date })}#orders`;
    link.title = t('{date}: {current} vs. {previous} on {priorDate}', {
      date: label, current: formatMoney(day.revenueCents), previous: formatMoney(day.previousRevenueCents), priorDate: labelDate(day.previousDate),
    });
    link.setAttribute('aria-label', t('View orders for {details}', { details: link.title }));
    const bars = element('span', 'analyst-bars');
    for (const value of [day.revenueCents, day.previousRevenueCents]) {
      const bar = document.createElement('i');
      bar.style.height = `${100 * value / max}%`;
      bars.append(bar);
    }
    link.append(bars, element('span', '', label));
    days.append(link);
  }
  chart.append(days, legend);
  return chart;
}

function renderAnswer(card, answer, report) {
  if (answer.filters) report = getReport(answer.filters);
  card.replaceChildren(element('h3', 'analyst-answer-title', t(answer.title)), element('p', '', answer.text));
  if (answer.showChart) card.append(comparison(report));
  if (answer.hasEvidence) {
    const evidence = answer.channel ? getReport({ ...report.filters, channel: answer.channel }) : report;
    const order = evidence.rows.find(row => row.id === answer.orderId);
    const url = salesUrl('sales.html', evidence.filters);
    const link = element('a', 'analyst-source', order ? t('View order {id} →', { id: order.id }) : t('View contributing orders ({count}) →', { count: formatNumber(evidence.rows.length) }));
    link.href = order ? `${url}${url.includes('?') ? '&' : '?'}order=${order.id}` : `${url}#orders`;
    link.dataset.analystOrders = '';
    card.append(link);
  }
  card.dataset.analystAnswer = '';
}

function addContext(aside, report) {
  aside.replaceChildren();
  const { filters } = report;
  const day = report.days.find(point => point.date === filters.day);
  const range = day ? labelDate(day.date) : periodLabel(report.start, report.end);
  const previous = day ? labelDate(day.previousDate) : periodLabel(report.previousStart, report.previousEnd);
  const channel = CHANNELS.find(item => item.key === filters.channel);
  const details = element('dl', 'analyst-details');
  for (const [label, value] of [['Selected period', range], ['Compared with', previous], ['Channel', channel?.label || 'All channels'], ['Orders', formatNumber(report.rows.length)], ['Revenue', formatMoney(report.revenueCents)]]) {
    details.append(element('dt', '', t(label)), element('dd', '', label === 'Channel' ? t(value) : value));
  }
  const link = element('a', 'card-action', t('Open sales report →'));
  link.href = salesUrl('sales.html', filters);
  aside.append(element('h2', 'card-title', t('Report context')), details, link);
  return `${range} · ${t(channel?.label || 'All channels')}`;
}

function mount(host, params, inPanel = false) {
  const library = openLibrary(params, inPanel);
  // Only untouched demo conversations use seed ranks instead of timestamps.
  for (const item of library.chats) {
    if (item.updated >= 1 && item.updated <= 3) item.name = t(item.name);
  }
  const endpoint = document.querySelector('meta[name="adminator-analyst-endpoint"]')?.content.trim();
  const fallback = () => {
    const { filters } = getReport(params);
    const chat = newConversation(reportTitle(filters), filters);
    library.chats.unshift(chat);
    return chat;
  };
  let chat = library.active || fallback();
  let report;
  let pending = null;
  let disposed = false;
  host.innerHTML = `
    <div class="analyst-layout">
      <section class="analyst-library" id="analyst-library" aria-label="Conversations" ${inPanel ? 'hidden' : ''}>
        <div><h2 class="card-title">Conversations</h2><span data-chat-count></span></div>
        <div data-chat-list></div>
      </section>
      <section class="analyst-thread" aria-label="Sales conversation">
        <header class="analyst-heading">
          <span class="analyst-mark">${spark}</span>
          <div class="analyst-title">
            <div><h2 class="card-title" tabindex="-1" data-chat-title></h2>
              <button type="button" class="icon-btn" data-edit-chat aria-label="Edit chat" title="Edit chat" ${inPanel ? 'hidden' : ''}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15z"/></svg>
              </button>
            </div>
            <p data-analyst-period></p>
          </div>
          <span class="analyst-mode"></span>
        </header>
        <div class="analyst-history" role="region" aria-label="Conversation history" tabindex="0"></div>
        <form class="analyst-composer">
          <div class="analyst-prompts" aria-label="Suggested questions"></div>
          <div class="analyst-input-row">
            <textarea data-analyst-question rows="2" maxlength="1600" aria-label="Question about this sales report" placeholder="Ask about this sales report…"></textarea>
            <button type="submit" class="btn btn--primary" data-analyst-send>Send</button>
            <button type="button" class="btn btn--ghost" data-analyst-stop hidden>Stop</button>
          </div>
          <div class="analyst-feedback"><span data-draft-state></span><span class="analyst-sr" role="status"></span></div>
        </form>
      </section>
      <aside class="analyst-context" aria-label="Report context" ${inPanel ? 'hidden' : ''}></aside>
    </div>`;
  const history = host.querySelector('.analyst-history');
  // Keep the latest reply in view after reflow, unless the reader scrolled up.
  let pinned = true;
  let bottom = 0;
  function followLatest() {
    pinned = true;
    bottom = history.scrollHeight - history.clientHeight;
    history.scrollTop = bottom;
  }
  history.addEventListener('scroll', () => {
    // When the line wrapping changes the browser may adjust scrollTop before resize.
    if (bottom === history.scrollHeight - history.clientHeight) pinned = bottom - history.scrollTop < 8;
  });
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    bottom = history.scrollHeight - history.clientHeight;
    if (pinned && chat.turns.length) history.scrollTop = bottom;
  });
  resize?.observe(history);

  const composer = host.querySelector('form');
  const input = host.querySelector('textarea');
  const send = host.querySelector('[data-analyst-send]');
  const stop = host.querySelector('[data-analyst-stop]');
  localize(host);
  const prompts = host.querySelector('.analyst-prompts');
  const status = host.querySelector('[role="status"]');
  const context = host.querySelector('.analyst-context');
  const list = host.querySelector('[data-chat-list]');
  const edit = host.querySelector('[data-edit-chat]');
  const draft = host.querySelector('[data-draft-state]');
  const expand = host.closest('dialog')?.querySelector('[data-analyst-expand]');
  const toolbar = inPanel ? null : document.querySelector('[data-analyst-actions]');
  const toggle = toolbar?.querySelector('[data-toggle-chats]');
  host.querySelector('.analyst-mode').textContent = t(endpoint ? 'Connected service' : 'Local demo');

  function updateDraftState() {
    draft.textContent = t(library.notice) || (chat.draft ? t('Draft saved in this browser') : '');
    const badge = list.querySelector('[aria-current] em');
    if (badge) badge.hidden = !chat.draft;
  }

  function showLibrary() {
    host.querySelector('[data-chat-title]').textContent = chat.name;
    if (!inPanel) {
      host.querySelector('[data-chat-count]').textContent = formatNumber(library.chats.length);
      renderChats(list, library.chats, chat);
    }
    updateDraftState();
  }

  let remembered = false;
  function remember() {
    remembered = true;
    if (expand) expand.href = conversationUrl(chat);
    else if (!inPanel) {
      try { window.history.replaceState(window.history.state, '', conversationUrl(chat)); }
      catch { draft.textContent = t('Could not update the address. Reopen this chat from Conversations.'); }
    }
  }

  function persist(draftOnly = false) {
    const id = chat.id;
    library.save(chat);
    if (draftOnly && id === chat.id) updateDraftState();
    else showLibrary();
    if (id !== chat.id || !remembered) remember();
  }

  function setBusy(busy) {
    send.hidden = busy;
    stop.hidden = !busy;
    host.querySelectorAll('.analyst-prompt, .analyst-retry').forEach(button => { button.disabled = busy; });
  }

  function showRetry(card, turn, message) {
    const retry = element('button', 'analyst-retry', t('Retry'));
    retry.type = 'button';
    retry.dataset.analystRetry = '';
    retry.addEventListener('click', () => { if (!pending) respond(turn, card); });
    card.replaceChildren(element('p', '', t(message)), retry);
    status.textContent = t(message);
    if (pending) followLatest();
  }

  function appendTurn(turn) {
    const card = element('article', 'analyst-answer');
    history.append(element('p', 'analyst-user', turn.question), card);
    return card;
  }

  function showThread() {
    pending?.abort();
    pending = null;
    report = getReport(chat.filters);
    host.querySelector('[data-analyst-period]').textContent = addContext(context, report);
    input.value = chat.draft;
    const initial = element('article', 'analyst-answer');
    renderAnswer(initial, revenueAnswer(report), report);
    history.replaceChildren(initial);
    for (const turn of chat.turns) {
      const card = appendTurn(turn);
      if (turn.answer) renderAnswer(card, turn.answer, report);
      else showRetry(card, turn, 'Response interrupted.');
    }
    updatePrompts();
    setBusy(false);
    showLibrary();
    const current = list.querySelector('[aria-current]');
    if (current) list.scrollTop = current.offsetTop - list.offsetTop;
    if (chat.turns.length) followLatest();
    else history.scrollTop = 0;
    status.textContent = t('{name} opened.', { name: chat.name });
  }

  function switchChat(next) {
    chat = next;
    library.select(chat);
    remember();
    showThread();
    toggle?.setAttribute('aria-expanded', 'false');
    host.querySelector('.analyst-library').classList.remove('is-open');
    host.querySelector('[data-chat-title]').focus({ preventScroll: true });
  }

  if (!inPanel) {
    const actions = {
      names: () => library.chats.map(item => item.name.toLowerCase()),
      start(next) {
        library.save(next);
        switchChat(next);
        input.focus();
      },
      rename(name) {
        chat.name = name;
        persist();
      },
      remove() {
        if (!library.remove(chat)) return updateDraftState();
        if (library.chats.length) switchChat(library.chats[0]);
        else actions.start(fallback());
      },
    };
    list.addEventListener('click', event => {
      const id = event.target.closest('button')?.dataset.chatId;
      const next = library.chats.find(item => item.id === id);
      if (next && next !== chat) switchChat(next);
      else if (next) {
        toggle?.setAttribute('aria-expanded', 'false');
        host.querySelector('.analyst-library').classList.remove('is-open');
      }
    });
    edit.addEventListener('click', () => chatDialog(chat, false, actions));
    if (toolbar) {
      toolbar.querySelector('[data-new-chat]').addEventListener('click', () => chatDialog(chat, true, actions));
      toggle.addEventListener('click', () => {
        const open = host.querySelector('.analyst-library').classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(open));
      });
      toolbar.hidden = false;
    }
  }

  async function respond(turn, card) {
    const { question } = turn;
    const index = chat.turns.indexOf(turn);
    const previous = chat.turns.slice(0, index).findLast(entry => entry.answer?.hasEvidence);
    const controller = new AbortController();
    pending = controller;
    setBusy(true);
    card.textContent = t('Preparing answer…');
    status.textContent = t('Preparing answer.');
    followLatest();
    let timer;
    try {
      let answer;
      if (endpoint) {
        answer = await serverAnswer(endpoint, question, report, controller.signal);
      } else {
        answer = localAnswer(question, report, previous);
        const firstSentence = answer.text.match(/^.*?[.!?](?=\s|$)/)?.[0] || answer.text;
        card.textContent = firstSentence;
        await new Promise(resolve => {
          timer = setTimeout(resolve, 450);
          controller.signal.addEventListener('abort', resolve, { once: true });
        });
      }
      if (controller.signal.aborted || disposed || pending !== controller) return;
      turn.answer = answer;
      renderAnswer(card, answer, report);
      persist();
      updatePrompts();
      status.textContent = t('{title}. Answer ready.', { title: t(answer.title) });
      followLatest();
    } catch {
      if (!controller.signal.aborted && !disposed) showRetry(card, turn, 'Could not reach the analyst service or read its answer.');
    } finally {
      clearTimeout(timer);
      if (pending === controller && !disposed) {
        if (controller.signal.aborted) showRetry(card, turn, 'Response stopped.');
        pending = null;
        setBusy(false);
      }
    }
  }

  function ask(question) {
    if (!question || pending) return;
    const turn = { question, answer: null };
    chat.turns.push(turn);
    persist();
    respond(turn, appendTurn(turn));
  }

  function updatePrompts() {
    const last = chat.turns.findLast(turn => turn.answer?.hasEvidence)?.answer;
    let suggestions = questions;
    if (!endpoint && last?.metric) {
      suggestions = followUps(last.filters || report.filters);
    }
    prompts.replaceChildren(...suggestions.map(question => {
      const chip = element('button', 'analyst-prompt', t(question));
      chip.type = 'button';
      chip.dataset.analystSuggestion = '';
      chip.addEventListener('click', () => ask(chip.textContent));
      return chip;
    }));
  }

  input.addEventListener('input', () => {
    chat.draft = input.value;
    persist(true);
  });
  function submitQuestion() {
    const question = input.value.trim();
    if (question && !pending) {
      input.value = '';
      chat.draft = '';
      ask(question);
    }
    input.focus();
  }
  composer.addEventListener('submit', event => {
    event.preventDefault();
    submitQuestion();
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submitQuestion();
    }
  });
  stop.addEventListener('click', () => {
    pending?.abort();
    input.focus();
  });
  showThread();
  if (expand && library.active) remember();
  if (!inPanel && library.active && params.has('chat')) library.select(chat);
  return () => {
    disposed = true;
    resize?.disconnect();
    pending?.abort();
  };
}

export function initAnalystPage() {
  const host = document.querySelector('[data-analyst-page]');
  if (host && !host.querySelector('.analyst-layout')) mount(host, new URLSearchParams(location.search));
}

export function openAnalystPanel(link) {
  if (document.querySelector('[data-analyst-dialog]')) return;
  const dialog = element('dialog', 'analyst-dialog');
  // Older browsers can follow the same contextual full-page link.
  if (!dialog.showModal) {
    window.location.assign(link.href);
    return;
  }
  const filters = new URL(link.href).searchParams;
  dialog.dataset.analystDialog = '';
  dialog.setAttribute('aria-label', t('Sales analyst'));
  dialog.innerHTML = `<header class="analyst-dialog-head"><h2>Sales analyst</h2>
    <a class="card-action" data-analyst-expand>Full page ↗</a>
    <button type="button" class="analyst-close" data-analyst-close aria-label="Close sales analyst">×</button></header>
    <div class="analyst-dialog-body"></div>`;
  dialog.querySelector('[data-analyst-expand]').href = salesUrl('analyst.html', getReport(filters).filters);
  localize(dialog);
  document.body.append(dialog);
  const dispose = mount(dialog.querySelector('.analyst-dialog-body'), filters, true);
  let focusAfterClose = link;
  dialog.addEventListener('close', () => {
    dispose();
    dialog.remove();
    if (focusAfterClose.isConnected) focusAfterClose.focus();
  }, { once: true });
  dialog.addEventListener('click', event => {
    const evidence = event.target.closest('[data-analyst-orders], .analyst-day');
    if (evidence && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      const url = new URL(evidence.href);
      if (url.pathname === location.pathname && url.search === location.search) {
        const orders = document.getElementById('orders');
        if (orders) {
          orders.tabIndex = -1;
          focusAfterClose = orders;
          dialog.close();
        }
      }
    }
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.querySelector('[data-analyst-close]').addEventListener('click', () => dialog.close());
  dialog.showModal();
  dialog.querySelector('[data-analyst-close]').focus();
}
