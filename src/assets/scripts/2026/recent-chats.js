import { t } from './i18n.js';
import { getLocale } from './locale-format.mjs';
import { CHAT_KEY, readChats } from './chat-store.js';
import { chatHref } from './chat-members.js';
import { subscribeWorkspace } from './workspace-store.js';

const date = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric' });

function element(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value) node.textContent = value;
  return node;
}

export function renderRecentChats(list) {
  const links = readChats().filter(thread => thread.messages.length).slice(0, 3).map((thread, index) => {
    const last = thread.messages.at(-1);
    const link = element('a', 'dd-item');
    link.href = chatHref(thread.id);
    const avatar = element('span', `dd-avatar a${index + 1}`, thread.initials);
    avatar.setAttribute('aria-hidden', 'true');
    const heading = element('div', 'dd-row-head');
    const time = element('time', 'dd-time', date.format(new Date(last.at)));
    time.dateTime = last.at;
    heading.append(element('strong', '', thread.name), time);
    const body = element('div', 'dd-body');
    body.append(heading, element('div', 'dd-preview', last.body));
    link.append(avatar, body);
    return link;
  });
  list.replaceChildren(...links);
}

export function initQuickChat(host) {
  const clock = new Intl.DateTimeFormat(getLocale(), { hour: 'numeric', minute: '2-digit' });
  function render() {
    const thread = readChats().find(item => item.messages.length);
    if (!thread) return;
    host.querySelector('[data-quick-chat-name]').textContent = thread.name;
    host.querySelector('[data-quick-chat-open]').href = chatHref(thread.id);
    const rows = thread.messages.slice(-2).map(message => {
      const row = element('article', message.outgoing ? 'chat-row me' : 'chat-row');
      row.setAttribute('aria-label', message.outgoing ? t('You') : thread.name);
      const avatar = element('span', message.outgoing ? 'chat-avatar me' : 'chat-avatar',
        message.outgoing ? 'JD' : thread.initials);
      avatar.setAttribute('aria-hidden', 'true');
      const stack = element('div', 'chat-stack');
      const time = element('time', 'chat-ts', clock.format(new Date(message.at)));
      time.dateTime = message.at;
      stack.append(element('div', 'chat-bubble', message.body), time);
      row.append(avatar, stack);
      return row;
    });
    host.querySelector('[data-quick-chat-messages]').replaceChildren(...rows);
    host.querySelector('[data-quick-chat-frame]').hidden = false;
  }
  render();
  const unsubscribe = subscribeWorkspace(render);
  const controller = new AbortController();
  const options = { signal: controller.signal };
  window.addEventListener('pageshow', event => { if (event.persisted) render(); }, options);
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(CHAT_KEY) && event.key.includes(':message:')) render();
  }, options);
  return () => { controller.abort(); unsubscribe(); };
}
