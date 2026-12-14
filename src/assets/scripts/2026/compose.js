import { t } from './i18n.js';
import '../../styles/2026/_compose.scss';
import {
  MAIL_KEY, MAIL_USER, discardDraft, prepareDraft, readMail, saveDraft, sendDraft,
} from './mail-store.js';

function mailLink(folder, thread, source) {
  const params = new URLSearchParams({ folder });
  if (thread) params.set('thread', thread);
  if (source?.get('folder') === folder) {
    if (source.get('q')) params.set('q', source.get('q'));
    if (folder === 'inbox' && source.get('unread') === '1') params.set('unread', '1');
  }
  return `email.html?${params}`;
}

export function initCompose(navigate = href => window.location.assign(href)) {
  const root = document.querySelector('[data-compose-page]');
  if (!root || root.dataset.ready) return;

  const find = name => root.querySelector(`[data-compose-${name}]`);
  const template = find('template');
  const form = template.content.firstElementChild.cloneNode(true);
  template.after(form);
  const { to, subject, body } = form.elements;
  const back = find('back');
  const error = find('error');
  const recover = find('recover');
  const status = find('status');
  const confirm = find('confirm');
  let draft;
  let thread;
  let dirty = false;
  let finished = false;

  function setDirty(value) {
    dirty = value;
    if (value) window.addEventListener('beforeunload', warnUnsaved);
    else window.removeEventListener('beforeunload', warnUnsaved);
  }

  function warnUnsaved(event) {
    event.preventDefault();
    event.returnValue = '';
  }

  function useDraftUrl() {
    // The persisted ID distinguishes this editor from a fresh reply after it is sent.
    const url = new URL(window.location.href);
    if (url.searchParams.get('draft') !== draft.id) {
      url.searchParams.delete('reply');
      url.searchParams.set('draft', draft.id);
      history.replaceState(history.state, '', url);
    }
  }

  function restore() {
    if (dirty) return;
    const params = new URLSearchParams(window.location.search);
    try {
      if (params.get('draft') === '' || params.get('reply') === '') throw new Error('This mail link is incomplete.');
      draft = prepareDraft({ reply: params.get('reply'), draft: params.get('draft') });
      thread = draft.threadId ? readMail().threads.find(item => item.id === draft.threadId) : null;
      finished = false;
      const threadFolder = thread?.messages[0]?.outgoing ? 'sent' : 'inbox';
      const source = params.get('folder');
      const folder = source === 'starred' && thread?.starred ? 'starred'
        : source === 'sent' ? 'sent' : thread?.archived ? 'archive' : threadFolder;
      back.href = mailLink(folder, thread?.id, params);
      back.textContent = thread ? t('Back to thread') : t('Back to inbox');
      find('title').textContent = thread ? t('Reply') : t('Compose');
      find('sender').textContent = MAIL_USER.name;
      find('address').textContent = MAIL_USER.email;
      to.value = draft.to;
      subject.value = draft.subject;
      body.value = draft.body;
      to.readOnly = Boolean(thread);
      subject.readOnly = Boolean(thread);
      find('to-field').hidden = Boolean(thread);
      find('subject-field').hidden = Boolean(thread);
      find('reply-headers').hidden = !thread;
      if (thread) {
        find('reply-to').textContent = draft.to;
        find('reply-subject').textContent = draft.subject;
      }
      const previous = thread?.messages[thread.messages.length - 1];
      find('original').hidden = !previous;
      if (previous) {
        find('author').textContent = previous.fromName;
        find('quote').textContent = previous.body;
      }
      if (draft.revision) useDraftUrl();
      status.textContent = draft.revision ? t('Draft saved in this browser') : '';
      find('discard').hidden = !draft.revision;
      confirm.hidden = true;
      error.textContent = '';
      recover.hidden = true;
      form.hidden = false;
    } catch (reason) {
      finished = true;
      form.hidden = true;
      recover.href = mailLink('sent');
      recover.textContent = t('Open Sent');
      error.textContent = t(reason.message);
      recover.hidden = false;
    }
  }

  function save() {
    if (finished) return false;
    const changed = draft.to !== to.value || draft.subject !== subject.value || draft.body !== body.value;
    if (!changed && !dirty) return true;
    try {
      draft = saveDraft({ ...draft, to: to.value, subject: subject.value, body: body.value });
      setDirty(false);
      useDraftUrl();
      find('discard').hidden = false;
      error.textContent = '';
      recover.hidden = true;
      if (!status.textContent) status.textContent = t('Draft saved in this browser');
      return true;
    } catch (reason) {
      setDirty(true);
      status.textContent = '';
      recover.href = mailLink('drafts');
      recover.textContent = t('Open drafts');
      error.textContent = t(reason.message);
      recover.hidden = false;
      return false;
    }
  }

  function draftsLink() {
    return mailLink('drafts', null, new URLSearchParams(location.search));
  }

  function depart(href) {
    finished = true;
    setDirty(false);
    navigate(href);
  }

  function onSubmit(event) {
    event.preventDefault();
    if (finished || !form.reportValidity() || !save()) return;
    try {
      const threadId = sendDraft(draft);
      depart(mailLink('sent', threadId));
    } catch (reason) {
      error.textContent = t(reason.message);
    }
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button || finished) return;
    if (button === find('close') && save()) {
      depart(thread ? back.getAttribute('href') : draft.revision ? draftsLink() : mailLink('inbox'));
    } else if (button === find('discard')) {
      confirm.hidden = false;
      find('keep').focus();
    } else if (button === find('keep')) {
      confirm.hidden = true;
      find('discard').focus();
    } else if (button === find('delete')) {
      try {
        discardDraft(draft);
        depart(thread ? back.getAttribute('href') : draftsLink());
      } catch (reason) {
        error.textContent = t(reason.message);
      }
    }
  }

  function onStorage(event) {
    if (event.key === null || event.key?.startsWith(MAIL_KEY)) restore();
  }

  function onPageShow(event) {
    if (event.persisted) restore();
  }

  form.addEventListener('input', save);
  form.addEventListener('submit', onSubmit);
  form.addEventListener('click', onClick);
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', onPageShow);
  restore();
  find('loading').hidden = true;
  root.dataset.ready = 'true';

  return () => {
    form.removeEventListener('input', save);
    form.removeEventListener('submit', onSubmit);
    form.removeEventListener('click', onClick);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', onPageShow);
    setDirty(false);
    form.remove();
    find('loading').hidden = false;
    delete root.dataset.ready;
  };
}
