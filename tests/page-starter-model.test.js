import { describe, expect, it, vi } from 'vitest';
import { DRAFT_KEY, createSection, exportPage, loadDraft, saveDraft } from '../src/assets/scripts/2026/page-starter-model.js';

describe('page starter draft', () => {
  it('starts on an empty canvas and gives each new section independent content and an id', () => {
    expect(loadDraft()).toEqual({ title: 'Untitled dashboard', sections: [] });
    const first = createSection('checklist');
    const second = createSection('checklist');
    first.items.push('Publish');
    expect(second.id).not.toBe(first.id);
    expect(second.items).not.toContain('Publish');
    expect(() => createSection('unknown')).toThrow();
  });

  it('round-trips edits and order, including empty fields being edited', () => {
    const draft = { title: '', sections: [createSection('note'), createSection('metric'), createSection('checklist')] };
    draft.sections[0].body = 'First line\nSecond line';
    draft.sections[1].value = '';
    draft.sections[2].items = ['Read the report'];
    expect(saveDraft(draft)).toBe(true);
    expect(loadDraft()).toEqual(draft);
    draft.sections.reverse();
    draft.title = 'Operations';
    expect(saveDraft(draft)).toBe(true);
    expect(loadDraft()).toEqual(draft);
  });

  it('retains the rest of the draft when an individual section is corrupt or duplicated', () => {
    const note = createSection('note');
    const metric = createSection('metric');
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      version: 1, title: 'Weekly', sections: [
        note, { ...metric, value: 15 }, null, { ...note, title: 'Duplicate' },
        { ...createSection('checklist'), items: [{}] }, metric,
      ],
    }));
    expect(loadDraft()).toEqual({ title: 'Weekly', sections: [note, metric] });
    for (const raw of ['{', '{"version":2,"title":"Other","sections":[]}', 'null', '[]']) {
      localStorage.setItem(DRAFT_KEY, raw);
      expect(loadDraft()).toEqual({ title: 'Untitled dashboard', sections: [] });
    }
  });

  it('keeps the in-memory draft usable after a storage failure', () => {
    const draft = loadDraft();
    draft.sections.push(createSection('metric'));
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('Storage unavailable'); });
    expect(saveDraft(draft)).toBe(false);
    expect(loadDraft().sections).toEqual([]);
    expect(exportPage(draft).html).toContain(draft.sections[0].title);
  });
});

describe('page starter HTML export', () => {
  it('produces an editable shell page with ordered sections and named checkboxes', () => {
    const [note, checklist, metric] = ['note', 'checklist', 'metric'].map(createSection);
    const { html, filename } = exportPage({ title: 'Rīga / Weekly', sections: [note, checklist, metric] });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(filename).toBe('page-riga-weekly.html');
    expect(doc.body.dataset.active).toBe('page-riga-weekly');
    expect(doc.body.dataset.crumbs).toBe('Pages | Rīga / Weekly');
    expect(doc.querySelectorAll('[data-shell-sidebar], [data-shell-topbar], [data-shell-footer]')).toHaveLength(3);
    expect(doc.querySelector('[data-page-starter]')).toBeNull();
    expect(doc.querySelector('script[src]')).toBeNull();
    expect(Array.from(doc.querySelectorAll('h2'), h => h.textContent)).toEqual([note.title, checklist.title, metric.title]);
    expect(doc.querySelector('.kpi-value').textContent).toBe(metric.value);
    expect(Array.from(doc.querySelectorAll('input[type="checkbox"]'), input => input.labels[0].textContent))
      .toEqual(checklist.items);
  });

  it('keeps page and section fields as literal text in titles, attributes and content', () => {
    const text = 'Read "R&D" | <br> & publish <%= title %>';
    const metric = { ...createSection('metric'), title: text, value: text, detail: text };
    const note = { ...createSection('note'), title: text, body: text };
    const checklist = { ...createSection('checklist'), title: text, items: [text] };
    const { html } = exportPage({ title: text, sections: [metric, note, checklist] });
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(doc.title).toBe(`${text} · Adminator`);
    expect(doc.body.dataset.crumbs).toBe(`Pages | ${text.replaceAll('|', '·')}`);
    expect(doc.querySelector('h1').textContent).toBe(text);
    expect(doc.querySelector('h2').textContent).toBe(text);
    expect(doc.querySelector('.kpi-value').textContent).toBe(text);
    expect(doc.querySelector('.hero-sub').textContent).toBe(text);
    expect(doc.querySelectorAll('section')[1].querySelector('p').textContent).toBe(text);
    expect(doc.querySelector('label').textContent).toBe(text);
    expect(doc.querySelector('br')).toBeNull();
    expect(html).not.toContain('<%=');
  });

  it('keeps filenames portable and distinct from bundled templates', () => {
    const empty = { sections: [] };
    expect(exportPage({ ...empty, title: 'index' }).filename).toBe('page-index.html');
    expect(exportPage({ ...empty, title: '../résumé' }).filename).toBe('page-resume.html');
    expect(exportPage({ ...empty, title: '🌿' }).filename).toBe('page-dashboard.html');
    expect(exportPage({ ...empty, title: ' ' }).filename).toBe('page-untitled-dashboard.html');
    expect(exportPage({ ...empty, title: 'x'.repeat(160) }).filename.length).toBeLessThan(80);
  });
});
