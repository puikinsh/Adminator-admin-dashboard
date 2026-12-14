import { t } from './i18n.js';
import '../../styles/2026/_page-starter.scss';
import { createSection, DRAFT_KEY, exportPage, loadDraft, saveDraft } from './page-starter-model.js';

const sectionTypes = {
  metric: { name: 'Metric', fields: [['value', 'Value'], ['detail', 'Detail']] },
  note: { name: 'Note', fields: [['body', 'Note text']] },
  checklist: { name: 'Checklist', fields: [['items', 'Checklist items']] },
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, action, disabled = false) {
  const control = element('button', 'btn btn--ghost', label);
  control.type = 'button';
  control.dataset.starterAction = action;
  control.disabled = disabled;
  return control;
}

function editor(section) {
  const form = document.createElement('form');
  form.className = 'starter-section__form';
  form.dataset.starterEditor = '';
  for (const [key, label] of [['sectionTitle', 'Section title'], ...sectionTypes[section.type].fields]) {
    const field = element('div', 'starter-section__field');
    const multiline = key === 'items' || key === 'body';
    const input = element(multiline ? 'textarea' : 'input', 'input');
    input.name = key;
    input.required = key !== 'detail';
    if (multiline) input.rows = 3;
    input.value = key === 'items' ? section.items.join('\n')
      : key === 'sectionTitle' ? section.title : section[key];
    input.id = `starter-field-${key}`;
    const caption = element('label', null, label);
    caption.htmlFor = input.id;
    field.append(caption, input);
    if (key === 'items') {
      const hint = element('small', null, 'Enter one item per line.');
      hint.id = 'starter-items-help';
      input.setAttribute('aria-describedby', hint.id);
      field.append(hint);
    }
    form.append(field);
  }
  const actions = element('div', 'starter-section__actions');
  const save = element('button', 'btn btn--primary', 'Save changes');
  save.type = 'submit';
  actions.append(save, button('Cancel', 'cancel'));
  form.append(actions);
  return form;
}

function preview(section) {
  const content = element('div', 'starter-section__preview');
  if (section.type === 'metric') {
    content.append(element('strong', 'starter-section__value', section.value));
    if (section.detail) content.append(element('p', 'starter-section__detail', section.detail));
  } else if (section.type === 'note') {
    content.append(element('p', 'starter-section__detail', section.body));
  } else {
    const list = element('ul', 'starter-section__list');
    for (const item of section.items) list.append(element('li', null, item));
    content.append(list);
  }
  return content;
}

export function initPageStarter() {
  const root = document.querySelector('[data-page-starter]');
  if (!root || root.dataset.ready) return;
  const title = root.querySelector('[data-starter-title]');
  const addButtons = [...root.querySelectorAll('[data-starter-add]')];
  const canvas = root.querySelector('[data-starter-sections]');
  const empty = root.querySelector('[data-starter-empty]');
  const status = root.querySelector('[data-starter-status]');
  const download = root.querySelector('[data-starter-download]');
  let draft = loadDraft();
  let localOnly = false;
  let editing = null;
  let adding = false;

  const latestDraft = () => localOnly ? draft : loadDraft();

  function persist(next, message = '') {
    draft = next;
    localOnly = !saveDraft(next);
    const state = localOnly ? 'Storage unavailable. Download HTML to keep this draft.' : 'Saved in this browser.';
    const feedback = editing && !localOnly ? 'Save or cancel this section to download.' : `${message} ${state}`.trim();
    if (status.textContent !== feedback) status.textContent = feedback;
  }

  function draw() {
    const sections = adding ? [...draft.sections, editing] : draft.sections;
    const cards = sections.map((section, index) => {
      const card = element('article', 'starter-section');
      card.dataset.sectionId = section.id;
      card.setAttribute('aria-label', section.title);
      const header = element('div', 'starter-section__header');
      header.append(element('span', 'starter-section__kind', sectionTypes[section.type].name));
      const active = editing?.id === section.id;
      header.append(element('h3', null, active && adding ? `New ${section.type}` : section.title));
      card.append(header);
      if (active) {
        card.append(editor(section));
      } else {
        const actions = element('div', 'starter-section__actions');
        actions.append(
          button('Edit', 'edit', !!editing),
          button('Move up', 'up', !!editing || index === 0),
          button('Move down', 'down', !!editing || index === sections.length - 1),
          button('Remove', 'remove', !!editing)
        );
        card.append(preview(section), actions);
      }
      return card;
    });
    canvas.replaceChildren(...cards);
    empty.hidden = sections.length > 0;
    for (const add of addButtons) add.disabled = !!editing;
    download.disabled = !!editing;
    title.value = draft.title;
  }

  function focusCard(id, action = 'edit') {
    const card = [...canvas.children].find(card => card.dataset.sectionId === id);
    const next = card?.querySelector(`[data-starter-action="${action}"]:enabled`)
      || card?.querySelector('[data-starter-action="edit"]') || addButtons[0];
    next.focus();
  }

  function beginEdit(section, isNew) {
    editing = section;
    adding = isNew;
    status.textContent = 'Save or cancel this section to download.';
    draw();
    const field = canvas.querySelector('[name="sectionTitle"]');
    field.focus();
    field.select();
  }

  function cancel() {
    const { id, type } = editing;
    const wasNew = adding;
    editing = null;
    adding = false;
    draft = latestDraft();
    status.textContent = localOnly ? 'Storage unavailable. Download HTML to keep this draft.' : t('Local draft');
    draw();
    if (wasNew) addButtons.find(add => add.dataset.starterAdd === type).focus();
    else focusCard(id);
  }

  for (const add of addButtons) {
    add.addEventListener('click', () => beginEdit(createSection(add.dataset.starterAdd), true));
  }
  title.addEventListener('input', () => persist({ ...latestDraft(), title: title.value }));
  canvas.addEventListener('input', event => event.target.setCustomValidity?.(''));
  canvas.addEventListener('keydown', event => {
    if (editing && event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      cancel();
    }
  });
  canvas.addEventListener('click', event => {
    const control = event.target.closest('[data-starter-action]');
    if (!control || control.disabled) return;
    const action = control.dataset.starterAction;
    if (action === 'cancel') return cancel();
    const id = control.closest('[data-section-id]').dataset.sectionId;
    draft = latestDraft();
    const sections = draft.sections.slice();
    const index = sections.findIndex(section => section.id === id);
    if (index < 0) {
      draw();
      status.textContent = 'This section was removed in another tab.';
      return focusCard(null);
    }
    if (action === 'edit') return beginEdit(sections[index], false);
    if (action === 'remove') {
      sections.splice(index, 1);
      persist({ ...draft, sections }, 'Section removed.');
      draw();
      return focusCard((sections[index] || sections[index - 1])?.id);
    }
    const target = action === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= sections.length) return;
    sections.splice(target, 0, sections.splice(index, 1)[0]);
    persist({ ...draft, sections }, `Moved to position ${target + 1}.`);
    draw();
    focusCard(id, action);
  });
  canvas.addEventListener('submit', event => {
    event.preventDefault();
    if (!editing) return;
    const form = event.target;
    for (const field of form.querySelectorAll('[required]')) {
      field.setCustomValidity(field.value.trim() ? '' : 'Enter a value for this field.');
    }
    if (!form.reportValidity()) return;
    const section = { ...editing, title: form.elements.sectionTitle.value.trim() };
    for (const [key] of sectionTypes[section.type].fields) {
      const value = form.elements.namedItem(key).value.trim();
      section[key] = key === 'items' ? value.split('\n').map(line => line.trim()).filter(Boolean) : value;
    }
    const next = latestDraft();
    const original = next.sections.find(item => item.id === section.id);
    if (!adding && JSON.stringify(original) !== JSON.stringify(editing)) {
      status.textContent = 'This section changed in another tab. Cancel to see the latest draft.';
      return;
    }
    next.sections = adding ? [...next.sections, section]
      : next.sections.map(item => item.id === section.id ? section : item);
    editing = null;
    adding = false;
    persist(next);
    draw();
    focusCard(section.id);
  });
  download.addEventListener('click', () => {
    const { filename, html } = exportPage(latestDraft());
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    root.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function sync(event) {
    if (localOnly || editing || (event.type === 'storage' && event.key !== DRAFT_KEY && event.key !== null)) return;
    const active = document.activeElement;
    const card = canvas.contains(active) ? active.closest('[data-section-id]') : null;
    draft = loadDraft();
    draw();
    if (card && active.dataset.starterAction) {
      focusCard(card.dataset.sectionId, active.dataset.starterAction);
    }
    if (event.type === 'storage') status.textContent = 'Draft updated from another tab.';
  }
  window.addEventListener('storage', sync);
  const restore = event => { if (event.persisted) sync(event); };
  window.addEventListener('pageshow', restore);

  title.disabled = false;
  title.placeholder = title.defaultValue;
  status.textContent = draft.sections.length || draft.title !== title.defaultValue ? t('Draft restored.') : t('Local draft');
  draw();
  root.dataset.ready = 'true';
  return () => {
    window.removeEventListener('storage', sync);
    window.removeEventListener('pageshow', restore);
  };
}
