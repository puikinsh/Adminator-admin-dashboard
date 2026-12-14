import { afterEach, describe, expect, it } from 'vitest';
import template from '../src/email.html?raw';
import { initInbox } from '../src/assets/scripts/2026/inbox.js';
import { MAIL_KEY, prepareDraft, readMail, saveDraft, sendDraft } from '../src/assets/scripts/2026/mail-store.js';

const find = selector => document.querySelector(selector);
const rows = () => [...document.querySelectorAll('[data-mail-results] .mail-row')];
let dispose;
function mount(query = '') {
  dispose?.();
  history.replaceState(null, '', `/email.html${query}`);
  const html = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceChildren(html.querySelector('[data-inbox-page]'));
  dispose = initInbox();
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('Inbox', () => {
  it('uses real links to open threads, marks them read and restores list focus on Back', async () => {
    mount();
    expect(find('[data-inbox-page]').dataset.view).toBe('list');
    const launch = find('[data-thread="launch"]');
    expect(launch.getAttribute('href')).toBe('email.html?folder=inbox&thread=launch');
    expect(launch.classList.contains('is-unread')).toBe(true);
    launch.click();
    expect(find('[data-inbox-page]').dataset.view).toBe('thread');
    expect(document.activeElement).toBe(find('.reader-subject'));
    expect(find('.reader-subject').textContent).toContain('Q2 launch');
    expect(find('.reader-head a').getAttribute('href')).toBe('compose.html?reply=launch&folder=inbox');
    expect(readMail().threads.find(thread => thread.id === 'launch').unread).toBe(false);
    const back = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
    find('[data-mail-back]').click();
    await back;
    expect(find('[data-inbox-page]').dataset.view).toBe('list');
    expect(document.activeElement).toBe(find('[data-thread="launch"]'));
  });

  it('filters within a folder and restores the list on a folder change', () => {
    mount();
    find('[data-mail-unread]').click();
    expect(rows().length).toBe(5);
    expect(rows().every(row => row.classList.contains('is-unread'))).toBe(true);
    const search = find('[data-mail-search]');
    search.value = 'invoice';
    search.dispatchEvent(new Event('input'));
    expect(rows().map(row => row.dataset.thread)).toEqual(['invoice']);
    expect(location.search).toContain('q=invoice');
    find('[data-folder="sent"]').click();
    expect(search.value).toBe('');
    expect(find('[data-mail-unread]').hidden).toBe(true);
    expect(find('[data-mail-results]').textContent).toContain('No mail in Sent');
  });

  it('keeps the active filters when replying or resuming from the reader', () => {
    mount('?folder=inbox&q=Finance&unread=1&thread=invoice');
    const reply = find('.reader-head a');
    expect(reply.search).toBe('?reply=invoice&folder=inbox&q=Finance&unread=1');
    const draft = saveDraft({ ...prepareDraft({ reply: 'invoice' }), body: 'Checking totals' });
    window.dispatchEvent(new Event('pageshow'));
    expect(find('.reader-head a').search).toBe(`?draft=${draft.id}&folder=inbox&q=Finance&unread=1`);
  });

  it('archives a conversation and lets the user undo the move', () => {
    mount('?folder=inbox&thread=launch');
    find('[data-mail-archive]').click();
    expect(find('[data-thread="launch"]')).toBeNull();
    expect(find('[data-mail-status]').textContent).toBe('Thread archived.');
    expect(document.activeElement).toBe(find('[data-mail-undo]'));
    find('[data-mail-undo]').click();
    expect(find('.reader-subject').textContent).toContain('Q2 launch');
    expect(readMail().threads.find(thread => thread.id === 'launch').archived).toBe(false);
    find('[data-mail-archive]').click();
    find('[data-folder="archive"]').click();
    find('[data-thread="launch"]').click();
    expect(find('[data-mail-archive]').textContent).toBe('Move to inbox');
    find('[data-mail-archive]').click();
    expect(find('[data-mail-results]').textContent).toContain('No mail in Archive');
  });

  it('stars from the list, marks a read conversation unread, and restores the filtered route', () => {
    mount('?folder=inbox&q=statement');
    find('[data-mail-star="statement"]').click();
    mount('?folder=starred');
    expect(rows().map(row => row.dataset.thread)).toEqual(['statement']);
    rows()[0].click();
    find('[data-mail-mark-unread]').click();
    expect(find('[data-inbox-page]').dataset.view).toBe('list');
    expect(rows()[0].classList.contains('is-unread')).toBe(true);
    mount('?folder=inbox&q=statement&unread=1');
    expect(rows().map(row => row.dataset.thread)).toEqual(['statement']);
    find('[data-folder="starred"]').click();
    find('[data-mail-star="statement"]').click();
    expect(rows()).toHaveLength(0);
  });

  it('limits bulk archive and undo to matching selected rows while preserving reply drafts', () => {
    mount();
    const draft = saveDraft({ ...prepareDraft({ reply: 'invoice' }), body: 'Keep this draft' });
    find('[data-mail-select]').click();
    find('[data-mail-all]').click();
    const search = find('[data-mail-search]');
    search.value = 'Finance';
    search.dispatchEvent(new Event('input'));
    expect(find('[data-mail-selected-archive]').textContent).toBe('Archive selected (2)');
    find('[data-mail-check="statement"]').click();
    expect(find('[data-mail-all]').indeterminate).toBe(true);
    find('[data-mail-selected-archive]').click();
    expect(rows().map(row => row.dataset.thread)).toEqual(['statement']);
    expect(document.activeElement).toBe(find('[data-mail-undo]'));
    find('[data-mail-undo]').click();
    expect(rows().map(row => row.dataset.thread)).toEqual(['invoice', 'statement']);
    expect(readMail().drafts.map(item => item.id)).toEqual([draft.id]);
  });

  it('refreshes resumed drafts on browser return and renders the sent reply after a reload', () => {
    mount('?folder=inbox&thread=launch');
    const body = 'Ready for review.\n<details>Use the second option</details>';
    const draft = saveDraft({ ...prepareDraft({ reply: 'launch' }), body });
    window.dispatchEvent(new Event('pageshow'));
    expect(find('.inbox-draft-preview p').textContent).toBe(body);
    expect(find('.inbox-draft-preview details')).toBeNull();
    expect(find('.reader-head a').textContent).toBe('Resume draft');
    expect(find('.reader-head a').search).toContain(`draft=${draft.id}`);
    find('[data-folder="drafts"]').click();
    expect(rows()).toHaveLength(1);
    expect(rows()[0].getAttribute('href')).toBe(`compose.html?draft=${draft.id}&folder=drafts`);
    sendDraft(draft);
    window.dispatchEvent(new StorageEvent('storage', { key: `${MAIL_KEY}changed` }));
    expect(rows()).toHaveLength(0);
    find('[data-folder="sent"]').click();
    expect(rows()).toHaveLength(1);
    rows()[0].click();
    mount(location.search);
    expect(find('[data-folder="sent"]').getAttribute('aria-current')).toBe('page');
    expect(find('.reader-from-name').textContent).toBe('You');
    expect(find('.reader-body').textContent).toBe(body);
    expect(find('.reader-head a').textContent).toBe('Reply');
  });
});
