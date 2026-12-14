import { t } from './i18n.js';
import { getLocale, formatNumber } from './locale-format.mjs';
import '../../styles/2026/_chat-interactions.scss';
import { initMessageActions } from './message-actions.js';
import { CHAT_KEY, readChats, saveChatDraft, sendChatDraft } from './chat-store.js';
import { canMessageMember, chatHref, memberThreadId } from './chat-members.js';
import { readWorkspace, subscribeWorkspace } from './workspace-store.js';

const dayFormat = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric' });
const clock = new Intl.DateTimeFormat(getLocale(), { hour: 'numeric', minute: '2-digit' });

function el(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function updatePreview(preview, draft, last) {
  if (draft) {
    if (preview.firstElementChild) preview.lastChild.data = draft;
    else preview.replaceChildren(el('strong', 'chat-draft-tag', `${t('Draft')} · `), draft);
  } else if (last) {
    preview.textContent = last.outgoing ? t('You: {message}', { message: last.body }) : last.body;
  }
}

function row(thread, draft, selected) {
  const link = el('a', 'chat-conv');
  link.href = chatHref(thread.id);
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
  top.append(el('span', 'chat-conv-name', thread.name));
  if (last) {
    const date = new Date(last.at);
    const time = el('time', 'chat-conv-time', date.toDateString() === new Date().toDateString() ? clock.format(date) : shortDate.format(date));
    time.dateTime = last.at;
    top.append(time);
  }
  const preview = el('span', 'chat-conv-preview');
  updatePreview(preview, draft, last);
  const body = el('span', 'chat-conv-body');
  body.append(top, preview);
  link.append(avatar, body);
  return link;
}

function renderMessages(host, thread) {
  const records = el('div', 'chat-history');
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
    line.dataset.messageId = message.id;
    line.setAttribute('aria-label', outgoing ? t('You') : thread.name);
    const avatar = el('span', `chat-msg-av ${outgoing ? 'me' : `ma-${thread.color}`}`, outgoing ? 'JD' : thread.initials);
    avatar.setAttribute('aria-hidden', 'true');
    const stack = el('div', 'chat-msg-stack');
    const time = el('time', 'chat-msg-meta', clock.format(date));
    time.dateTime = message.at;
    const actions = el('div', 'message-actions');
    actions.append(time);
    stack.append(el('div', 'chat-bub', message.body), actions);
    if (message.calendarEvent) {
      const invite = el('a', 'chat-invite-link', t('Open in calendar'));
      invite.href = `calendar.html?${new URLSearchParams({ event: message.calendarEvent })}`;
      stack.insertBefore(invite, actions);
    }
    line.append(avatar, stack);
    records.append(line);
  }
  if (!thread.messages.length) records.append(el('p', 'chat-empty-history', t('Start a conversation with {name}.', { name: thread.name })));
  host.replaceChildren(records);
  host.scrollTop = 0;
}

function feedback(error) {
  if (error.message === 'Messaging is unavailable for this member.' || error.message.startsWith('This draft changed')) return t(error.message);
  return t('Could not save this message in your browser. Your text is still here. Try again.');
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
  const picker = find('picker');
  const pickerSearch = find('member-search');
  const newMessage = find('new');
  const pending = new Map();
  const actions = initMessageActions(root, 'chat');
  const splitView = window.matchMedia('(min-width: 721px)');
  let threads;
  let thread;

  function renderList() {
    const focused = list.contains(document.activeElement) && document.activeElement.dataset.chatId;
    const filter = search.value.trim().toLowerCase();
    const conversations = threads.filter(item => item.messages.length || item.draft || pending.get(item.id)?.body);
    find('count').textContent = formatNumber(conversations.length);
    const matches = conversations.filter(item => `${item.name} ${item.group}`.toLowerCase().includes(filter));
    const showSelection = root.dataset.view === 'thread' || splitView.matches;
    list.replaceChildren(...matches.map(item => row(item, pending.get(item.id)?.body ?? item.draft?.body,
      showSelection && item.id === thread?.id)));
    if (!matches.length) list.append(el('p', 'chat-no-matches', t('No matching conversations.')));
    if (focused) list.querySelector(`[data-chat-id="${focused}"]`)?.focus({ preventScroll: true });
  }

  function render() {
    const id = memberThreadId(new URLSearchParams(location.search).get('thread'));
    threads = readChats(id);
    thread = threads.find(item => item.id === (id || 'sara'));
    root.dataset.view = id ? 'thread' : 'list';
    renderList();
    const editing = form.contains(document.activeElement);
    form.hidden = !thread;
    if (!thread) {
      title.textContent = t('Conversation unavailable');
      input.value = '';
      input.readOnly = true;
      send.disabled = true;
      if (editing) title.focus();
      find('group').textContent = '';
      find('avatar').hidden = true;
      const back = el('a', 'chat-empty-history', t('Return to conversations'));
      back.href = 'chat.html';
      back.dataset.chatBack = '';
      historyPane.replaceChildren(back);
      return;
    }
    find('avatar').hidden = false;
    title.textContent = thread.name;
    find('avatar').textContent = thread.initials;
    find('avatar').className = `av ma-${thread.color}`;
    find('group').textContent = thread.group;
    renderMessages(historyPane, thread);
    actions.render(thread);
    const unsaved = pending.get(thread.id);
    input.value = unsaved?.body ?? thread.draft?.body ?? '';
    input.placeholder = t('Message {name}…', { name: thread.name.split(' ')[0] });
    input.readOnly = !thread.writable;
    send.disabled = !thread.writable || !input.value.trim();
    status.textContent = thread.writable ? (unsaved?.error || (thread.draft ? t('Draft saved') : '')) :
      t('Messaging is unavailable for this member.');
  }

  function save() {
    const expected = pending.has(thread.id) ? pending.get(thread.id).base : thread.draft;
    try {
      thread.draft = saveChatDraft(thread.id, expected, input.value);
      pending.delete(thread.id);
      status.textContent = thread.draft ? t('Draft saved') : '';
      return true;
    } catch (error) {
      const problem = feedback(error);
      pending.set(thread.id, { base: expected, body: input.value, error: problem });
      status.textContent = problem;
      return false;
    }
  }

  function onInput() {
    if (!thread?.writable) return;
    save();
    send.disabled = !input.value.trim();
    const preview = list.querySelector(`[data-chat-id="${thread.id}"] .chat-conv-preview`);
    const last = thread.messages.at(-1);
    // The first draft adds a conversation, and clearing its text removes it.
    if (!last && (!preview || !input.value)) renderList();
    else if (preview) updatePreview(preview, input.value, last);
  }

  function onSubmit(event) {
    event.preventDefault();
    if (!thread?.writable || !input.value.trim()) return;
    if ((pending.has(thread.id) || thread.draft?.body !== input.value) && !save()) return;
    try {
      sendChatDraft(thread.id, thread.draft);
      render();
      status.textContent = t('Message sent');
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
    const lastId = thread?.id;
    render();
    if (actions.reveal()) return;
    if (root.dataset.view === 'thread') title.focus();
    else (list.querySelector(`[data-chat-id="${lastId}"]`) || newMessage).focus();
  }

  function follow(event) {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!link.hasAttribute('data-chat-id') && !link.hasAttribute('data-chat-back')) return;
    event.preventDefault();
    if (picker.open) picker.close();
    if (link.hasAttribute('data-chat-back') && history.state?.chatFromList) {
      history.back();
      return;
    }
    if (location.href !== link.href) history.pushState({ chatFromList: root.dataset.view === 'list' }, '', link.href);
    onRoute();
  }

  function renderMembers() {
    const results = find('members');
    const focused = results.contains(document.activeElement) && document.activeElement.dataset.chatId;
    const query = pickerSearch.value.trim().toLowerCase();
    const members = readWorkspace().members.filter(member => canMessageMember(member) &&
      [member.name, member.email, member.department].some(value => value.toLowerCase().includes(query)))
      .sort((a, b) => a.name.localeCompare(b.name, getLocale()) || a.email.localeCompare(b.email, getLocale()));
    const links = members.map(member => {
      const link = el('a', 'chat-member-link');
      link.dataset.chatId = memberThreadId(member.id);
      link.href = chatHref(link.dataset.chatId);
      link.setAttribute('aria-label', member.name);
      const email = el('span', '', member.email);
      email.id = `chat-email-${member.id}`;
      link.setAttribute('aria-describedby', email.id);
      link.append(el('strong', '', member.name), email);
      return link;
    });
    results.replaceChildren(...links);
    if (!links.length) results.append(el('p', 'chat-no-matches', t('No matching members.')));
    if (focused) (links.find(link => link.dataset.chatId === focused) || pickerSearch).focus();
  }

  function openPicker() {
    pickerSearch.value = '';
    renderMembers();
    picker.showModal();
    pickerSearch.focus();
  }

  function cancelPicker(event) {
    event.preventDefault();
    picker.close();
    newMessage.focus({ preventScroll: true });
  }

  function onStorage(event) {
    if (!event.key?.startsWith(CHAT_KEY)) return;
    if (!thread || event.key.startsWith(`${CHAT_KEY}${thread.id}:`)) {
      render();
      return;
    }
    // A draft in another conversation should leave the reader and composer alone.
    threads = readChats(thread.id).map(item => item.id === thread.id ? thread : item);
    renderList();
  }

  function onShow(event) {
    if (event.persisted) {
      render();
      if (picker.open) renderMembers();
    }
  }

  render();
  find('shell').hidden = false;
  actions.reveal();
  const listeners = new window.AbortController();
  const options = { signal: listeners.signal };
  const unsubscribe = subscribeWorkspace(() => {
    render();
    if (picker.open) renderMembers();
  });
  newMessage.addEventListener('click', openPicker, options);
  find('cancel').addEventListener('click', cancelPicker, options);
  picker.addEventListener('cancel', cancelPicker, options);
  picker.addEventListener('keydown', event => {
    // A native search input otherwise consumes the first Escape to clear its text.
    if (event.key === 'Escape' && !event.isComposing) cancelPicker(event);
  }, options);
  pickerSearch.addEventListener('input', renderMembers, options);
  search.addEventListener('input', renderList, options);
  splitView.addEventListener('change', renderList, options);
  root.addEventListener('click', follow, options);
  input.addEventListener('input', onInput, options);
  input.addEventListener('keydown', onKey, options);
  form.addEventListener('submit', onSubmit, options);
  window.addEventListener('popstate', onRoute, options);
  window.addEventListener('storage', onStorage, options);
  window.addEventListener('pageshow', onShow, options);
  root.dataset.ready = 'true';
  return () => {
    if (picker.open) picker.close();
    unsubscribe();
    listeners.abort();
    actions.destroy();
    delete root.dataset.ready;
  };
}
