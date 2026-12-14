import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/buttons.html?raw';
import { initButtonPlayground } from '../src/assets/scripts/2026/button-playground.js';

const find = selector => document.querySelector(selector);
const input = (name, value) => {
  const field = find(`[name="${name}"]`);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

describe('button playground', () => {
  let button, source, status;

  beforeEach(() => {
    const page = new DOMParser().parseFromString(template, 'text/html');
    document.body.replaceChildren(page.querySelector('[data-button-playground]'));
    initButtonPlayground();
    button = find('[data-button-preview] button');
    source = find('#button-html');
    status = find('[data-button-status]');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('updates the live button and its reusable markup for each style, size and icon placement', () => {
    for (const radio of document.querySelectorAll('[name="variant"]')) {
      radio.click();
      expect(button.classList.contains(`btn--${radio.value}`)).toBe(true);
      expect(source.value).toBe(button.outerHTML);
    }
    find('[name="size"][value="lg"]').click();
    expect(button.classList.contains('btn--lg')).toBe(true);

    const caption = 'Download "A&B" <summary>';
    input('caption', caption);
    input('icon', 'leading');
    expect(button.firstChild.localName).toBe('svg');
    input('icon', 'trailing');
    expect(button.lastChild.localName).toBe('svg');
    expect(button.textContent).toBe(caption);
    expect(button.querySelector('summary')).toBeNull();

    input('icon', 'only');
    expect(button.querySelector('svg').getAttribute('aria-hidden')).toBe('true');
    expect(button.textContent).toBe('');
    expect(button.getAttribute('aria-label')).toBe(caption);
    const copy = new DOMParser().parseFromString(source.value, 'text/html').body.firstElementChild;
    expect(copy.isEqualNode(button)).toBe(true);
    input('caption', '  ');
    expect(button.getAttribute('aria-label')).toBe('Save changes');
  });

  it('disables the configured button, runs the loading state once, and resets or edits mid-demo', () => {
    vi.useFakeTimers();
    initButtonPlayground();
    find('[name="inactive"]').click();
    expect(button.disabled).toBe(true);
    expect(source.value).toBe(button.outerHTML);
    button.click();
    expect(vi.getTimerCount()).toBe(0);
    find('[name="inactive"]').click();
    input('icon', 'only');
    button.click();
    button.click();
    expect(vi.getTimerCount()).toBe(1);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Loading');
    expect(source.value).toBe(button.outerHTML);
    vi.runAllTimers();
    expect(button.disabled).toBe(false);
    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(status.textContent).toContain('Complete');
    expect(button.getAttribute('aria-label')).toBe('Save changes');

    button.click();
    input('caption', 'Publish');
    expect(vi.getTimerCount()).toBe(0);
    expect(button.getAttribute('aria-label')).toBe('Publish');
    button.click();
    find('[data-button-reset]').click();
    vi.runAllTimers();
    expect(status.textContent).toContain('restored');
    expect(button.className).toBe('btn btn--primary');
    expect(button.textContent).toBe('Save changes');
    expect(source.value).toBe(button.outerHTML);
  });

  it('copies the exact displayed markup to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    input('caption', 'Save & close');
    find('[data-button-copy]').click();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith(button.outerHTML);
    expect(find('[data-button-copy-status]').textContent).toBe('HTML copied.');
  });

  it('selects the current snippet for manual copying when clipboard access fails', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) } });
    find('[data-button-copy]').click();
    await Promise.resolve();
    expect(document.activeElement).toBe(source);
    expect([source.selectionStart, source.selectionEnd]).toEqual([0, source.value.length]);
    expect(find('[data-button-copy-status]').textContent).toContain('HTML selected');
  });
});
