import { INVITE_ROLES } from './workspace-store.js';

export const roles = ['owner', ...INVITE_ROLES];
export const statuses = ['active', 'pending', 'suspended'];
export const columns = [
  ['name', 'Member'], ['role', 'Role'], ['department', 'Department'],
  ['status', 'Status'], ['lastActive', 'Last active'],
];
const allColumns = columns.map(([key]) => key);
const storageKey = 'adminator-member-views-v1';
const presets = [
  { name: 'All members', query: '' },
  { name: 'Active admins', query: 'role=admin&status=active' },
  { name: 'Pending invitations', query: 'status=pending' },
  { name: 'Suspended members', query: 'status=suspended' },
];
const custom = 'Custom view';

// Shared URLs and locally saved views use the same allowlisted settings.
// Keep row selections, workspace data and private view names out of the link.
export function readView(query) {
  const params = new URLSearchParams(query);
  const requested = params.get('columns')?.split(',') ?? [];
  const visible = allColumns.filter(key => requested.includes(key));
  const keys = visible.length ? [...new Set(['name', ...visible])] : allColumns;
  const sort = params.get('sort') || 'name';
  return {
    q: (params.get('q') || '').replace(/[\r\n]/g, '').slice(0, 254),
    role: roles.includes(params.get('role')) ? params.get('role') : '',
    status: statuses.includes(params.get('status')) ? params.get('status') : '',
    sort: keys.includes(sort) ? sort : 'name',
    direction: keys.includes(sort) && params.get('dir') === 'desc' ? -1 : 1,
    columns: keys,
    limit: ['25', '50'].includes(params.get('limit')) ? params.get('limit') : '10',
  };
}

export function viewQuery(view) {
  const params = new URLSearchParams();
  if (view.q) params.set('q', view.q);
  if (view.role) params.set('role', view.role);
  if (view.status) params.set('status', view.status);
  if (view.sort !== 'name') params.set('sort', view.sort);
  if (view.direction < 0) params.set('dir', 'desc');
  if (view.columns.length !== allColumns.length) params.set('columns', view.columns.join(','));
  if (view.limit !== '10') params.set('limit', view.limit);
  return params.toString();
}

function savedViews() {
  const names = new Set([custom, ...presets.map(view => view.name)].map(name => name.toLowerCase()));
  const views = [];
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(stored)) {
      for (const entry of stored) {
        if (typeof entry?.name !== 'string' || typeof entry.query !== 'string') continue;
        const name = entry.name.trim();
        if (!name || name.length > 40 || names.has(name.toLowerCase())) continue;
        names.add(name.toLowerCase());
        views.push({ name, query: viewQuery(readView(entry.query)) });
      }
    }
  } catch {
    // Invalid storage should not prevent filtering the directory.
  }
  return views;
}

export function mountViewTools({ host, sheet, show, close, notice, apply }) {
  const find = selector => host.querySelector(selector);
  const picker = find('[data-view-picker]');
  const remove = find('[data-delete-view]');
  const dialog = find('dialog');
  let saved;
  let current;
  let query;

  function refresh() {
    saved = savedViews();
    const group = document.createElement('optgroup');
    group.label = 'Saved views';
    for (const { name } of saved) group.append(new Option(name, name));
    const modified = new Option(custom, custom);
    modified.disabled = true;
    picker.replaceChildren(...presets.map(({ name }) => new Option(name, name)), modified);
    if (saved.length) picker.append(group);
  }

  function sync(view, preferred = current ? picker.value : '') {
    current = view;
    query = viewQuery(view);
    const matches = [...saved, ...presets].filter(item => item.query === query);
    picker.value = matches.find(item => item.name === preferred)?.name ?? matches[0]?.name ?? custom;
    remove.hidden = !saved.some(item => item.name === picker.value);
    const url = new URL(location.href);
    url.search = query;
    if (url.href !== location.href) {
      // Filtering and sharing still work if a browser throttles URL updates.
      try {
        history.replaceState(history.state, '', url);
      } catch {
        notice('The address could not update. Use Share view for a current link.');
      }
    }
  }

  function changeView() {
    const selected = [...presets, ...saved].find(item => item.name === picker.value);
    if (selected) apply(readView(selected.query));
  }

  function openForm(trigger, heading, intro, fields, submit, onSubmit) {
    sheet(heading, `<p class="md-intro"></p>
      <form class="md-form" data-view-form>${fields}
        <div class="md-form-actions">
          <button type="button" class="btn btn--ghost" data-close>Cancel</button>
          <button type="submit" class="btn btn--primary">${submit}</button>
        </div>
      </form>`);
    dialog.querySelector('.md-intro').textContent = intro;
    const form = dialog.querySelector('form');
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        onSubmit(new FormData(form));
      } catch (error) {
        dialog.querySelector('.md-error').textContent = error.message;
      }
    });
    show(trigger);
    form.querySelector('input, button').focus();
  }

  function persist(views) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(views));
    } catch {
      throw new Error('This browser could not save your views. You can still share a link.');
    }
    refresh();
  }

  function saveView() {
    openForm(this, 'Save view', 'Keep the current search, filters, columns, sort order and page size in this browser.',
      '<label class="field"><span class="field-label">View name</span><input class="input" name="view" autocomplete="off" placeholder="Design team" maxlength="40" required></label>',
      'Save view', data => {
        const name = data.get('view').trim();
        const latest = savedViews();
        if (!name || name.length > 40) throw new Error('Enter a view name of up to 40 characters.');
        if ([...presets, ...latest, { name: custom }].some(item => item.name.toLowerCase() === name.toLowerCase())) {
          throw new Error('That name is already in use. Choose another name.');
        }
        persist([{ name, query }, ...latest]);
        sync(current, name);
        close(true);
        notice('View saved in this browser.');
      });
  }

  function deleteView() {
    const name = picker.value;
    openForm(this, 'Delete view', `Remove “${name}” from this browser? Members will stay in the workspace.`,
      '', 'Delete view', () => {
        const latest = savedViews();
        const remaining = latest.filter(item => item.name !== name || item.query !== query);
        if (remaining.length !== latest.length) persist(remaining);
        close(true);
        apply(readView(''));
        picker.focus();
        notice('Saved view deleted.');
      });
  }

  function chooseColumns() {
    const fields = columns.slice(1).map(([key, title]) =>
      `<label class="md-column"><input name="column" type="checkbox" value="${key}" ${current.columns.includes(key) ? 'checked' : ''}>${title}</label>`
    ).join('');
    openForm(this, 'Columns', 'Choose fields for the table and CSV. Member names, emails and IDs stay in the export.',
      `<div class="md-column-list">${fields}</div>`, 'Apply columns', data => {
        const keys = ['name', ...data.getAll('column')];
        close(true);
        apply(readView(viewQuery({ ...current, columns: keys })), true);
      });
  }

  function shareView() {
    sheet('Share view', `<p class="md-intro">This link includes your search text and table settings. Anyone opening it sees results from their own workspace.</p>
      <div class="md-form">
        <label class="field"><span class="field-label">View link</span><input class="input" readonly></label>
        <div class="md-form-actions"><button type="button" class="btn btn--ghost" data-close>Done</button>
          <button type="button" class="btn btn--primary" data-copy-link>Copy link</button></div>
      </div>`);
    const url = new URL(location.pathname, location.href);
    url.search = query;
    const field = dialog.querySelector('input');
    const feedback = dialog.querySelector('.md-feedback');
    field.value = url.href;
    dialog.querySelector('[data-copy-link]').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(field.value);
        feedback.textContent = 'View link copied.';
      } catch {
        field.select();
        feedback.textContent = 'Select Copy in your browser to copy the highlighted link.';
      }
    });
    show(this);
    field.select();
  }

  function onStorage(event) {
    if (event.key !== null && event.key !== storageKey) return;
    const preferred = picker.value;
    refresh();
    sync(current, preferred);
  }

  refresh();
  picker.addEventListener('change', changeView);
  find('[data-save-view]').addEventListener('click', saveView);
  find('[data-columns]').addEventListener('click', chooseColumns);
  find('[data-share-view]').addEventListener('click', shareView);
  remove.addEventListener('click', deleteView);
  window.addEventListener('storage', onStorage);
  return { sync, destroy: () => window.removeEventListener('storage', onStorage) };
}
