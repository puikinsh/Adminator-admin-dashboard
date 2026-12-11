import '../../styles/2026/_chat-interactions.scss';
import { CHAT_KEY, readChats, saveChatDraft, sendChatDraft } from './chat-store.js';

const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

function el(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function row(thread, draft, selected) {
  const link = el('a', 'chat-conv');
  link.href = `chat.html?thread=${thread.id}`;
  link.dataset.chatId = thread.id;
  link.setAttribute('aria-label', thread.name);
  if (selected) {
    link.classList.add('is-active');
    link.setAttribute('aria-current', 'page');
  }
  const last = thread.messages.at(-1);
  const avatar = el('span', `chat-conv-avatar ma-${thread.color}`, thread.initials);
  avatar.setAttribute('aria-hidden', 'true');
  const top = el('span', 'chat-conv-top');
  const date = new Date(last.at);
  const time = el('time', 'chat-conv-time', date.toDateString() === new Date().toDateString() ? clock.format(date) : shortDate.format(date));
  time.dateTime = last.at;
  top.append(el('span', 'chat-conv-name', thread.name), time);
  const preview = el('span', 'chat-conv-preview');
  if (draft) preview.append(el('strong', 'chat-draft-tag', 'Draft · '), draft);
  else preview.textContent = last.outgoing ? `You: ${last.body}` : last.body;
  const body = el('span', 'chat-conv-body');
  body.append(top, preview);
  link.append(avatar, body);
  return link;
}

function renderMessages(host, thread) {
  const records = document.createDocumentFragment();
  let day = '';
  for (const message of thread.messages) {
    const date = new Date(message.at);
    const label = dayFormat.format(date);
    if (day !== label) {
      records.append(el('div', 'chat-day-sep', label));
      day = label;
    }
    const outgoing = message.outgoing;
    const line = el('article', outgoing ? 'chat-msg me' : 'chat-msg');
    line.setAttribute('aria-label', outgoing ? 'You' : thread.name);
    const avatar = el('span', `chat-msg-av ${outgoing ? 'me' : `ma-${thread.color}`}`, outgoing ? 'JD' : thread.initials);
    avatar.setAttribute('aria-hidden', 'true');
    const stack = el('div', 'chat-msg-stack');
    const time = el('time', 'chat-msg-meta', clock.format(date));
    time.dateTime = message.at;
    stack.append(el('div', 'chat-bub', message.body), time);
    if (message.calendarEvent) {
      const invite = el('a', 'chat-invite-link', 'Open in calendar');
      invite.href = `calendar.html?${new URLSearchParams({ event: message.calendarEvent })}`;
      stack.insertBefore(invite, time);
    }
    line.append(avatar, stack);
    records.append(line);
  }
  host.replaceChildren(records);
  host.scrollTop = host.scrollHeight;
}

function feedback(error) {
  if (error.message.startsWith('This draft changed')) return error.message;
  return 'Could not save this message in your browser. Your text is still here. Try again.';
}

export function initChat() {
  const root = document.querySelector('[data-chat-page]');
  if (!root || root.dataset.ready) return;
  const find = name => root.querySelector(`[data-chat-${name}]`);
  const list = find('list');
  const search = find('search');
  const input = find('input');
  const historyPane = find('messages');
  const form = find('form');
  const send = form.querySelector('button');
  const status = find('status');
  const title = find('name');
  const pending = new Map();
  let threads;
  let thread;

  function renderList() {
    const filter = search.value.trim().toLowerCase();
    const matches = threads.filter(item => `${item.name} ${item.group}`.toLowerCase().includes(filter));
    const showSelection = root.dataset.view === 'thread' || window.matchMedia('(min-width: 721px)').matches;
    list.replaceChildren(...matches.map(item => row(item, pending.get(item.id)?.body ?? item.draft?.body,
      showSelection && item.id === thread?.id)));
    if (!matches.length) list.append(el('p', 'chat-no-matches', 'No matching conversations.'));
  }

  function render() {
    threads = readChats();
    const id = new URLSearchParams(location.search).get('thread');
    const selected = threads.find(item => item.id === id);
    thread = selected || threads.find(item => item.id === 'sara');
    root.dataset.view = selected ? 'thread' : 'list';
    find('count').textContent = threads.length;
    renderList();
    title.textContent = thread.name;
    find('avatar').textContent = thread.initials;
    find('avatar').className = `av ma-${thread.color}`;
    find('group').textContent = thread.group;
    renderMessages(historyPane, thread);
    const unsaved = pending.get(thread.id);
    input.value = unsaved?.body ?? thread.draft?.body ?? '';
    input.placeholder = `Message ${thread.name.split(' ')[0]}…`;
    send.disabled = !input.value.trim();
    status.textContent = unsaved?.error || (thread.draft ? 'Draft saved' : '');
  }

  function save() {
    const expected = pending.has(thread.id) ? pending.get(thread.id).base : thread.draft;
    try {
      thread.draft = saveChatDraft(thread.id, expected, input.value);
      pending.delete(thread.id);
      status.textContent = thread.draft ? 'Draft saved' : '';
      return true;
    } catch (error) {
      const problem = feedback(error);
      pending.set(thread.id, { base: expected, body: input.value, error: problem });
      status.textContent = problem;
      return false;
    }
  }

  function onInput() {
    save();
    send.disabled = !input.value.trim();
    renderList();
  }

  function onSubmit(event) {
    event.preventDefault();
    if (!input.value.trim()) return;
    if ((pending.has(thread.id) || thread.draft?.body !== input.value) && !save()) return;
    try {
      sendChatDraft(thread.id, thread.draft);
      render();
      status.textContent = 'Message sent';
      input.focus();
    } catch (error) {
      status.textContent = feedback(error);
    }
  }

  function onKey(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      form.requestSubmit();
    }
  }

  function onRoute() {
    const lastId = thread.id;
    render();
    if (root.dataset.view === 'thread') title.focus();
    else (list.querySelector(`[data-chat-id="${lastId}"]`) || search).focus();
  }

  function follow(event) {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!link.hasAttribute('data-chat-id') && !link.hasAttribute('data-chat-back')) return;
    event.preventDefault();
    if (link.hasAttribute('data-chat-back') && history.state?.chatFromList) {
      history.back();
      return;
    }
    if (location.href !== link.href) history.pushState({ chatFromList: root.dataset.view === 'list' }, '', link.href);
    onRoute();
  }

  function onStorage(event) {
    if (event.key === null || event.key.startsWith(CHAT_KEY)) render();
  }

  function onShow(event) {
    if (event.persisted) render();
  }

  render();
  find('shell').hidden = false;
  historyPane.scrollTop = historyPane.scrollHeight;
  const listeners = new window.AbortController();
  const options = { signal: listeners.signal };
  search.addEventListener('input', renderList, options);
  root.addEventListener('click', follow, options);
  input.addEventListener('input', onInput, options);
  input.addEventListener('keydown', onKey, options);
  form.addEventListener('submit', onSubmit, options);
  window.addEventListener('popstate', onRoute, options);
  window.addEventListener('storage', onStorage, options);
  window.addEventListener('pageshow', onShow, options);
  root.dataset.ready = 'true';
  return () => {
    listeners.abort();
    delete root.dataset.ready;
  };
}
