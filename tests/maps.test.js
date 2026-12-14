import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import template from '../src/vector-maps.html?raw';
import { initVectorMaps } from '../src/assets/scripts/2026/maps.js';

const maps = vi.hoisted(() => []);
vi.mock('../src/assets/scripts/2026/vendor-jsvectormap.js', () => ({
  default: class VectorMap {
    constructor(options) {
      this.options = options;
      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      options.selector.append(this.svg);
      maps.push(this);
    }
    reset() { this.svg.replaceChildren(); }
    addMarkers(markers) {
      for (const [index, marker] of markers.entries()) {
        const node = document.createElementNS(this.svg.namespaceURI, 'circle');
        node.setAttribute('class', 'jvm-marker');
        node.dataset.index = index;
        node.setAttribute('aria-label', marker.name);
        this.svg.append(node);
      }
    }
    clearSelectedMarkers() {}
    setSelectedMarkers(selection) { this.selection = selection; }
    setFocus(view) { this.view = view; }
    updateSize() {}
  },
}));

const find = selector => document.querySelector(selector);
const markers = () => [...document.querySelectorAll('.jvm-marker')];
const selectedMarker = () => find('.jvm-marker[data-selected="true"]');
const selectedCity = () => find('[data-vector-city][aria-pressed="true"]');
function setRegion(value) {
  const region = find('[data-vector-region]');
  region.value = value;
  region.dispatchEvent(new Event('change'));
}

describe('Vector map explorer', () => {
  beforeEach(() => {
    document.body.innerHTML = new DOMParser().parseFromString(template, 'text/html').body.innerHTML;
    history.replaceState(null, '', '/vector-maps.html?source=nav#map');
    vi.stubGlobal('ResizeObserver', class { observe() {} });
    maps.length = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('derives world and region counts from the ranked city rows', async () => {
    await Promise.all([initVectorMaps(), initVectorMaps()]);
    expect(maps).toHaveLength(1);
    expect(markers()).toHaveLength(10);
    expect(find('[data-map-total]').textContent).toBe('2,184 sessions');
    expect(selectedCity().dataset.vectorCity).toBe('riga');
    expect(find('[data-city-share]').textContent).toBe('22.3%');
    const mix = [...document.querySelectorAll('[data-region-mix] progress')].map(bar => bar.value);
    expect(mix).toEqual([1214, 612, 328, 30]);
    expect(mix.reduce((a, b) => a + b)).toBe(2184);
    setRegion('asia-pacific');
    expect(markers().map(node => node.dataset.city)).toEqual(['tokyo', 'sydney']);
    expect(find('[data-map-total]').textContent).toBe('328 sessions');
    expect(find('[data-city-share]').textContent).toBe('76.8%');
    expect(selectedCity().dataset.vectorCity).toBe('tokyo');
    expect(find('[data-vector-city="riga"]').parentElement.hidden).toBe(true);
  });

  it('synchronizes markers, list choices, detail and shareable URLs while keeping the map mounted', async () => {
    await initVectorMaps();
    setRegion('europe');
    find('[data-vector-city="london"]').click();
    expect(selectedMarker().dataset.city).toBe('london');
    expect(find('[data-office-link]').getAttribute('href')).toBe('google-maps.html?office=london');
    const liveMap = find('[data-vmap] svg');
    document.documentElement.dataset.theme = 'dark';
    expect(find('[data-vmap] svg')).toBe(liveMap);
    maps[0].options.onMarkerClick({}, '2');
    expect(selectedCity().dataset.vectorCity).toBe('berlin');
    expect(find('[data-city-sessions]').textContent).toBe('316');
    expect(find('[data-office-link]').hidden).toBe(true);
    expect(location.search + location.hash).toBe('?source=nav&region=europe&city=berlin#map');
    find('[data-vector-reset]').click();
    expect(selectedMarker().dataset.city).toBe('riga');
    expect(markers()).toHaveLength(10);
    expect(location.search + location.hash).toBe('?source=nav#map');
  });

  it('opens the city linked from an office and keeps it selected in its own region', async () => {
    history.replaceState(null, '', '?city=sao-paulo');
    await initVectorMaps();
    expect(selectedCity().dataset.vectorCity).toBe('sao-paulo');
    expect(find('[data-city-country]').textContent).toBe('Brazil');
    expect(find('[data-office-link]').getAttribute('href')).toBe('google-maps.html?office=sao-paulo');
    expect(maps[0].view.coords).toEqual([-23.55, -46.63]);
    setRegion('americas');
    expect(selectedMarker().dataset.city).toBe('sao-paulo');
    expect(find('[data-map-total]').textContent).toBe('612 sessions');
  });

  it('falls back to the world view for unknown regions and cities', async () => {
    history.replaceState(null, '', '?region=unknown&city=missing');
    await initVectorMaps();
    expect(find('[data-vector-region]').value).toBe('all');
    expect(selectedMarker().dataset.city).toBe('riga');
    expect(markers()).toHaveLength(10);
  });
});
