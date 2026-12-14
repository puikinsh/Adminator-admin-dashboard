import { t } from './i18n.js';
const key = 'adminator-dashboard-layouts-v1';
const initialName = 'Overview';

// The original markup is the source of truth for available widgets and defaults.
export function readLayouts(widgets, defaults) {
  const fallback = { active: initialName, layouts: [{ name: initialName, items: defaults }] };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!Array.isArray(saved?.layouts)) return fallback;
    const names = new Set();
    const layouts = [];
    for (const layout of saved.layouts) {
      if (typeof layout?.name !== 'string' || !Array.isArray(layout.items)) continue;
      const name = layout.name.trim();
      if (!name || name.length > 40 || names.has(name.toLowerCase())) continue;
      const seen = new Set();
      const items = [];
      for (const item of layout.items) {
        if (!widgets.has(item?.id) || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push({ id: item.id, half: item.half === true });
      }
      if (!items.length) continue;
      layouts.push({ name, items });
      names.add(name.toLowerCase());
    }
    if (!layouts.length) return fallback;
    const active = layouts.find(layout => layout.name === saved.active) || layouts[0];
    return { active: active.name, layouts };
  } catch {
    return fallback;
  }
}

// An unpaired half-width card fills its row so reordering never leaves holes.
export function pairedWidgets(items) {
  const paired = new Set();
  for (let i = 0; i < items.length - 1; i++) {
    if (items[i].half && items[i + 1].half) {
      paired.add(items[i].id);
      paired.add(items[i + 1].id);
      i++;
    }
  }
  return paired;
}

export function initDashboardLayout(root) {
  const grid = root.querySelector('[data-widget-grid]');
  if (!grid || grid.dataset.ready) return;
  const edit = root.querySelector('[data-layout-edit]');
  const selector = root.querySelector('[data-layout-switch]');
  const notice = root.querySelector('[data-layout-notice]');
  const widgets = new Map(Array.from(grid.querySelectorAll('[data-widget]'), el => [el.dataset.widget, el]));
  const defaults = [...widgets].filter(([, el]) => !el.hidden)
    .map(([id, el]) => ({ id, half: el.classList.contains('col-6') }));
  const restore = () => readLayouts(widgets, defaults);
  let state = restore();
  let temporary = false;
  const current = () => state.layouts.find(layout => layout.name === state.active);

  function refreshExtras() {
    const budget = widgets.get('budget');
    const inbox = widgets.get('inbox');
    if (!budget || !inbox || (budget.hidden && inbox.hidden)) return;
    import(/* webpackChunkName: "dashboard-extras" */ './dashboard-extras.js')
      .then(({ renderExtras }) => renderExtras(budget, inbox))
      .catch(() => { notice.textContent = 'Could not load additional widgets. Refresh to try again.'; });
  }

  function render() {
    const { items } = current();
    const paired = pairedWidgets(items);
    const visible = new Set(items.map(item => item.id));
    selector.replaceChildren(...state.layouts.map(layout => new Option(layout.name === initialName ? t(initialName) : layout.name, layout.name)));
    selector.value = state.active;
    selector.hidden = state.layouts.length === 1 && state.active === initialName;
    for (const [id, card] of widgets) card.hidden = !visible.has(id);
    let previous;
    for (const { id } of items) {
      const card = widgets.get(id);
      card.classList.toggle('col-6', paired.has(id));
      card.classList.toggle('col-12', !paired.has(id));
      const next = previous ? previous.nextElementSibling : grid.firstElementChild;
      if (next !== card) grid.insertBefore(card, next);
      previous = card;
    }
    refreshExtras();
  }

  // A shared link to a hidden card should still reach its target without
  // changing the saved layout.
  function revealAnchor() {
    if (location.hash === '#customize') {
      history.replaceState(history.state, '', location.pathname + location.search);
      edit.click();
      return;
    }
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.matches('[data-widget]') || !grid.contains(target)) return;
    if (target.hidden) {
      target.hidden = false;
      target.classList.replace('col-6', 'col-12');
    }
    target.scrollIntoView({ block: 'start' });
  }

  function save(next) {
    state = next;
    try {
      localStorage.setItem(key, JSON.stringify(state));
      temporary = false;
      notice.textContent = '';
    } catch {
      temporary = true;
      notice.textContent = 'Storage unavailable. This layout will only last until you leave the page.';
    }
    render();
  }

  function sync() {
    if (temporary) return;
    const latest = restore();
    if (JSON.stringify(latest) !== JSON.stringify(state)) {
      state = latest;
      render();
    }
  }

  edit.addEventListener('click', async () => {
    edit.disabled = true;
    try {
      const { openLayoutEditor } = await import(/* webpackChunkName: "dashboard-editor" */ './dashboard-editor.js');
      edit.disabled = false;
      edit.focus({ preventScroll: true });
      openLayoutEditor({
        defaults, layout: current(), canDelete: state.layouts.length > 1,
        getState: () => { sync(); return state; }, save,
      });
    } catch {
      notice.textContent = 'Could not open the editor. Try Customize again.';
    } finally {
      edit.disabled = false;
    }
  });
  selector.addEventListener('change', () => save({ ...state, active: selector.value }));
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
    if (!event.key || /^adminator-mail-v1:(read|sent|archived):/.test(event.key) || event.key.startsWith('adminator-usage-')) {
      refreshExtras();
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { sync(); refreshExtras(); }
  });
  window.addEventListener('hashchange', revealAnchor);
  render();
  edit.disabled = false;
  grid.dataset.ready = 'true';
  revealAnchor();
}
