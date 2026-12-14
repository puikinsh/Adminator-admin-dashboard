import { beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/google-maps.html?raw';
import { initOfficeMap } from '../src/assets/scripts/2026/office-map.js';

let root;
let dialog;
const find = name => root.querySelector(`[data-office-${name}]`);
const row = id => find('list').querySelector(`[data-office-id="${id}"]`);
const pin = id => find('land').querySelector(`[data-office-id="${id}"]`);
const selected = () => find('name').textContent;

function mount(url = '/google-maps.html') {
  history.replaceState(null, '', url);
  root = new DOMParser().parseFromString(template, 'text/html').querySelector('[data-office-map]');
  document.body.replaceChildren(root);
  dialog = root.querySelector('dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  initOfficeMap();
}

function search(query) {
  find('search').value = query;
  find('search').dispatchEvent(new Event('input'));
}

function field(name, value) {
  const input = dialog.querySelector(`input[name="${name}"]`);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => mount());

describe('Google Maps office directory', () => {
  it('starts on the Riga HQ overview and supports accent-insensitive search and recovery', () => {
    initOfficeMap();
    expect(selected()).toBe('Riga');
    expect(find('list').querySelectorAll('button')).toHaveLength(5);
    expect(find('land').querySelectorAll('button')).toHaveLength(5);
    expect(find('facts').textContent).toContain('Adminator OÜ');
    expect(find('facts').querySelector('a[href^="tel:"]').href).toBe('tel:+37167555555');
    expect(find('frame')).toBeNull();
    search('sao pAuLo');
    expect(find('list').querySelectorAll('button')).toHaveLength(1);
    row('sao-paulo').click();
    expect(selected()).toBe('São Paulo');
    expect(pin('sao-paulo').getAttribute('aria-pressed')).toBe('true');
    search('no such city');
    expect(find('empty').hidden).toBe(false);
    find('clear').click();
    expect(document.activeElement).toBe(find('search'));
    expect(find('list').querySelectorAll('button')).toHaveLength(5);
  });

  it('synchronizes markers, directions and sessions and loads only the requested Google map', () => {
    pin('tokyo').click();
    expect(selected()).toBe('Tokyo');
    expect(row('tokyo').getAttribute('aria-pressed')).toBe('true');
    expect(new URL(find('sessions').href).searchParams.get('city')).toBe('tokyo');
    expect(find('frame')).toBeNull();
    find('load').click();
    const frame = find('frame');
    expect(frame.title).toBe('Tokyo on Google Maps');
    row('london').click();
    const address = find('address').textContent;
    expect(new URL(frame.src).searchParams.get('q')).toBe(address);
    expect(new URL(find('directions').href).searchParams.get('destination')).toBe(address);
    expect(new URL(find('open').href).searchParams.get('query')).toBe(address);
    expect(pin('london').getAttribute('aria-pressed')).toBe('true');
    find('load').click();
    expect(find('frame')).toBeNull();
    mount();
    expect(selected()).toBe('London');
    mount('/google-maps.html?office=riga');
    expect(selected()).toBe('Riga');
    mount('/google-maps.html?office=missing');
    expect(selected()).toBe('London');
  });

  it('adds and restores literal user text and keeps a custom address local until requested', () => {
    const name = 'Design <lab>';
    const address = '70 Bay St, Toronto #4 & 5';
    find('load').click();
    find('add').click();
    field('name', '   ');
    field('address', address);
    dialog.querySelector('form').requestSubmit();
    expect(dialog.open).toBe(true);
    field('name', name);
    dialog.querySelector('form').requestSubmit();
    expect(dialog.open).toBe(false);
    expect(selected()).toBe(name);
    expect(find('name').childElementCount).toBe(0);
    expect(find('frame')).toBeNull();
    expect(find('sessions').hidden).toBe(true);
    expect(find('sessions').hasAttribute('href')).toBe(false);
    mount();
    expect(selected()).toBe(name);
    expect(find('address').textContent).toBe(address);
    expect(find('list').querySelectorAll('button')).toHaveLength(6);
    find('load').click();
    expect(new URL(find('frame').src).searchParams.get('q')).toBe(address);
    expect(new URL(find('directions').href).searchParams.get('destination')).toBe(address);
  });

  it('skips corrupt stored entries and keeps the entry available for retry on a failed save', () => {
    localStorage.setItem('adminator-office-v1:local-ab-0-0-0', '{');
    localStorage.setItem('adminator-office-v1:local-ab-0-0-1', JSON.stringify({ name: 18, address: 'Riga' }));
    localStorage.setItem('adminator-selected-office-v1', 'missing');
    mount();
    expect(selected()).toBe('Riga');
    expect(find('list').querySelectorAll('button')).toHaveLength(5);
    find('add').click();
    field('name', 'Workshop');
    field('address', 'Queen Street');
    const owner = Object.hasOwn(localStorage, 'setItem') ? localStorage : Object.getPrototypeOf(localStorage);
    const storage = vi.spyOn(owner, 'setItem').mockImplementation(() => { throw new Error('Full'); });
    dialog.querySelector('form').requestSubmit();
    expect(find('save-error').textContent).toContain('could not save');
    expect(dialog.open).toBe(true);
    expect(selected()).toBe('Riga');
    storage.mockRestore();
    dialog.querySelector('form').requestSubmit();
    expect(selected()).toBe('Workshop');
  });
});
