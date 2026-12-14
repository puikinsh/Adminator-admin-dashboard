import { afterEach, describe, expect, it, vi } from 'vitest';
import template from '../src/projects.html?raw';
import { initProjects } from '../src/assets/scripts/2026/projects.js';
import { readTasks, saveTask, TASK_KEY } from '../src/assets/scripts/2026/task-store.js';
import { projectTimeline } from '../src/assets/scripts/2026/project-views.js';

let dispose;
const find = query => document.querySelector(query);
const all = query => document.querySelectorAll(query);

function mount(params = '') {
  history.replaceState(null, '', `/projects.html${params}`);
  const page = new DOMParser().parseFromString(template, 'text/html');
  document.body.replaceWith(page.body);
  const create = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag, options) => {
    const element = create(tag, options);
    if (tag === 'dialog') {
      element.showModal = () => { element.open = true; };
      element.close = () => { element.open = false; element.dispatchEvent(new Event('close')); };
    }
    return element;
  });
  dispose = initProjects();
  return find('.task-editor');
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
});

describe('Projects', () => {
  it('combines assignee, milestone and text filters without changing overall progress', () => {
    mount();
    const count = find('[data-project-count]').textContent;
    const people = find('[data-project-assignee]');
    people.value = 'USR-1043';
    people.dispatchEvent(new Event('change'));
    find('[data-project-milestones]').click();
    expect(all('.project-card')).toHaveLength(1);
    expect(find('.project-card').dataset.taskId).toBe('task-launch');
    find('[data-project-view="timeline"]').click();
    expect(all('.project-diamond')).toHaveLength(1);
    expect(location.search).toContain('view=timeline');
    const search = find('[data-project-search]');
    search.value = 'no such task';
    search.dispatchEvent(new Event('input'));
    find('[data-clear]').click();
    expect(all('.project-line[data-task-id]')).toHaveLength(10);
    expect(find('[data-project-count]').textContent).toBe(count);
    expect(document.activeElement).toBe(search);
  });

  it('opens the actual project from a task link and restores focus when the editor closes', () => {
    const dialog = mount('?project=project-website&task=task-beta');
    expect(dialog.open).toBe(true);
    expect(find('[data-project-picker]').value).toBe('project-mobile');
    expect(dialog.querySelector('[name="title"]').value).toBe('Open the beta to testers');
    dialog.close();
    expect(location.search).toBe('?project=project-mobile');
    expect(document.activeElement.dataset.edit).toBe('task-beta');
  });

  it('drops unknown task identifiers without using them as selectors', () => {
    expect(mount('?task=%22%5D').open).toBe(false);
    expect(find('[data-project-notice]').textContent).toContain('no longer');
    expect(location.search).not.toContain('task=');
  });

  it('keeps unsaved changes in an open editor and refreshes the board on another tab’s save', () => {
    const dialog = mount('?task=task-stories');
    const input = dialog.querySelector('[name="title"]');
    input.value = 'My version';
    const original = readTasks().find(item => item.id === 'task-stories');
    const task = saveTask(original, { ...original, title: '<em>Other edit</em>', stage: 'done' });
    window.dispatchEvent(new StorageEvent('storage', { key: TASK_KEY + task.id }));
    const revised = find('[data-stage="done"] [data-edit="task-stories"]');
    expect(revised.textContent).toContain(task.title);
    expect(revised.querySelector('em')).toBeNull();
    dialog.querySelector('[type="submit"]').click();
    expect(input.value).toBe('My version');
    expect(dialog.querySelector('[role="alert"]').textContent).toMatch(/changed/);
    expect(dialog.open).toBe(true);
  });

  it('keeps civil days proportional across year boundaries and centers a single milestone', () => {
    const task = { ...readTasks().find(item => item.id === 'task-navigation'), person: 'Sara Kim' };
    const milestone = { ...task, id: 'task-other', startDate: '2027-01-02', dueDate: '2027-01-02', milestone: true };
    const dates = projectTimeline([milestone, { ...task, startDate: '2026-12-30', dueDate: '2026-12-31' }]);
    expect(dates.querySelector('.project-bar').style.width).toBe('50%');
    expect(dates.querySelector('.project-diamond').style.left).toBe('87.5%');
    const one = projectTimeline([milestone]);
    expect(one.querySelector('.project-diamond').style.left).toBe('50%');
    expect(one.querySelectorAll('.project-axis .project-track > span')).toHaveLength(1);
  });
});
