import '../../styles/2026/_inbox.scss';
import { initMessageActions } from './message-actions.js';
import { archiveSelected, listMail, MAIL_KEY, markRead, readMail, setArchived, setStarred } from './mail-store.js';

const folders = { inbox: 'Inbox', starred: 'Starred', drafts: 'Drafts', sent: 'Sent', archive: 'Archive' };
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

function composeUrl(key, id, page) {
  const params = new URLSearchParams({ [key]: id, folder: page.folder });
  if (page.query) params.set('q', page.query);
  if (page.unread) params.set('unread', '1');
  return `compose.html?${params}`;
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
    link.href = composeUrl('draft', row.id, page);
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

function starButton(id, subject, starred) {
  const button = el('button', 'inbox-star', starred ? '★' : '☆');
  button.type = 'button';
  button.dataset.mailStar = id;
  button.setAttribute('aria-label', `Star ${subject}`);
  button.setAttribute('aria-pressed', String(Boolean(starred)));
  button.title = starred ? 'Remove star' : 'Star conversation';
  return button;
}

function resultRow(row, page, draft, selecting) {
  const link = rowLink(row, page, draft);
  if (page.folder === 'drafts') return link;
  const wrap = el('div', 'inbox-result');
  if (selecting) {
    const label = el('label', 'inbox-select-row');
    const check = el('input');
    check.type = 'checkbox';
    check.dataset.mailCheck = row.id;
    check.setAttribute('aria-label', `Select ${row.subject}`);
    label.append(check);
    wrap.append(label, link);
  } else {
    wrap.append(link, starButton(row.id, row.subject, row.starred));
  }
  return wrap;
}

function messageCard(message) {
  const article = el('article', 'reader-card');
  article.dataset.messageId = message.id;
  const from = el('div', 'reader-from-block');
  from.append(el('div', 'reader-from-name', message.outgoing ? 'You' : message.fromName),
    el('div', 'reader-from-email', message.fromEmail), el('div', 'reader-from-meta', `To ${message.to}`));
  const header = el('header', 'reader-card-head');
  header.append(avatar(message.fromName, 'reader-avatar'), from, time(message.at, longDate, 'reader-time-block'));
  article.append(header, el('div', 'reader-body', message.body), el('footer', 'message-actions'));
  return article;
}

function renderThread(reader, thread, draft, page) {
  const toolbar = el('div', 'reader-toolbar');
  const back = el('a', 'card-action', 'Back to list');
  back.href = mailUrl({ ...page, thread: '' });
  back.dataset.mailBack = '';
  toolbar.append(back);
  if (!thread.messages[0].outgoing) {
    const unread = el('button', 'card-action', 'Mark as unread');
    unread.type = 'button';
    unread.dataset.mailMarkUnread = '';
    toolbar.append(unread);
  }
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
  reply.href = draft ? composeUrl('draft', draft.id, page) : composeUrl('reply', thread.id, page);
  const actions = el('div', 'inbox-reader-actions');
  actions.append(tags(thread.labels), starButton(thread.id, thread.subject, thread.starred), reply);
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
  const select = find('[data-mail-select]');
  const selectAll = find('[data-mail-all]');
  const archiveSelectedButton = find('[data-mail-selected-archive]');
  const selected = new Set();
  const actions = initMessageActions(root, 'mail');
  let selecting = false;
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

  function updateSelection() {
    const checks = [...results.querySelectorAll('[data-mail-check]')];
    const visible = new Set(checks.map(check => check.dataset.mailCheck));
    for (const id of selected) if (!visible.has(id)) selected.delete(id);
    for (const check of checks) check.checked = selected.has(check.dataset.mailCheck);
    selectAll.disabled = !checks.length;
    selectAll.checked = checks.length > 0 && selected.size === checks.length;
    selectAll.indeterminate = selected.size > 0 && selected.size < checks.length;
    archiveSelectedButton.disabled = selected.size === 0;
    archiveSelectedButton.textContent = selected.size ? `Archive selected (${selected.size})` : 'Archive selected';
  }

  function render({ open = false } = {}) {
    let state = readMail();
    const page = route();
    const thread = state.threads.find(item => item.id === page.thread);
    const message = new URLSearchParams(location.search).get('message');
    if (thread && message) {
      // Resolve the current folder even when the thread has moved since linking.
      const source = thread.messages.find(item => item.id === message);
      if (source) {
        page.folder = thread.archived ? 'archive' : source.outgoing ? 'sent' : 'inbox';
        const url = `${mailUrl(page)}&message=${encodeURIComponent(message)}`;
        if (new URL(url, location.href).href !== location.href) history.replaceState(history.state, '', url);
      }
    }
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
    if (page.folder !== 'inbox') selecting = false;
    select.hidden = page.folder !== 'inbox';
    select.setAttribute('aria-pressed', String(selecting));
    select.textContent = selecting ? 'Cancel' : 'Select';
    find('[data-mail-bulk]').hidden = !selecting;
    title.textContent = folders[page.folder];
    const rows = listMail(state, page.folder, page.query).filter(row => !page.unread || row.unread);
    results.replaceChildren(...rows.map(row => resultRow(row, page,
      state.drafts.some(item => item.threadId === row.threadId), selecting)));
    updateSelection();
    if (!rows.length) {
      const message = page.query || page.unread ? 'No matching conversations' : `No mail in ${folders[page.folder]}`;
      results.append(el('p', 'inbox-empty', message));
    }
    root.dataset.view = thread ? 'thread' : 'list';
    if (thread) renderThread(reader, thread, state.drafts.find(item => item.threadId === thread.id), page);
    else reader.replaceChildren(el('p', 'inbox-reader-empty', page.folder === 'drafts' ? 'Open a draft to continue writing.' : 'Select a conversation to read it.'));
    actions.render(thread);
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

  function changeSelection(event) {
    const target = event.target;
    if (target === selectAll) {
      selected.clear();
      if (target.checked) {
        for (const check of results.querySelectorAll('[data-mail-check]')) selected.add(check.dataset.mailCheck);
      }
    } else if (target.hasAttribute('data-mail-check')) {
      if (target.checked) selected.add(target.dataset.mailCheck);
      else selected.delete(target.dataset.mailCheck);
    } else return;
    updateSelection();
  }

  function moveSelection(page, receipt) {
    const ids = receipt ? receipt.ids : [...selected];
    const { token, changed, error } = archiveSelected(ids, receipt?.token);
    let nextUndo = null;
    if (receipt && error) nextUndo = { token, ids: ids.filter(id => !changed.includes(id)) };
    if (!receipt && changed.length) nextUndo = { token, ids: changed };
    const count = changed.length;
    const label = count === 1 ? 'conversation' : 'conversations';
    const action = receipt ? 'restored' : 'archived';
    const message = count ? `${count} ${label} ${action}.` : '';
    notice([message, error].filter(Boolean).join(' ') || 'No conversations to move.', nextUndo);
    selecting = !receipt && Boolean(error);
    navigate(mailUrl({ ...page, thread: '' }), null, true);
    (nextUndo ? undo : select).focus();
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
      selecting = false;
      notice();
      lastThread = target.dataset.thread;
      navigate(target.href, 'thread');
    } else if (target.hasAttribute('data-mail-back')) {
      event.preventDefault();
      lastThread = page.thread;
      if (history.state?.mailList) history.back();
      else navigate(target.href, 'row', true);
    } else if (target === select) {
      selecting = !selecting;
      notice();
      navigate(mailUrl({ ...page, thread: '' }), null, true);
    } else if (target === archiveSelectedButton || (target === undo && undoChange?.token)) {
      moveSelection(page, target === undo ? undoChange : null);
    } else if (target.hasAttribute('data-mail-star')) {
      const id = target.dataset.mailStar;
      const starred = target.getAttribute('aria-pressed') !== 'true';
      try {
        setStarred(id, starred);
        const area = reader.contains(target) ? reader : results;
        if (!starred && page.folder === 'starred' && page.thread === id) {
          navigate(mailUrl({ ...page, thread: '' }), null, true);
        } else render();
        const star = [...area.querySelectorAll('[data-mail-star]')].find(item => item.dataset.mailStar === id);
        (star || title).focus({ preventScroll: true });
        notice(starred ? 'Conversation starred.' : 'Star removed.');
      } catch (error) {
        notice(error.message);
      }
    } else if (target.hasAttribute('data-mail-mark-unread')) {
      try {
        markRead(page.thread, false);
        navigate(mailUrl({ ...page, thread: '' }), 'row', true);
        notice('Conversation marked as unread.');
      } catch (error) {
        notice(error.message);
      }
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
    if (actions.reveal()) return;
    if (thread) reader.querySelector('h2').focus();
    else focusRow(lastThread);
  }

  function refresh() {
    const active = document.activeElement;
    const area = reader.contains(active) ? reader : results.contains(active) ? results : null;
    render();
    if (active?.classList.contains('is-source') && actions.reveal()) return;
    if (!area) return;
    let next;
    if (active.hasAttribute('href')) {
      next = [...area.querySelectorAll('a[href]')].find(link => link.href === active.href);
    } else {
      const attr = ['data-mail-star', 'data-mail-check', 'data-mail-archive', 'data-mail-mark-unread']
        .find(name => active.hasAttribute(name));
      if (attr) next = [...area.querySelectorAll(`[${attr}]`)].find(control =>
        control.getAttribute(attr) === active.getAttribute(attr));
    }
    const fallback = area === reader ? reader.querySelector('h2') : title;
    (next || fallback || title).focus({ preventScroll: true });
  }

  function onStorage(event) {
    if (event.key === null || event.key.startsWith(MAIL_KEY)) refresh();
  }

  // The wide, three-pane inbox can open a conversation immediately. Smaller
  // screens start on the list and enter the reader by an explicit navigation.
  if (!location.search && reader.clientWidth > 0) {
    const rows = listMail(readMail(), 'inbox');
    const initial = rows.find(row => !row.unread) || rows[0];
    if (initial) history.replaceState(null, '', mailUrl({ ...route(), thread: initial.threadId }));
  }
  render({ open: true });
  actions.reveal();
  root.addEventListener('click', onClick);
  root.addEventListener('change', changeSelection);
  search.addEventListener('input', onSearch);
  window.addEventListener('popstate', onBack);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', onStorage);
  root.dataset.ready = 'true';
  return () => {
    actions.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', changeSelection);
    search.removeEventListener('input', onSearch);
    window.removeEventListener('popstate', onBack);
    window.removeEventListener('pageshow', refresh);
    window.removeEventListener('storage', onStorage);
    delete root.dataset.ready;
  };
}
