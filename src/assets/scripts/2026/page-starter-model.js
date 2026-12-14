import { escapeHtml, pageShell } from './page-shell.mjs';

export const DRAFT_KEY = 'adminator-page-starter-v1';

const defaultTitle = 'Untitled dashboard';
const starterSections = {
  metric: { title: 'Active projects', value: '12', detail: 'This month' },
  note: { title: 'Team update', body: 'Add a short update for your team.' },
  checklist: { title: 'Next steps', items: ['Review priorities', 'Share the update'] },
};

export function createSection(type) {
  if (!Object.hasOwn(starterSections, type)) throw new TypeError('Unknown section type');
  const nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16)).join('-');
  return { id: `section-${nonce}`, type, ...structuredClone(starterSections[type]) };
}

function readSection(section) {
  if (!section || typeof section.id !== 'string' || !/^section-[a-z0-9-]{1,80}$/.test(section.id)) return null;
  const { id, type, title, value, detail, body, items } = section;
  if (typeof title !== 'string') return null;
  if (type === 'metric' && typeof value === 'string' && typeof detail === 'string') return { id, type, title, value, detail };
  if (type === 'note' && typeof body === 'string') return { id, type, title, body };
  if (type === 'checklist' && Array.isArray(items) && items.every(item => typeof item === 'string')) {
    return { id, type, title, items };
  }
  return null;
}

export function loadDraft() {
  const empty = { title: defaultTitle, sections: [] };
  try {
    const record = JSON.parse(window.localStorage.getItem(DRAFT_KEY));
    if (record?.version !== 1 || !Array.isArray(record.sections)) return empty;
    const sections = [];
    const ids = new Set();
    for (const raw of record.sections) {
      const section = readSection(raw);
      if (section && !ids.has(section.id)) {
        ids.add(section.id);
        sections.push(section);
      }
    }
    return { title: typeof record.title === 'string' ? record.title : defaultTitle, sections };
  } catch {
    return empty;
  }
}

export function saveDraft({ title, sections }) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, title, sections }));
    return true;
  } catch {
    return false;
  }
}

function exportSection(section, index) {
  const { type, title } = section;
  const heading = title.trim() || starterSections[type].title;
  let content;
  if (type === 'metric') {
    content = `              <div class="kpi-value">${escapeHtml(section.value)}</div>`;
    if (section.detail) content += `\n              <p class="hero-sub">${escapeHtml(section.detail)}</p>`;
  } else if (type === 'note') {
    content = `              <p style="white-space: pre-wrap">${escapeHtml(section.body)}</p>`;
  } else {
    const entries = section.items.filter(item => item.trim()).map(item =>
      `                <label class="todo-item"><input class="todo-check" type="checkbox"><span class="todo-text">${escapeHtml(item)}</span></label>`
    );
    content = ['              <div class="todo-list">', ...entries, '              </div>'].join('\n');
  }
  const headingId = `section-${index + 1}-title`;
  return `            <section class="card col-6" aria-labelledby="${headingId}">
              <header class="card-head">
                <h2 class="card-title" style="max-width: 100%" id="${headingId}">${escapeHtml(heading)}</h2>
              </header>
${content}
            </section>`;
}

export function exportPage(draft) {
  const title = draft.title.trim() || defaultTitle;
  const slug = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 64).replace(/^-|-$/g, '') || 'dashboard';
  const pageKey = `page-${slug}`;
  const sections = draft.sections.map(exportSection).join('\n\n');
  const html = pageShell(pageKey, title, `          <header class="hero">
            <h1 class="hero-title">${escapeHtml(title)}</h1>
          </header>
          <div class="grid">
${sections || '            <!-- Add dashboard sections here. -->'}
          </div>`);
  return { filename: `${pageKey}.html`, html };
}
