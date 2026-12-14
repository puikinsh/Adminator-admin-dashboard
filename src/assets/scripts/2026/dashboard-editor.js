import { localize, t } from './i18n.js';
import '../../styles/2026/_dashboard-editor.scss';
import { pairedWidgets } from './dashboard-layout.js';

const catalog = {
  metrics: ['Key metrics', 'M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z'],
  visits: ['Site visits', 'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18'],
  monthly: ['Monthly stats', 'M3 4v16h18M7 14l4-5 4 2 6-7'],
  tasks: ['Tasks', 'M3 6l2 2 4-5m3 3h9M3 16l2 2 4-5m3 3h9'],
  sales: ['Sales report', 'M4 20v-6m8 6V4m8 16V9'],
  weather: ['Weather', 'M7 12a5 5 0 1 1 9-4M7 20a3 3 0 1 1 1-6 6 6 0 0 1 11-2 4 4 0 0 1-1 8Z'],
  chat: ['Quick chat', 'M3 4h18v13H9l-5 4v-4H3zM8 9h8m-8 4h5'],
  budget: ['AI spending', 'M3 6h16v13H3zM3 6l13-3v3m5 5h-6v4h6z'],
  inbox: ['Unread mail', 'M3 5h18v14H3zM3 5l9 8 9-8'],
};

const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const plus = icon('M5 12h14M12 5v14');

function row({ id, half }, index, list) {
  const [label, path] = catalog[id];
  return `<li data-layout-row="${id}">
    <span class="layout-grip" title="Drag to reorder" aria-hidden="true">${icon('M9 5v.1m6-.1v.1M9 12v.1m6-.1v.1M9 19v.1m6-.1v.1')}</span>
    <span class="layout-title">${icon(path)}${label}</span>
    <select class="select" aria-label="${t('Width of {name}', { name: t(label) })}" data-action="width">
      <option value="full">Full</option><option value="half"${half ? ' selected' : ''}>Half</option>
    </select>
    <button type="button" aria-label="${t('Move {name} up', { name: t(label) })}" data-action="up"${index ? '' : ' disabled'}>${icon('M5 15l7-7 7 7')}</button>
    <button type="button" aria-label="${t('Move {name} down', { name: t(label) })}" data-action="down"${index === list.length - 1 ? ' disabled' : ''}>${icon('M5 9l7 7 7-7')}</button>
    <button type="button" aria-label="${t('Remove {name}', { name: t(label) })}" data-action="remove" title="Remove widget">${icon('M5 12h14')}</button>
  </li>`;
}

// Pointer capture keeps the grip usable on touch screens as well as with a mouse.
function enableDragging(list, move) {
  let drag;
  function clear() {
    drag?.row.classList.remove('is-moving');
    drag?.target?.classList.remove('drop-above', 'drop-below');
    drag = null;
  }
  list.addEventListener('pointerdown', event => {
    const grip = event.target.closest('.layout-grip');
    if (!grip || event.button || drag) return;
    const row = grip.closest('li');
    drag = { row, pointer: event.pointerId, rows: [...list.children] };
    row.classList.add('is-moving');
    grip.setPointerCapture(event.pointerId);
  });
  list.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.pointer) return;
    const { rows, row } = drag;
    const index = rows.findIndex(el => el.getBoundingClientRect().bottom >= event.clientY);
    const target = rows[index < 0 ? rows.length - 1 : index];
    drag.target?.classList.remove('drop-above', 'drop-below');
    drag.target = target;
    if (target !== row) target.classList.add(rows.indexOf(target) > rows.indexOf(row) ? 'drop-below' : 'drop-above');
  });
  list.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.pointer) return;
    const { row, target, rows } = drag;
    clear();
    if (target && target !== row) move(rows.indexOf(row), rows.indexOf(target));
  });
  list.addEventListener('lostpointercapture', clear);
}

export function openLayoutEditor({ defaults, layout, canDelete, getState, save }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'layout-editor';
  dialog.setAttribute('aria-labelledby', 'layout-heading');
  dialog.innerHTML = `
    <form>
      <header>
        <h2 id="layout-heading">Customize dashboard</h2>
        <button type="button" aria-label="Close editor" data-cancel>${icon('M6 6l12 12M18 6 6 18')}</button>
      </header>
      <div class="layout-scroll">
        <div class="layout-options">
          <label class="field"><span class="field-label">Layout name</span>
            <input class="input" type="text" maxlength="40" autocomplete="off" required data-name>
          </label>
          <label class="layout-copy"><input type="checkbox" data-copy>Save as new layout</label>
          <button type="button" class="layout-delete" data-delete hidden>Delete layout</button>
        </div>
        <div class="layout-workspace">
          <div>
            <h3>Widgets <span data-count></span></h3>
            <ul data-rows></ul>
            <div class="layout-add"><h3>Add widgets</h3><div data-available></div></div>
          </div>
          <aside>
            <h3>Desktop preview</h3>
            <div data-preview></div>
            <p>Two adjacent half-width widgets share a row. Widgets stack on smaller screens.</p>
            <p>Layouts stay in this browser.</p>
          </aside>
        </div>
      </div>
      <div class="layout-status" role="status"></div>
      <div class="layout-error" role="alert"></div>
      <footer>
        <button type="button" data-reset>Restore defaults</button>
        <button type="button" class="btn btn--ghost" data-cancel>Cancel</button>
        <button type="submit" class="btn btn--primary">Save layout</button>
      </footer>
      <div class="layout-confirm" hidden>
        <span>Delete this layout and discard its changes?</span>
        <button type="button" class="btn btn--ghost" data-keep>Keep</button>
        <button type="button" class="btn btn--primary" data-confirm>Delete layout</button>
      </div>
    </form>`;

  localize(dialog);
  const find = selector => dialog.querySelector(selector);
  const input = find('[data-name]');
  const copy = find('[data-copy]');
  const list = find('[data-rows]');
  const error = find('.layout-error');
  const status = find('.layout-status');
  const remove = find('[data-delete]');
  let items = layout.items.map(item => ({ ...item }));
  input.value = layout.name;
  remove.hidden = !canDelete;

  function preview() {
    const paired = pairedWidgets(items);
    find('[data-preview]').innerHTML = items.map(({ id }) => {
      const [name, path] = catalog[id];
      return `<div class="layout-sample${paired.has(id) ? '' : ' is-wide'}">${icon(path)}${name}</div>`;
    }).join('');
  }

  function render() {
    // All labels, icons and identifiers in these templates come from the catalog.
    find('[data-count]').textContent = items.length;
    list.innerHTML = items.map(row).join('');
    const available = Object.keys(catalog).filter(id => !items.some(item => item.id === id));
    find('.layout-add').hidden = !available.length;
    find('[data-available]').innerHTML = available.map(id =>
      `<button type="button" class="btn btn--ghost" data-add="${id}">${plus}${catalog[id][0]}</button>`
    ).join('');
    preview();
    localize(list);
    localize(find('[data-available]'));
    localize(find('[data-preview]'));
    error.textContent = items.length ? '' : 'Add at least one widget to your dashboard.';
    find('[type="submit"]').disabled = !items.length;
  }

  function move(from, to) {
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    render();
    const action = (to < from && to > 0) || to === items.length - 1 ? 'up' : 'down';
    list.children[to].querySelector(`[data-action="${action}"]`).focus();
    status.textContent = `${catalog[item.id][0]} moved to position ${to + 1} of ${items.length}.`;
  }
  enableDragging(list, move);
  list.addEventListener('change', event => {
    const item = items.find(entry => entry.id === event.target.closest('li').dataset.layoutRow);
    item.half = event.target.value === 'half';
    preview();
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const index = [...list.children].indexOf(button.closest('li'));
    if (button.dataset.action === 'remove') {
      const [removed] = items.splice(index, 1);
      render();
      const adjacent = list.children[index] || list.lastElementChild;
      (adjacent?.querySelector('[data-action="remove"]') || find(`[data-add="${removed.id}"]`)).focus();
      status.textContent = `${catalog[removed.id][0]} removed.`;
    } else move(index, index + (button.dataset.action === 'up' ? -1 : 1));
  });
  find('[data-available]').addEventListener('click', event => {
    const id = event.target.closest('button')?.dataset.add;
    if (!id) return;
    items.push({ id, half: defaults.find(item => item.id === id)?.half ?? true });
    render();
    list.lastElementChild.querySelector('select').focus();
    status.textContent = `${catalog[id][0]} added.`;
  });
  copy.addEventListener('change', () => {
    if (!copy.checked) input.value = layout.name;
    else if (input.value.trim() === layout.name) input.value = '';
    remove.hidden = copy.checked || !canDelete;
    input.focus();
    input.select();
  });
  find('[data-reset]').addEventListener('click', () => {
    items = defaults.map(item => ({ ...item }));
    render();
    status.textContent = 'Default widgets restored. Save to apply.';
  });
  function confirmDelete(show) {
    find('.layout-confirm').hidden = !show;
    find('.layout-scroll').inert = show;
    if (show) error.textContent = '';
    find('footer').hidden = show;
    (show ? find('[data-keep]') : remove).focus();
  }
  remove.addEventListener('click', () => confirmDelete(true));
  find('[data-keep]').addEventListener('click', () => confirmDelete(false));
  find('[data-confirm]').addEventListener('click', () => {
    const { layouts } = getState();
    const remaining = layouts.filter(item => item.name !== layout.name);
    const latest = layouts.find(item => item.name === layout.name);
    if (!remaining.length || JSON.stringify(latest) !== JSON.stringify(layout)) {
      confirmDelete(false);
      error.textContent = 'Layouts changed in another tab. Reopen the editor to review them.';
      return;
    }
    save({ active: remaining[0].name, layouts: remaining });
    dialog.close();
  });
  find('form').addEventListener('submit', event => {
    event.preventDefault();
    if (!items.length || !find('.layout-confirm').hidden) return;
    const name = input.value.trim();
    const { layouts } = getState();
    const index = copy.checked ? layouts.length : layouts.findIndex(item => item.name === layout.name);
    if (!name || layouts.some((entry, i) => i !== index && entry.name.toLowerCase() === name.toLowerCase())) {
      error.textContent = name ? 'A layout with that name already exists.' : 'Enter a layout name.';
      input.focus();
      return;
    }
    if (!copy.checked && JSON.stringify(layouts[index]) !== JSON.stringify(layout)) {
      error.textContent = 'Layout changed in another tab. Save as a new layout to keep your edits.';
      return;
    }
    const next = [...layouts];
    next[index] = { name, items };
    save({ active: name, layouts: next });
    dialog.close();
  });
  dialog.querySelectorAll('[data-cancel]').forEach(button => button.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  render();
  document.body.append(dialog);
  try {
    dialog.showModal();
  } catch (reason) {
    dialog.remove();
    throw reason;
  }
}
