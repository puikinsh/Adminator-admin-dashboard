import '../../styles/2026/_inbox.scss';
import { listMail, MAIL_KEY, markRead, readMail, setArchived } from './mail-store.js';

const folders = { inbox: 'Inbox', drafts: 'Drafts', sent: 'Sent', archive: 'Archive' };
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function route() {
  const params = new URLSearchParams(location.search);
  const value = params.get('folder');
  const folder = Object.hasOwn(folders, value) ? value : 'inbox';
  return {
    folder,
    thread: params.get('thread') || '',
    query: params.get('q') || '',
    unread: folder === 'inbox' && params.get('unread') === '1',
  };
}

function mailUrl({ folder, thread, query, unread }) {
  const params = new URLSearchParams({ folder });
  if (thread) params.set('thread', thread);
  if (query) params.set('q', query);
  if (unread) params.set('unread', '1');
  return `email.html?${params}`;
}

function composeUrl(key, id, folder) {
  return `compose.html?${new URLSearchParams({ [key]: id, folder })}`;
}

function el(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function avatar(name, className) {
  const words = name.trim().split(/\s+/);
  const initials = words.slice(0, 2).map(word => Array.from(word)[0] || '').join('').toUpperCase();
  const color = (name.charCodeAt(0) || 0) % 6 + 1;
  const node = el('span', `${className} ma-${color}`, initials);
  node.setAttribute('aria-hidden', 'true');
  return node;
}

function time(iso, format, className) {
  const node = el('time', className, format.format(new Date(iso)));
  node.dateTime = iso;
  return node;
}

function tags(labels) {
  const group = el('span', 'mail-row-tags');
  for (const label of labels) {
    const node = el('span', 'mail-tag', label);
    if (['work', 'team', 'finance', 'invoice', 'travel'].includes(label.toLowerCase())) {
      node.classList.add(label.toLowerCase());
    }
    group.append(node);
  }
  return group;
}

function rowLink(row, page, draft) {
  const link = el('a', 'mail-row');
  if (page.folder === 'drafts') {
    link.href = composeUrl('draft', row.id, 'drafts');
  } else {
    link.href = mailUrl({ ...page, thread: row.threadId });
    link.dataset.thread = row.threadId;
    if (page.thread === row.threadId) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'true');
    }
  }
  if (row.unread) link.classList.add('is-unread');
  const name = row.name || 'No recipient';
  const from = el('span', 'mail-row-from', name);
  if (row.unread) from.append(el('span', 'inbox-sr', ', unread'));
  const top = el('span', 'mail-row-top');
  top.append(from, time(row.at, shortDate, 'mail-row-time'));
  const text = el('span', 'mail-row-body');
  text.append(top, el('span', 'mail-row-subject', row.subject || '(No subject)'),
    el('span', 'mail-row-preview', row.preview));
  const labels = tags(row.labels);
  if (draft) labels.prepend(el('span', 'mail-tag inbox-draft-tag', 'Draft'));
  if (labels.childElementCount) text.append(labels);
  link.append(avatar(name, 'mail-row-avatar'), text);
  return link;
}

function messageCard(message) {
  const article = el('article', 'reader-card');
  const from = el('div', 'reader-from-block');
  from.append(el('div', 'reader-from-name', message.outgoing ? 'You' : message.fromName),
    el('div', 'reader-from-email', message.fromEmail), el('div', 'reader-from-meta', `To ${message.to}`));
  const header = el('header', 'reader-card-head');
  header.append(avatar(message.fromName, 'reader-avatar'), from, time(message.at, longDate, 'reader-time-block'));
  article.append(header, el('div', 'reader-body', message.body));
  return article;
}

function renderThread(reader, thread, draft, page) {
  const toolbar = el('div', 'reader-toolbar');
  const back = el('a', 'card-action', 'Back to list');
  back.href = mailUrl({ ...page, thread: '' });
  back.dataset.mailBack = '';
  toolbar.append(back);
  if (page.folder === 'inbox' || page.folder === 'archive') {
    const archive = el('button', 'card-action', thread.archived ? 'Move to inbox' : 'Archive thread');
    archive.type = 'button';
    archive.dataset.mailArchive = thread.archived ? 'restore' : 'archive';
    toolbar.append(archive);
  }
  const scroll = el('div', 'reader-scroll');
  const head = el('header', 'reader-head');
  const subject = el('h2', 'reader-subject', thread.subject || '(No subject)');
  subject.tabIndex = -1;
  const reply = el('a', 'btn btn--primary inbox-compose', draft ? 'Resume draft' : 'Reply');
  reply.href = draft ? composeUrl('draft', draft.id, page.folder) : composeUrl('reply', thread.id, page.folder);
  const actions = el('div', 'inbox-reader-actions');
  actions.append(tags(thread.labels), reply);
  head.append(subject, actions);
  scroll.append(head);
  if (draft) {
    const preview = el('div', 'inbox-draft-preview');
    preview.append(el('strong', '', 'Reply draft'), el('p', '', draft.body || '(Empty reply)'));
    scroll.append(preview);
  }
  // With the latest message first, a reply opened from Sent is immediately readable.
  for (const message of [...thread.messages].reverse()) scroll.append(messageCard(message));
  reader.replaceChildren(toolbar, scroll);
}

export function initInbox() {
  const root = document.querySelector('[data-inbox-page]');
  if (!root || root.dataset.ready) return;
  const find = selector => root.querySelector(selector);
  const folderLinks = [...root.querySelectorAll('[data-folder]')];
  const search = find('[data-mail-search]');
  const results = find('[data-mail-results]');
  const reader = find('[data-mail-reader]');
  const title = find('#mail-list-title');
  const unreadButton = find('[data-mail-unread]');
  const undo = find('[data-mail-undo]');
  let lastThread = '';
  let undoChange = null;

  function notice(message = '', change = null) {
    undoChange = change;
    find('[data-mail-feedback]').hidden = !message;
    find('[data-mail-status]').textContent = message;
    undo.hidden = !change;
  }

  function focusRow(id) {
    const row = [...results.querySelectorAll('[data-thread]')].find(item => item.dataset.thread === id);
    (row || title).focus();
  }

  function render({ open = false } = {}) {
    let state = readMail();
    const page = route();
    const thread = state.threads.find(item => item.id === page.thread);
    if (open && thread?.unread) {
      try {
        markRead(thread.id);
        state = readMail();
      } catch (error) {
        notice(error.message);
      }
    }
    const incoming = listMail(state, 'inbox');
    const unreadCount = incoming.filter(item => item.unread).length;
    find('[data-mail-summary]').textContent = `${unreadCount} unread · ${state.drafts.length} ${state.drafts.length === 1 ? 'draft' : 'drafts'}`;
    for (const link of folderLinks) {
      const key = link.dataset.folder;
      const count = key === 'inbox' ? unreadCount : listMail(state, key).length;
      link.querySelector('.mail-folder-count').textContent = count || '';
      link.classList.toggle('is-active', key === page.folder);
      if (key === page.folder) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    search.value = page.query;
    unreadButton.hidden = page.folder !== 'inbox';
    unreadButton.setAttribute('aria-pressed', String(page.unread));
    title.textContent = folders[page.folder];
    const rows = listMail(state, page.folder, page.query).filter(row => !page.unread || row.unread);
    results.replaceChildren(...rows.map(row => rowLink(row, page,
      page.folder !== 'drafts' && state.drafts.some(item => item.threadId === row.threadId))));
    if (!rows.length) {
      const message = page.query || page.unread ? 'No matching conversations' : `No mail in ${folders[page.folder]}`;
      results.append(el('p', 'inbox-empty', message));
    }
    root.dataset.view = thread ? 'thread' : 'list';
    if (thread) renderThread(reader, thread, state.drafts.find(item => item.threadId === thread.id), page);
    else reader.replaceChildren(el('p', 'inbox-reader-empty', page.folder === 'drafts' ? 'Open a draft to continue writing.' : 'Select a conversation to read it.'));
    document.title = `${thread?.subject || folders[page.folder]} · Mail · Adminator`;
    return thread;
  }

  function navigate(url, focus, replace = false) {
    const previous = route();
    if (previous.thread) lastThread = previous.thread;
    const method = replace ? 'replaceState' : 'pushState';
    history[method]({ mailList: !previous.thread && focus === 'thread' }, '', url);
    const thread = render({ open: true });
    if (focus === 'thread' && thread) reader.querySelector('h2').focus();
    if (focus === 'row') focusRow(lastThread);
  }

  function onClick(event) {
    const target = event.target.closest('button, a');
    if (!target || event.defaultPrevented) return;
    if (target.tagName === 'A' && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    const page = route();
    if (target.hasAttribute('data-folder')) {
      event.preventDefault();
      notice();
      navigate(target.href);
    } else if (target.hasAttribute('data-thread')) {
      event.preventDefault();
      notice();
      lastThread = target.dataset.thread;
      navigate(target.href, 'thread');
    } else if (target.hasAttribute('data-mail-back')) {
      event.preventDefault();
      lastThread = page.thread;
      if (history.state?.mailList) history.back();
      else navigate(target.href, 'row', true);
    } else if (target === unreadButton) {
      navigate(mailUrl({ ...page, unread: !page.unread, thread: '' }));
    } else if (target.hasAttribute('data-mail-archive') || target === undo) {
      const change = target === undo ? undoChange : { id: page.thread, archived: target.dataset.mailArchive === 'archive' };
      if (!change) return;
      try {
        setArchived(change.id, change.archived);
        if (target === undo) {
          notice('Move undone.');
          navigate(mailUrl({ ...page, thread: change.id }), 'thread', true);
        } else {
          notice(change.archived ? 'Thread archived.' : 'Thread moved to inbox.', { ...change, archived: !change.archived });
          navigate(mailUrl({ ...page, thread: '' }), null, true);
          undo.focus();
        }
      } catch (error) {
        notice(error.message);
      }
    }
  }

  function onSearch() {
    navigate(mailUrl({ ...route(), query: search.value, thread: '' }), null, true);
  }

  function onBack() {
    notice();
    const thread = render({ open: true });
    if (thread) reader.querySelector('h2').focus();
    else focusRow(lastThread);
  }

  function refresh() {
    const active = document.activeElement;
    const href = active?.getAttribute('href');
    const oldThread = active?.dataset.thread;
    const wasArchive = active?.hasAttribute('data-mail-archive');
    if (reader.contains(active) || results.contains(active)) {
      render();
      const links = [...root.querySelectorAll('a[href]')];
      const next = wasArchive ? find('[data-mail-archive]') : links.find(link => link.getAttribute('href') === href);
      if (next) next.focus({ preventScroll: true });
      else if (oldThread) focusRow(oldThread);
      else (reader.querySelector('h2') || title).focus({ preventScroll: true });
    } else render();
  }

  function onStorage(event) {
    if (event.key === null || event.key.startsWith(MAIL_KEY)) refresh();
  }

  // The wide, three-pane inbox can open a conversation immediately. Smaller
  // screens start on the list and enter the reader by an explicit navigation.
  if (!location.search && window.matchMedia('(min-width: 1201px)').matches) {
    const rows = listMail(readMail(), 'inbox');
    const initial = rows.find(row => !row.unread) || rows[0];
    if (initial) history.replaceState(null, '', mailUrl({ ...route(), thread: initial.threadId }));
  }
  render({ open: true });
  root.addEventListener('click', onClick);
  search.addEventListener('input', onSearch);
  window.addEventListener('popstate', onBack);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', onStorage);
  root.dataset.ready = 'true';
  return () => {
    root.removeEventListener('click', onClick);
    search.removeEventListener('input', onSearch);
    window.removeEventListener('popstate', onBack);
    window.removeEventListener('pageshow', refresh);
    window.removeEventListener('storage', onStorage);
    delete root.dataset.ready;
  };
}
