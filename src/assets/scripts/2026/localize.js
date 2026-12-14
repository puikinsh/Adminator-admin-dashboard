import { getLocale } from './locale-format.mjs';

// Static markup only. Preserve whitespace around inline elements, stable option
// values, code samples, and explicit translate="no" boundaries.
const attributes = ['aria-label', 'placeholder', 'title', 'alt'];
const normalize = text => text.trim().replace(/\s+/g, ' ');

const protectedContent = 'script, style, pre, code, [translate="no"]';

export function translateTemplate(root, t) {
  if (root.matches?.(protectedContent)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.nodeType === 1 && node.matches(protectedContent)
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeType === 1) {
      if (node.tagName === 'TEMPLATE') translateTemplate(node.content, t);
      for (const attr of attributes) {
        const value = node.getAttribute(attr);
        if (value) {
          const label = t(normalize(value));
          if (label !== normalize(value)) node.setAttribute(attr, label);
        }
      }
    } else {
      if (node.parentElement?.matches('textarea')) continue;
      const key = normalize(node.data);
      if (!key) continue;
      const label = t(key);
      if (key === label) continue;
      const parent = node.parentElement;
      if (parent?.matches('option:not([value])')) parent.setAttribute('value', parent.value);
      node.data = node.data.replace(node.data.trim(), () => label);
    }
  }
}

function dashboard(root) {
  const locale = getLocale();
  const number = new Intl.NumberFormat(locale);
  // Keep the compact visual hierarchy, but use the local unit and percent mark.
  if (locale === 'ar-EG') {
    // Replace digits individually to preserve leading zeroes in sunrise times.
    for (const stat of root.querySelectorAll('.wx-stat-value')) {
      const value = stat.firstChild;
      if (value?.nodeType === 3) value.data = value.data.replace(/\d/g, digit => number.format(digit));
    }
    for (const el of root.querySelectorAll('.kpi-value sup, .kpi-compare strong')) {
      el.textContent = el.textContent.replace('M', ' مليون').replace('K', ' ألف').replace('%', '٪');
    }
  }
  const usd = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  for (const el of root.querySelectorAll('[data-cents]')) el.textContent = usd.format(el.dataset.cents / 100);
  const week = root.querySelector('[data-period-start]');
  if (week) week.textContent = new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).formatRange(new Date(week.dataset.periodStart), new Date(week.dataset.periodEnd));
  for (const el of root.querySelectorAll('.kpi-value, .kpi-pill, .kpi-compare strong, .sv-radial .pct, .sv-region-value, .sv-region-value .pct')) {
    for (const text of el.childNodes) {
      if (text.nodeType !== 3) continue;
      if (locale === 'ar-EG') text.data = text.data.replace('%', '٪');
      text.data = text.data.replace(/\d[\d,]*(?:\.\d+)?/g, n => number.format(Number(n.replaceAll(',', ''))));
    }
  }
}

export function translatePage(t) {
  document.title = document.title.split(' · ').map(part => t(part)).join(' · ');
  const heading = document.querySelector('.hero-title');
  const accent = heading?.querySelector('.accent');
  if (accent && ['Team calendar', 'Team chat'].includes(heading.textContent)) {
    const [first, ...rest] = t(heading.textContent).split(' ');
    heading.firstChild.textContent = `${first} `;
    accent.textContent = rest.join(' ');
  }
  if (heading?.querySelector('[data-ws-name]')) heading.prepend(accent, ' ');
  const plan = document.querySelector('[data-billing-plan]');
  if (plan) plan.parentElement.append(' ', plan);
  translateTemplate(document.body, t);
  const grid = document.querySelector('[data-dashboard-insights]');
  if (grid) dashboard(grid);
}
