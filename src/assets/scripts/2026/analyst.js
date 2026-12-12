import '../../styles/2026/_analyst.scss';
import { CHANNELS, formatMoney, getReport, salesUrl } from './sales-data.mjs';
import { localAnswer, questions, revenueAnswer, serverAnswer } from './analyst-answers.js';

const spark = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/></svg>';
const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function labelDate(isoDate) {
  return dateFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}

function periodLabel(start, end) {
  return start === end ? labelDate(start) : `${labelDate(start)} – ${labelDate(end)}`;
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function comparison(report) {
  const chart = element('figure', 'analyst-comparison');
  chart.append(element('figcaption', 'eyebrow', 'Revenue by period'));
  const max = Math.max(report.revenueCents, report.previousRevenueCents, 1);
  const periods = [
    { label: 'Selected period', value: report.revenueCents },
    { label: 'Previous period', value: report.previousRevenueCents },
  ];
  for (const { label, value } of periods) {
    const row = element('div', 'analyst-bar-row');
    const track = element('span', 'analyst-bar-track');
    const bar = element('span', 'analyst-bar');
    track.setAttribute('aria-hidden', 'true');
    bar.style.width = `${100 * value / max}%`;
    track.append(bar);
    row.append(element('span', '', label), track, element('strong', '', formatMoney(value)));
    chart.append(row);
  }
  return chart;
}

function renderAnswer(card, answer, report) {
  card.replaceChildren(element('h3', 'analyst-answer-title', answer.title), element('p', '', answer.text));
  if (answer.showChart) card.append(comparison(report));
  if (answer.hasEvidence) {
    const evidence = answer.channel ? getReport({ ...report.filters, channel: answer.channel }) : report;
    const link = element('a', 'analyst-source', `View contributing orders (${evidence.rows.length}) →`);
    link.href = `${salesUrl('sales.html', evidence.filters)}#orders`;
    link.dataset.analystOrders = '';
    card.append(link);
  }
  card.dataset.analystAnswer = '';
}

function addContext(aside, report) {
  const { filters } = report;
  const day = report.days.find(point => point.date === filters.day);
  const range = day ? labelDate(day.date) : periodLabel(report.start, report.end);
  const previous = day ? labelDate(day.previousDate) : periodLabel(report.previousStart, report.previousEnd);
  const channel = CHANNELS.find(item => item.key === filters.channel);
  const details = element('dl', 'analyst-details');
  for (const [label, value] of [['Selected period', range], ['Compared with', previous], ['Channel', channel?.label || 'All channels'], ['Orders', report.rows.length]]) {
    details.append(element('dt', '', label), element('dd', '', value));
  }
  const link = element('a', 'card-action', 'Open sales report →');
  link.href = salesUrl('sales.html', filters);
  aside.append(element('h2', 'card-title', 'Report context'), details, link);
  return `${range} · ${channel?.label || 'All channels'}`;
}

function mount(host, filters, inPanel = false) {
  const report = getReport(filters);
  const endpoint = document.querySelector('meta[name="adminator-analyst-endpoint"]')?.content.trim();
  host.innerHTML = `
    <div class="analyst-layout">
      <section class="analyst-thread" aria-label="Sales conversation">
        <header class="analyst-heading">
          <span class="analyst-mark">${spark}</span>
          <div><h2 class="card-title">Report briefing</h2><p data-analyst-period></p></div>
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
          <span class="analyst-sr" role="status"></span>
        </form>
      </section>
      <aside class="analyst-context" aria-label="Report context"></aside>
    </div>`;
  const history = host.querySelector('.analyst-history');
  const composer = host.querySelector('form');
  const input = host.querySelector('textarea');
  const send = host.querySelector('[data-analyst-send]');
  const stop = host.querySelector('[data-analyst-stop]');
  const prompts = host.querySelector('.analyst-prompts');
  const status = host.querySelector('[role="status"]');
  const context = host.querySelector('.analyst-context');
  host.querySelector('[data-analyst-period]').textContent = addContext(context, report);
  context.hidden = inPanel;
  host.querySelector('.analyst-mode').textContent = endpoint ? 'Connected service' : 'Local demo';

  const initial = element('article', 'analyst-answer');
  renderAnswer(initial, revenueAnswer(report), report);
  history.append(initial);

  let pending = null;
  let disposed = false;

  function setBusy(busy) {
    send.hidden = busy;
    stop.hidden = !busy;
    prompts.querySelectorAll('button').forEach(button => { button.disabled = busy; });
  }

  function showRetry(card, question, message) {
    const retry = element('button', 'analyst-retry', 'Retry');
    retry.type = 'button';
    retry.dataset.analystRetry = '';
    retry.addEventListener('click', () => { if (!pending) respond(question, card); });
    card.replaceChildren(element('p', '', message), retry);
    status.textContent = message;
  }

  async function respond(question, card) {
    if (!card) {
      history.append(element('p', 'analyst-user', question));
      card = element('article', 'analyst-answer');
      history.append(card);
    }
    const controller = new AbortController();
    pending = controller;
    setBusy(true);
    card.textContent = 'Preparing answer…';
    status.textContent = 'Preparing answer.';
    history.scrollTop = history.scrollHeight;
    let timer;
    try {
      let answer;
      if (endpoint) {
        answer = await serverAnswer(endpoint, question, report, controller.signal);
      } else {
        // Reveal local answers progressively. Stop cancels the queued render.
        answer = localAnswer(question, report);
        const firstSentence = answer.text.match(/^.*?[.!?](?=\s|$)/)?.[0] || answer.text;
        card.textContent = firstSentence;
        await new Promise(resolve => {
          timer = setTimeout(resolve, 450);
          controller.signal.addEventListener('abort', resolve, { once: true });
        });
      }
      if (controller.signal.aborted || disposed) return;
      renderAnswer(card, answer, report);
      status.textContent = `${answer.title}. Answer ready.`;
      history.scrollTop = history.scrollHeight;
    } catch {
      if (!controller.signal.aborted && !disposed) showRetry(card, question, 'Could not reach the analyst service or read its answer.');
    } finally {
      clearTimeout(timer);
      if (controller.signal.aborted && !disposed) showRetry(card, question, 'Response stopped.');
      if (pending === controller) pending = null;
      if (!disposed) setBusy(false);
    }
  }

  for (const question of questions) {
    const chip = element('button', 'analyst-prompt', question);
    chip.type = 'button';
    chip.dataset.analystSuggestion = '';
    chip.addEventListener('click', () => respond(question));
    prompts.append(chip);
  }
  function submitQuestion() {
    const question = input.value.trim();
    if (question && !pending) {
      input.value = '';
      respond(question);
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
  return () => {
    disposed = true;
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
  dialog.setAttribute('aria-label', 'Sales analyst');
  dialog.innerHTML = `<header class="analyst-dialog-head"><h2>Sales analyst</h2>
    <a class="card-action" data-analyst-expand>Full page ↗</a>
    <button type="button" class="analyst-close" data-analyst-close aria-label="Close sales analyst">×</button></header>
    <div class="analyst-dialog-body"></div>`;
  dialog.querySelector('[data-analyst-expand]').href = salesUrl('analyst.html', getReport(filters).filters);
  document.body.append(dialog);
  const dispose = mount(dialog.querySelector('.analyst-dialog-body'), filters, true);
  let focusAfterClose = link;
  dialog.addEventListener('close', () => {
    dispose();
    dialog.remove();
    if (focusAfterClose.isConnected) focusAfterClose.focus();
  }, { once: true });
  dialog.addEventListener('click', event => {
    const evidence = event.target.closest('[data-analyst-orders]');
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
