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

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escape(value) {
  return value.replace(/[&<>"']/g, character => entities[character]);
}

function exportSection(section, index) {
  const { type, title } = section;
  const heading = title.trim() || starterSections[type].title;
  let content;
  if (type === 'metric') {
    content = `              <div class="kpi-value">${escape(section.value)}</div>`;
    if (section.detail) content += `\n              <p class="hero-sub">${escape(section.detail)}</p>`;
  } else if (type === 'note') {
    content = `              <p style="white-space: pre-wrap">${escape(section.body)}</p>`;
  } else {
    const entries = section.items.filter(item => item.trim()).map(item =>
      `                <label class="todo-item"><input class="todo-check" type="checkbox"><span class="todo-text">${escape(item)}</span></label>`
    );
    content = ['              <div class="todo-list">', ...entries, '              </div>'].join('\n');
  }
  const headingId = `section-${index + 1}-title`;
  return `            <section class="card col-6" aria-labelledby="${headingId}">
              <header class="card-head">
                <h2 class="card-title" style="max-width: 100%" id="${headingId}">${escape(heading)}</h2>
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
  const html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=Inter+Tight:wght@500;600;700&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap">
    <title>${escape(title)} · Adminator</title>
    <script>
      try {
        const saved = localStorage.getItem('dash26-theme');
        const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        document.documentElement.dataset.theme = saved === 'dark' || saved === 'light' ? saved : system;
      } catch { /* The document defaults to the light theme. */ }
    </script>
  </head>
  <body data-active="${pageKey}" data-crumbs="Pages | ${escape(title.replaceAll('|', '·'))}">
    <div class="shell">
      <div data-shell-sidebar></div>
      <div class="main">
        <div data-shell-topbar><a class="btn btn--ghost" href="index.html">Back to dashboard</a></div>
        <main class="content" style="overflow-wrap: anywhere">
          <header class="hero">
            <h1 class="hero-title">${escape(title)}</h1>
          </header>
          <div class="grid">
${sections || '            <!-- Add dashboard sections here. -->'}
          </div>
        </main>
        <div data-shell-footer></div>
      </div>
    </div>
  </body>
</html>
`;
  return { filename: `${pageKey}.html`, html };
}
