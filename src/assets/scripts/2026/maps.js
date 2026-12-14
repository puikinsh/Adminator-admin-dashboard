import { t } from './i18n.js';
import { getLocale, formatPercent } from './locale-format.mjs';
import '../../styles/2026/_vector-explorer.scss';

const number = new Intl.NumberFormat(getLocale());
const percent = new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 1 });
const regionFocus = {
  europe: { coords: [53, 10], scale: 3 },
  americas: { coords: [15, -83], scale: 1.4 },
  'asia-pacific': { coords: [0, 144], scale: 1.5 },
  'africa-middle-east': { coords: [-3, 35], scale: 1.8 },
};

function readCity(button) {
  const { vectorCity: id, region, country, change, coords } = button.dataset;
  const count = button.querySelector('.vector-city-value');
  const sessions = Number(count.textContent);
  count.textContent = number.format(sessions);
  return {
    id, region, country, button, change: Number(change), coords: coords.split(',').map(Number),
    name: button.querySelector('.vector-city-label').textContent,
    sessions,
  };
}

function sessionCount(cities) {
  return cities.reduce((sum, city) => sum + city.sessions, 0);
}

function renderMix(host, regions, cities) {
  const globalTotal = sessionCount(cities);
  for (const option of regions.options) {
    if (option.value === 'all') continue;
    const total = sessionCount(cities.filter(city => city.region === option.value));
    const row = document.createElement('li');
    const name = document.createElement('strong');
    const value = document.createElement('span');
    const bar = document.createElement('progress');
    name.textContent = option.label;
    value.textContent = `${t('{count} sessions', { count: number.format(total) })} · ${percent.format(total / globalTotal)}`;
    bar.max = globalTotal;
    bar.value = total;
    bar.setAttribute('aria-hidden', 'true');
    row.append(name, value, bar);
    host.append(row);
  }
}

function downloadMap(host, region, label, summary, selectedCity) {
  const live = host.querySelector('svg');
  const svg = live.cloneNode(true);
  const namespace = svg.namespaceURI;
  svg.setAttribute('viewBox', `0 0 ${svg.getAttribute('width')} ${svg.getAttribute('height')}`);
  const title = document.createElementNS(namespace, 'title');
  title.textContent = `Sessions by city · ${label}`;
  const desc = document.createElementNS(namespace, 'desc');
  desc.textContent = `${summary}. Selected city: ${selectedCity.name}, ${selectedCity.sessions} sessions.`;
  const background = document.createElementNS(namespace, 'rect');
  background.setAttribute('width', '100%');
  background.setAttribute('height', '100%');
  background.setAttribute('fill', getComputedStyle(host.parentElement).backgroundColor);
  const shapes = live.querySelectorAll('path, circle, text');
  svg.querySelectorAll('path, circle, text').forEach((shape, index) => {
    const style = getComputedStyle(shapes[index]);
    for (const property of ['fill', 'stroke']) shape.setAttribute(property, style.getPropertyValue(property));
  });
  svg.prepend(title, desc, background);
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sessions-${region}.svg`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function initVectorMaps() {
  const root = document.querySelector('[data-vector-explorer]');
  if (!root || root.dataset.ready) return;
  const host = root.querySelector('[data-vmap]');
  const { default: VectorMap } = await import(/* webpackChunkName: "vendor-jsvectormap" */ './vendor-jsvectormap.js');
  if (root.dataset.ready) return;
  const regions = root.querySelector('[data-vector-region]');
  const cities = Array.from(root.querySelectorAll('[data-vector-city]'), readCity);
  const total = root.querySelector('[data-map-total]');
  const status = root.querySelector('[data-export-status]');
  const reset = root.querySelector('[data-vector-reset]');
  const download = root.querySelector('[data-vector-export]');
  const query = new URLSearchParams(location.search);
  regions.value = query.get('region') || 'all';
  if (!regions.value) regions.value = 'all';
  let selected = cities.find(city => city.id === query.get('city')) || cities[0];
  let visible = [];
  let visibleTotal = 0;

  // SVG presentation attributes inherit the theme tokens without recreating the map or losing its viewport.
  const map = new VectorMap({
    selector: host,
    map: 'world',
    backgroundColor: 'transparent',
    zoomOnScroll: false,
    zoomAnimate: false,
    zoomInButton: root.querySelector('[data-map-zoom-in]'),
    zoomOutButton: root.querySelector('[data-map-zoom-out]'),
    markers: [],
    regionStyle: {
      initial: { fill: 'color-mix(in srgb, var(--t-muted) 50%, var(--border))', stroke: 'var(--bg-card)', strokeWidth: 0.6 },
      hover: { fill: 'var(--t-light)', cursor: 'default' },
    },
    markerStyle: {
      initial: { r: 5, fill: 'var(--primary)', stroke: 'var(--bg-card)', strokeWidth: 1.5, strokeOpacity: 1 },
      hover: { r: 7, fill: 'var(--primary-dark)' },
      selected: { r: 7, fill: 'var(--purple)', strokeWidth: 2 },
    },
    labels: { markers: { render: city => city.name } },
    markerLabelStyle: {
      initial: { fill: 'var(--t-base)', stroke: 'var(--bg-hover)', strokeWidth: 3, paintOrder: 'stroke',
        fontFamily: 'system-ui, sans-serif', fontWeight: 600, fontSize: 12, pointerEvents: 'none' },
    },
    onMarkerClick: (_event, index) => chooseCity(visible[Number(index)]),
  });

  function rememberView() {
    const url = new URL(location.href);
    if (regions.value === 'all') url.searchParams.delete('region');
    else url.searchParams.set('region', regions.value);
    url.searchParams.set('city', selected.id);
    history.replaceState(history.state, '', url);
  }

  function showCity() {
    const index = visible.indexOf(selected);
    map.clearSelectedMarkers();
    map.setSelectedMarkers([index]);
    for (const mark of host.querySelectorAll('.jvm-marker, .jvm-label')) {
      const city = visible[Number(mark.dataset.index)];
      const current = city === selected;
      mark.dataset.city = city.id;
      mark.dataset.selected = String(current);
      if (mark.classList.contains('jvm-label')) mark.setAttribute('display', current ? 'inline' : 'none');
    }
    for (const city of cities) city.button.setAttribute('aria-pressed', String(city === selected));
    root.querySelector('[data-city-name]').textContent = selected.name;
    root.querySelector('[data-city-country]').textContent = selected.country;
    root.querySelector('[data-city-sessions]').textContent = number.format(selected.sessions);
    root.querySelector('[data-city-share]').textContent = percent.format(selected.sessions / visibleTotal);
    root.querySelector('[data-city-change]').textContent = formatPercent(selected.change / 100, { signDisplay: 'exceptZero' });
    const office = root.querySelector('[data-office-link]');
    office.hidden = !selected.button.hasAttribute('data-office');
    if (office.hidden) office.removeAttribute('href');
    else office.href = `google-maps.html?office=${selected.id}`;
    status.textContent = '';
  }

  function chooseCity(city, center = false) {
    selected = city;
    if (center) map.setFocus({ coords: city.coords, scale: 2.5 });
    showCity();
    rememberView();
  }

  function showRegion() {
    visible = cities.filter(city => regions.value === 'all' || city.region === regions.value);
    visibleTotal = sessionCount(visible);
    if (!visible.includes(selected)) selected = visible[0];
    for (const city of cities) city.button.parentElement.hidden = !visible.includes(city);
    total.textContent = t('{count} sessions', { count: number.format(visibleTotal) });
    root.querySelector('[data-city-count]').textContent = t('{count} cities', { count: number.format(visible.length) });
    map.reset();
    map.addMarkers(visible.map(({ name, coords }) => ({ name, coords })));
    if (regions.value !== 'all') map.setFocus(regionFocus[regions.value]);
    showCity();
  }

  renderMix(root.querySelector('[data-region-mix]'), regions, cities);
  showRegion();
  if (query.get('city') === selected.id && regions.value === 'all') {
    map.setFocus({ coords: selected.coords, scale: 2.5 });
  }
  for (const city of cities) city.button.addEventListener('click', () => chooseCity(city, true));
  regions.addEventListener('change', () => {
    showRegion();
    rememberView();
  });
  reset.addEventListener('click', () => {
    selected = cities[0];
    regions.value = 'all';
    showRegion();
    const url = new URL(location.href);
    url.searchParams.delete('region');
    url.searchParams.delete('city');
    history.replaceState(history.state, '', url);
  });
  download.addEventListener('click', () => {
    try {
      downloadMap(host, regions.value, regions.selectedOptions[0].label, total.textContent, selected);
      status.textContent = t('SVG download started.');
    } catch {
      status.textContent = t('Could not export the map. Try again.');
    }
  });
  const observer = new ResizeObserver(() => map.updateSize());
  observer.observe(host);
  reset.disabled = false;
  download.disabled = false;
  root.dataset.ready = 'true';
}
