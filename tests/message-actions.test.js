import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import inbox from '../src/email.html?raw';
import chat from '../src/chat.html?raw';
import { initInbox } from '../src/assets/scripts/2026/inbox.js';
import { initChat } from '../src/assets/scripts/2026/chat.js';
import { prepareDraft, saveDraft, sendDraft, setArchived } from '../src/assets/scripts/2026/mail-store.js';
import { readChats, saveChatDraft, sendChatDraft } from '../src/assets/scripts/2026/chat-store.js';
import { readTasks, saveTask, TASK_KEY } from '../src/assets/scripts/2026/task-store.js';
import { CALENDAR_KEY, readEvents, writeEvent } from '../src/assets/scripts/2026/calendar-store.js';
import { sourceHref, validSource } from '../src/assets/scripts/2026/message-source.js';

const find = selector => document.querySelector(selector);
const message = id => find(`article[data-message-id="${id}"]`);
const field = name => find('dialog[open] form').elements.namedItem(name);
const submit = () => find('dialog[open] [type="submit"]').click();
const action = (id, type) => message(id).querySelector(`[data-message-action="${type}"]`);
const launch = { kind: 'mail', threadId: 'launch', messageId: 'sample-launch' };
let dispose;

function mount(url) {
  dispose?.();
  history.replaceState(null, '', `/${url}`);
  const mail = url.startsWith('email');
  document.body.innerHTML = new DOMParser().parseFromString(mail ? inbox : chat, 'text/html').body.innerHTML;
  dispose = mail ? initInbox() : initChat();
}

beforeEach(() => {
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag, options) => {
    const element = create(tag, options);
    if (tag === 'dialog') {
      element.showModal = () => { element.open = true; };
      element.close = () => { element.open = false; element.dispatchEvent(new Event('close')); };
    }
    return element;
  });
});

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('Connected messages', () => {
  it('creates a project task from one email, retains a draft and locates the original after archiving', () => {
    const draft = saveDraft({ ...prepareDraft({ reply: 'dependencies' }), body: 'Still editing' });
    mount('email.html?thread=dependencies');
    const id = 'sample-dependencies-2';
    action(id, 'task').click();
    expect(field('title').value).toContain('Looks great, Leo');
    field('title').value = 'Check dark mode';
    field('project').value = 'project-website';
    field('project').dispatchEvent(new Event('change'));
    field('assignee').value = 'USR-1042';
    submit();
    const task = readTasks().find(item => item.source);
    expect(task).toMatchObject({
      title: 'Check dark mode', projectId: 'project-website', assigneeId: 'USR-1042',
      source: { kind: 'mail', threadId: 'dependencies', messageId: id },
    });
    expect(document.activeElement).toBe(action(id, 'task'));
    expect(action(id, 'task').getAttribute('href')).toBe(`projects.html?project=project-website&task=${task.id}`);
    expect(action('sample-dependencies', 'task').tagName).toBe('BUTTON');
    setArchived('dependencies', true);
    mount(sourceHref(task.source));
    expect(message(id).classList.contains('is-source')).toBe(true);
    expect(document.activeElement).toBe(message(id));
    expect(find('[data-folder="archive"]').getAttribute('aria-current')).toBe('page');
    expect(find('.inbox-draft-preview p').textContent).toBe(draft.body);
    expect(action(id, 'task').getAttribute('aria-label')).toBe('Open task');
  });

  it('keeps unsent chat text and links one event and one personal task to the same saved message', () => {
    const draft = saveChatDraft('USR-1033', null, `<b>Next steps</b>\n${'🚀'.repeat(100)}`);
    sendChatDraft('USR-1033', draft);
    saveChatDraft('USR-1033', null, 'Save this for later');
    mount('chat.html?thread=USR-1033');
    action(draft.id, 'event').click();
    expect(field('title').value).toMatch(/^<b>Next steps<\/b> /);
    expect(field('title').value.length).toBeLessThanOrEqual(160);
    expect(field('title').value).not.toMatch(/[\uD800-\uDBFF]$/);
    field('startDate').value = '2027-01-04';
    field('endDate').value = '2027-01-04';
    field('startTime').value = '10:00';
    field('endTime').value = '10:45';
    submit();
    const event = readEvents().find(item => item.source);
    expect(event).toMatchObject({
      start: '2027-01-04T10:00', end: '2027-01-04T10:45',
      source: { kind: 'chat', threadId: 'USR-1033', messageId: draft.id },
    });
    action(draft.id, 'task').click();
    submit();
    const task = readTasks().find(item => item.source);
    expect(task.source).toEqual(event.source);
    mount(sourceHref(event.source));
    expect(find('article.is-source')).toBe(message(draft.id));
    expect(find('[data-chat-input]').value).toBe('Save this for later');
    expect(action(draft.id, 'task').getAttribute('href')).toBe(`calendar.html?task=${task.id}`);
    expect(action(draft.id, 'event').getAttribute('href')).toBe(`calendar.html?event=${event.id}`);
    expect(find('article b')).toBeNull();
    writeEvent(event, null);
    window.dispatchEvent(new StorageEvent('storage', { key: CALENDAR_KEY + event.id }));
    expect(action(draft.id, 'event').tagName).toBe('BUTTON');
    expect(action(draft.id, 'task').tagName).toBe('A');
  });

  it('opens the precise sent email and leaves no links after cancellation', () => {
    const reply = { ...prepareDraft({ reply: 'launch' }), body: 'Keep this review on Tuesday.' };
    sendDraft(reply);
    mount(sourceHref({ ...launch, messageId: reply.id }));
    expect(find('[data-folder="sent"]').getAttribute('aria-current')).toBe('page');
    expect(find('article.is-source')).toBe(message(reply.id));
    action(reply.id, 'event').click();
    expect(field('title').value).toBe(reply.body);
    find('[data-calendar-cancel]').click();
    expect(document.activeElement).toBe(action(reply.id, 'event'));
    action(launch.messageId, 'event').click();
    expect(field('title').value).toContain('Q2 launch plan');
    find('[data-calendar-cancel]').click();
    expect(readEvents().filter(item => item.source)).toEqual([]);
  });

  it('does not duplicate a task saved in another tab or lose the local editor', () => {
    mount('email.html?thread=launch');
    action(launch.messageId, 'task').click();
    field('title').value = 'Here';
    const task = saveTask(null, { title: 'There', dueDate: '2027-02-01', source: launch, assigneeId: '', completed: false });
    window.dispatchEvent(new StorageEvent('storage', { key: TASK_KEY + task.id }));
    submit();
    expect(field('title').value).toBe('Here');
    expect(find('.task-editor-error').textContent).toMatch(/already exists/);
    expect(readTasks().filter(item => item.source)).toEqual([task]);
    field('cancel').click();
    expect(document.activeElement).toBe(action(launch.messageId, 'task'));
    expect(document.activeElement.getAttribute('aria-label')).toBe('Open task');
  });

  it('rejects invalid source links and uses stable identifiers for seeded messages', () => {
    const id = readChats().find(item => item.id === 'sara').messages[0].id;
    const link = sourceHref({ kind: 'chat', threadId: 'sara', messageId: id });
    mount(link);
    expect(find('article.is-source .chat-bub').textContent).toContain('Q2 launch deck');
    for (const change of [{ kind: 'external' }, { messageId: '' }, { threadId: '?q=1' }, { messageId: {} }]) {
      const bad = { ...launch, ...change };
      expect(validSource(bad)).toBe(false);
      expect(sourceHref(bad)).toBe('');
      expect(() => writeEvent(null, { ...readEvents()[0], source: bad })).toThrow(/message link/);
    }
  });
});
