import { t } from './i18n.js';
import '../../styles/2026/_button-playground.scss';

function makeIcon(trailing) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', trailing ? 'M5 12h14m-6-7 7 7-7 7' : 'M12 5v14M5 12h14');
  svg.append(path);
  return svg;
}

export function initButtonPlayground() {
  const root = document.querySelector('[data-button-playground]');
  if (!root || root.dataset.ready) return;

  const form = root.querySelector('form');
  const { caption, variant, size, icon, inactive } = form.elements;
  const preview = root.querySelector('[data-button-preview] button');
  const source = root.querySelector('#button-html');
  const status = root.querySelector('[data-button-status]');
  const copyStatus = root.querySelector('[data-button-copy-status]');
  const hint = status.textContent;
  caption.defaultValue = t(caption.defaultValue);
  let timer;

  function render() {
    const label = caption.value.trim() || caption.defaultValue;
    const iconOnly = icon.value === 'only';
    preview.className = `btn btn--${variant.value}`;
    if (size.value !== 'default') preview.classList.add(`btn--${size.value}`);
    if (iconOnly) preview.classList.add('btn--icon');
    preview.disabled = inactive.checked;
    preview.removeAttribute('aria-busy');
    preview.removeAttribute('aria-label');
    preview.replaceChildren();
    if (iconOnly) preview.setAttribute('aria-label', label);
    if (icon.value !== 'none') preview.append(makeIcon(icon.value === 'trailing'));
    if (!iconOnly) {
      if (icon.value === 'trailing') preview.prepend(label);
      else preview.append(label);
    }
    source.value = preview.outerHTML;
    copyStatus.textContent = '';
  }

  function update() {
    clearTimeout(timer);
    render();
    status.textContent = inactive.checked ? t('The preview button is disabled.') : hint;
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', update);
  root.querySelector('[data-button-reset]').addEventListener('click', () => {
    form.reset();
    update();
    status.textContent = t('Default button restored.');
  });
  preview.addEventListener('click', () => {
    if (preview.disabled) return;
    const hadFocus = document.activeElement === preview;
    const spinner = document.createElement('span');
    spinner.className = 'spinner sm';
    spinner.setAttribute('aria-hidden', 'true');
    preview.replaceChildren(spinner);
    if (icon.value === 'only') preview.setAttribute('aria-label', 'Loading');
    else preview.append('Loading…');
    preview.setAttribute('aria-busy', 'true');
    preview.disabled = true;
    source.value = preview.outerHTML;
    status.textContent = t('Loading preview…');
    copyStatus.textContent = '';
    timer = setTimeout(() => {
      render();
      status.textContent = t('Complete. Press the button to try again.');
      if (hadFocus && document.activeElement === document.body) preview.focus();
    }, 1200);
  });
  root.querySelector('[data-button-copy]').addEventListener('click', async () => {
    const markup = source.value;
    try {
      await navigator.clipboard.writeText(markup);
      if (source.value === markup) copyStatus.textContent = t('HTML copied.');
    } catch {
      if (source.value !== markup) return;
      source.focus();
      source.select();
      copyStatus.textContent = t('HTML selected. Use your device’s Copy command.');
    }
  });

  render();
  root.dataset.ready = 'true';
}
