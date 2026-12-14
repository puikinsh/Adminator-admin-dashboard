import { t } from './i18n.js';
import '../../styles/2026/_office-map.scss';

const officePrefix = 'adminator-office-v1:';
const selectionKey = 'adminator-selected-office-v1';
const statusColors = { Open: 'success', Hybrid: 'warning' };

// Positions are percentages on the bundled Miller-projection land outline.
const offices = [
  { id: 'riga', name: 'Riga', country: 'Latvia', address: 'Brīvības iela 99, Rīga, LV-1011, Latvia', team: 'HQ', people: 32, status: 'Open', point: [53.48, 28.21],
    company: 'Adminator OÜ', hours: 'Mon–Fri · 09:00–18:00 local time', phone: '+371 6755 5555', email: 'hello@adminator.app' },
  { id: 'london', name: 'London', country: 'United Kingdom', address: 'Shoreditch, London, United Kingdom', team: 'Sales', people: 8, status: 'Open', point: [46.74, 32.48] },
  { id: 'san-francisco', name: 'San Francisco', country: 'United States', address: 'SoMa, San Francisco, CA, United States', team: 'Engineering', people: 14, status: 'Open', point: [12.71, 42.11] },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', address: 'Shibuya, Tokyo, Japan', team: 'Support', people: 6, status: 'Hybrid', point: [85.64, 43.48] },
  { id: 'sao-paulo', name: 'São Paulo', country: 'Brazil', address: 'São Paulo, Brazil', status: 'Planned', point: [33.8, 78.27] },
];

function textElement(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function readDirectory() {
  const locations = new Map(offices.map(office => [office.id, office]));
  let lastSelected;
  try {
    lastSelected = localStorage.getItem(selectionKey);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(officePrefix)) continue;
      const id = key.slice(officePrefix.length);
      if (!/^local-[a-f0-9]{1,8}(?:-[a-f0-9]{1,8}){3}$/.test(id)) continue;
      let saved;
      try { saved = JSON.parse(localStorage.getItem(key)); } catch { continue; }
      if (typeof saved?.name !== 'string' || typeof saved.address !== 'string') continue;
      const name = saved.name.trim();
      const address = saved.address.trim();
      if (name && name.length <= 80 && address && address.length <= 220) locations.set(id, { id, name, address });
    }
  } catch { /* The built-in offices also work with storage disabled. */ }
  return { locations, lastSelected };
}

function searchText(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function mapsUrl(base, params) {
  const url = new URL(base);
  url.search = new URLSearchParams(params);
  return url.href;
}

function renderFacts(container, office) {
  container.replaceChildren();
  const team = office.people ? t('{team} · {count} people', { team: office.team, count: office.people }) : office.team;
  const facts = [
    ['Company', office.company], ['Team', team], ['Hours', office.hours],
    ['Phone', office.phone, `tel:${office.phone?.replaceAll(' ', '')}`], ['Email', office.email, `mailto:${office.email}`],
  ];
  for (const [label, value, href] of facts) {
    if (!value) continue;
    const item = document.createElement('div');
    const detail = textElement('dd', label === 'Hours' ? t(value) : value);
    if (href) {
      const link = textElement('a', value);
      link.href = href;
      detail.replaceChildren(link);
    }
    item.append(textElement('dt', t(label)), detail);
    container.append(item);
  }
  container.hidden = !container.childElementCount;
}

export function initOfficeMap() {
  const root = document.querySelector('[data-office-map]');
  if (!root || root.dataset.ready === 'true') return;
  const get = name => root.querySelector(`[data-office-${name}]`);
  const { locations, lastSelected } = readDirectory();
  const requested = new URL(location.href).searchParams.get('office');
  let selected = locations.get(requested) || locations.get(lastSelected) || offices[0];
  let live = false;
  const dialog = root.querySelector('dialog');
  const form = dialog.querySelector('form');
  const nameInput = form.elements.namedItem('name');
  const addressInput = form.elements.namedItem('address');
  const search = get('search');
  const list = get('list');
  const heading = get('name');

  function renderList() {
    const query = searchText(search.value.trim());
    const rows = [];
    for (const office of locations.values()) {
      if (!searchText([office.name, office.address, office.team, office.country].join(' ')).includes(query)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'office-row';
      button.dataset.officeId = office.id;
      button.setAttribute('aria-label', office.name);
      button.setAttribute('aria-pressed', String(office.id === selected.id));
      const info = document.createElement('span');
      info.append(textElement('strong', office.name), textElement('small', office.team || office.country || office.address));
      const arrow = textElement('span', t('→'));
      arrow.setAttribute('aria-hidden', 'true');
      button.append(info, arrow);
      const li = document.createElement('li');
      li.append(button);
      rows.push(li);
    }
    list.replaceChildren(...rows);
    get('count').textContent = t(rows.length === 1 ? '{count} location' : '{count} locations', { count: rows.length });
    get('empty').hidden = Boolean(rows.length);
  }

  function renderMap() {
    const overview = get('overview');
    overview.hidden = live;
    get('load').textContent = t(live ? 'Show office overview' : 'Load Google map');
    const embed = get('embed');
    for (const pin of get('land').querySelectorAll('button')) {
      pin.setAttribute('aria-pressed', String(pin.dataset.officeId === selected.id));
    }
    if (live) {
      const frame = embed.querySelector('iframe') || document.createElement('iframe');
      frame.dataset.officeFrame = '';
      frame.title = `${selected.name} on Google Maps`;
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.src = mapsUrl('https://maps.google.com/maps', { q: selected.address, z: '14', output: 'embed' });
      if (!frame.isConnected) embed.append(frame);
      return;
    }
    embed.replaceChildren();
  }

  function renderOffice() {
    heading.textContent = selected.name;
    get('country').textContent = selected.country || 'Saved location';
    get('address').textContent = selected.address;
    const badge = get('status');
    badge.textContent = t(selected.status || '');
    badge.hidden = !selected.status;
    badge.className = `badge dot ${statusColors[selected.status] || ''}`;
    get('open').href = mapsUrl('https://www.google.com/maps/search/', { api: '1', query: selected.address });
    get('directions').href = mapsUrl('https://www.google.com/maps/dir/', { api: '1', destination: selected.address });
    const sessions = get('sessions');
    sessions.hidden = !selected.point;
    if (selected.point) sessions.href = `vector-maps.html?city=${selected.id}`;
    else sessions.removeAttribute('href');
    renderFacts(get('facts'), selected);
    renderMap();
  }

  function revealStackedDetail() {
    const detail = heading.closest('section');
    if (detail.getBoundingClientRect().top <= list.closest('section').getBoundingClientRect().top) return;
    heading.focus({ preventScroll: true });
    detail.scrollIntoView({ block: 'start' });
  }

  function select(office) {
    selected = office;
    get('note').textContent = '';
    // A user-added address is only sent to Google after an explicit map action.
    if (!office.point) live = false;
    try { localStorage.setItem(selectionKey, office.id); } catch { /* Selection still works in this tab. */ }
    const url = new URL(location.href);
    url.searchParams.set('office', office.id);
    history.replaceState(history.state, '', url);
    for (const button of list.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.officeId === office.id));
    }
    renderOffice();
  }

  const land = get('land');
  for (const office of offices) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'office-pin';
    pin.dataset.officeId = office.id;
    pin.setAttribute('aria-label', `Show ${office.name} office`);
    pin.style.left = `${office.point[0]}%`;
    pin.style.top = `${office.point[1]}%`;
    pin.append(textElement('span', office.name));
    pin.addEventListener('click', () => select(office));
    land.append(pin);
  }
  search.addEventListener('input', renderList);
  get('clear').addEventListener('click', () => {
    search.value = '';
    renderList();
    search.focus();
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-office-id]');
    if (!button) return;
    select(locations.get(button.dataset.officeId));
    revealStackedDetail();
  });
  get('load').addEventListener('click', () => {
    live = !live;
    renderMap();
  });
  get('add').addEventListener('click', () => {
    form.reset();
    nameInput.setCustomValidity('');
    addressInput.setCustomValidity('');
    get('save-error').textContent = '';
    dialog.showModal();
    nameInput.focus();
  });
  get('cancel').addEventListener('click', () => dialog.close());
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    get('save-error').textContent = '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const address = addressInput.value.trim();
    if (!name) nameInput.setCustomValidity('Enter a location name.');
    if (!address) addressInput.setCustomValidity('Enter an address.');
    if (!form.reportValidity()) return;
    const nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), part => part.toString(16)).join('-');
    const id = `local-${nonce}`;
    try { localStorage.setItem(officePrefix + id, JSON.stringify({ name, address })); } catch {
      get('save-error').textContent = 'This browser could not save the location. Check browser storage and try again.';
      return;
    }
    const office = { id, name, address };
    locations.set(id, office);
    search.value = '';
    select(office);
    renderList();
    dialog.close();
    heading.focus();
    get('note').textContent = `${name} saved.`;
  });
  renderList();
  renderOffice();
  if (locations.has(requested)) revealStackedDetail();
  root.dataset.ready = 'true';
}
