import { describe, expect, it, vi } from 'vitest';
import { deleteProject, isSampleProject, PROJECT_KEY, readProjects, saveProject } from '../src/assets/scripts/2026/project-store.js';
import { deleteTask, readTasks, saveTask, TASK_KEY } from '../src/assets/scripts/2026/task-store.js';

const fields = {
  title: 'Review launch checklist', assigneeId: 'USR-1042', completed: false,
  dueDate: '2026-12-17', startDate: '2026-12-15', projectId: 'project-website',
  stage: 'doing', priority: 'high', milestone: false, notes: 'Start with the three items marked urgent.',
};
const source = { kind: 'chat', threadId: 'sara', messageId: 'sample-1' };

describe('project records', () => {
  it('creates and renames a project without changing task references', () => {
    const project = saveProject(null, { name: '  Winter sale   ' });
    expect(project.name).toBe('Winter sale');
    expect(isSampleProject(project.id)).toBe(false);
    const task = saveTask(null, { ...fields, projectId: project.id });
    const renamed = saveProject(project, { name: 'Stock clearance' });
    expect(readProjects()).toContainEqual({ ...project, name: 'Stock clearance' });
    expect(readTasks()).toContainEqual(task);
    expect(() => saveProject(project, { name: 'Stale' })).toThrow(/changed/);
    expect(() => deleteProject(project)).toThrow(/changed/);
    expect(() => deleteProject(renamed)).toThrow(/all tasks/);
    saveTask(task, { ...task, projectId: fields.projectId });
    deleteProject(renamed);
    expect(readProjects()).not.toContainEqual(renamed);
    expect(() => saveTask(null, { ...fields, projectId: project.id })).toThrow(/project/);
    expect(() => saveProject(renamed, { name: 'Resurrect' })).toThrow(/changed/);
  });

  it('protects sample projects, rejects invalid names and skips damaged entries', () => {
    const [sample] = readProjects();
    expect(isSampleProject(sample.id)).toBe(true);
    expect(() => deleteProject(sample)).toThrow(/Sample/);
    for (const name of ['', ' ', 'x'.repeat(81), sample.name.toUpperCase()]) {
      expect(() => saveProject(null, { name })).toThrow();
    }
    const project = saveProject(null, { name: 'Beta release' });
    localStorage.setItem(PROJECT_KEY + sample.id, '{bad');
    localStorage.setItem(`${PROJECT_KEY}project-unknown`, JSON.stringify(project));
    expect(readProjects()).toContainEqual(sample);
    expect(readProjects().filter(item => item.name === project.name)).toEqual([project]);
  });

  it('reports failed writes and keeps the original name', () => {
    const [sample] = readProjects();
    const owner = Object.hasOwn(localStorage, 'setItem') ? localStorage : Object.getPrototypeOf(localStorage);
    vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Quota'); });
    expect(() => saveProject(sample, { name: 'Updated' })).toThrow(/Unable to save/);
    expect(readProjects()).toContainEqual(sample);
  });
});

describe('project tasks', () => {
  it('lets every sample task be edited using its published dates and assignee', () => {
    for (const task of readTasks().filter(item => item.projectId)) {
      expect(saveTask(task, task)).toEqual(task);
    }
  });

  it('keeps board status and completion in sync in either direction', () => {
    const task = saveTask(null, fields);
    const done = saveTask(task, { ...task, stage: 'done' });
    expect(done).toEqual({ ...task, completed: true, stage: 'done' });
    const reopened = saveTask(done, { ...done, completed: false });
    expect(reopened).toEqual({ ...task, stage: 'todo' });
    const completed = saveTask(reopened, { ...reopened, completed: true });
    const review = saveTask(completed, { ...completed, stage: 'review' });
    expect(review).toEqual({ ...task, stage: 'review' });
    expect(readTasks()).toContainEqual(review);
  });

  it('keeps milestones on their due date after rescheduling and retains a single source link', () => {
    const task = saveTask(null, { ...fields, source, milestone: true });
    expect(task.startDate).toBe(task.dueDate);
    const revised = saveTask(task, { ...fields, milestone: true, dueDate: '2026-12-20' });
    expect(revised).toMatchObject({ startDate: '2026-12-20', source });
    expect(() => saveTask(null, { ...fields, source })).toThrow(/already exists/);
    deleteTask(revised);
    expect(localStorage.getItem(TASK_KEY + task.id)).toBeNull();
    expect(saveTask(null, { ...fields, source }).source).toEqual(source);
  });

  it('rejects invalid scheduling, status, priority, notes and source values', () => {
    for (const change of [{ startDate: '2026-12-30' }, { startDate: '2026-02-29' }, { priority: 'urgent' },
      { milestone: 'false' }, { stage: 'toString' }, { projectId: 'project-missing' }, { notes: 'x'.repeat(2001) },
      { source: { ...source, messageId: 'unsafe?' } }]) {
      expect(() => saveTask(null, { ...fields, ...change })).toThrow();
    }
    expect(localStorage.length).toBe(0);
  });

  it('detects stale board edits and preserves deletion of a sample after reload', async () => {
    const sample = readTasks().find(task => task.projectId);
    const changed = saveTask(sample, { ...sample, notes: 'New requirements' });
    expect(() => deleteTask(sample)).toThrow(/changed/);
    expect(() => saveTask(sample, { ...sample, priority: 'low' })).toThrow(/changed/);
    deleteTask(changed);
    vi.resetModules();
    const store = await import('../src/assets/scripts/2026/task-store.js');
    expect(store.readTasks().some(task => task.id === sample.id)).toBe(false);
    expect(() => store.saveTask(changed, { ...changed, completed: true })).toThrow(/changed/);
  });
});
