import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkOfficeMap(page) {
  const office = page.locator('[data-office-map][data-ready="true"]');
  const search = office.getByRole('searchbox', { name: 'Search locations' });
  const selected = office.locator('[data-office-name]');
  const frame = office.locator('iframe[data-office-frame]');
  const london = office.getByRole('button', { name: 'London', exact: true });
  const address = 'Shoreditch, London, United Kingdom';
  await office.waitFor();
  assert.equal((await selected.innerText()).trim(), 'Riga');
  assert.equal(await frame.count(), 0, 'The map loads when requested');
  const pin = office.getByRole('button', { name: 'Show San Francisco office' });
  await pin.click();
  assert.equal((await selected.innerText()).trim(), 'San Francisco');
  assert.equal(await pin.getAttribute('aria-pressed'), 'true');
  assert.equal(await office.getByRole('button', { name: 'San Francisco', exact: true }).getAttribute('aria-pressed'), 'true');
  await search.fill('lOnDoN');
  assert.equal(await office.getByRole('button', { name: 'Riga', exact: true }).count(), 0);
  await london.click();
  const directoryBounds = await office.locator('.office-directory').boundingBox();
  const detailBounds = await office.locator('.office-detail').boundingBox();
  assert.equal(await selected.evaluate(node => node === document.activeElement),
    detailBounds.y > directoryBounds.y, 'Move focus to the selected office when its panel is below the list');
  assert.equal(await london.getAttribute('aria-pressed'), 'true');
  assert.equal((await selected.innerText()).trim(), 'London');
  assert.equal((await office.locator('[data-office-address]').innerText()).trim(), address);
  const external = new URL(await office.getByRole('link', { name: 'Open in Google Maps' }).getAttribute('href'));
  const directions = new URL(await office.getByRole('link', { name: 'Directions' }).getAttribute('href'));
  for (const url of [external, directions]) {
    assert.equal(url.origin, 'https://www.google.com');
    assert.equal(url.searchParams.get('api'), '1');
  }
  assert.equal(external.searchParams.get('query'), address);
  assert.equal(directions.searchParams.get('destination'), address);

  await office.getByRole('button', { name: 'Load Google map', exact: true }).click();
  await frame.waitFor({ state: 'attached' });
  assert.equal(new URL(await frame.getAttribute('src')).searchParams.get('q'), address);
  await search.fill('unmatched city');
  assert.equal(await london.count(), 0);
  await search.fill('');
  await office.getByRole('button', { name: 'Tokyo', exact: true }).click();
  assert.equal((await selected.innerText()).trim(), 'Tokyo');
  const tokyoAddress = (await office.locator('[data-office-address]').innerText()).trim();
  assert.equal(new URL(await frame.getAttribute('src')).searchParams.get('q'), tokyoAddress);

  const add = office.getByRole('button', { name: 'Add location', exact: true });
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'Add location' });
  const name = dialog.getByRole('textbox', { name: 'Location name' });
  const customName = 'Field office & studio';
  const customAddress = '1 Harbour Road, Helsinki, Finland';
  await name.fill(customName);
  await dialog.getByRole('textbox', { name: 'Address' }).fill(customAddress);
  await dialog.getByRole('button', { name: 'Save location' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await selected.filter({ hasText: customName }).waitFor();
  assert.equal(await frame.count(), 0, 'Saving a custom address returns to the local overview');
  await page.reload();
  await office.waitFor();
  assert.equal((await selected.innerText()).trim(), customName);
  assert.equal((await office.locator('[data-office-address]').innerText()).trim(), customAddress);
  await search.fill('harbour');
  assert.equal(await office.getByRole('button', { name: customName, exact: true }).getAttribute('aria-pressed'), 'true');
  const cityLink = office.getByRole('link', { name: 'View city sessions' });
  assert.equal(await cityLink.count(), 0, 'Custom offices have no linked session data');
  await search.fill('London');
  await london.click();
  await cityLink.click();
  await page.waitForURL(url => url.pathname.endsWith('/vector-maps.html') && url.searchParams.get('city') === 'london');
  const vector = page.locator('[data-vector-explorer][data-ready="true"]');
  assert.equal((await vector.locator('[data-city-name]').innerText()).trim(), 'London');
  await vector.getByRole('link', { name: 'View office' }).click();
  await page.waitForURL(url => url.pathname.endsWith('/google-maps.html') && url.searchParams.get('office') === 'london');
  await office.waitFor();
  assert.equal((await selected.innerText()).trim(), 'London');
}

export async function checkVectorMap(page) {
  const root = page.locator('[data-vector-explorer][data-ready="true"]');
  const region = root.getByRole('combobox', { name: 'Region', exact: true });
  const markers = root.locator('[data-vmap] .jvm-marker[data-city]');
  const rows = root.locator('[data-vector-city]:visible');
  const london = rows.and(page.locator('[data-vector-city="london"]'));
  const berlin = markers.and(page.locator('[data-city="berlin"]'));
  const total = root.locator('[data-map-total]');
  const name = root.locator('[data-city-name]');
  const sessions = root.locator('[data-city-sessions]');
  await root.waitFor();
  assert.equal(await markers.count(), 10);
  assert.equal((await name.innerText()).trim(), 'Riga');
  assert.match(await total.innerText(), /2,184/);
  await region.selectOption('europe');
  await berlin.waitFor();
  assert.equal(await rows.count(), 3);
  assert.equal(await markers.count(), 3);
  assert.match(await total.innerText(), /1,214/);
  await london.focus();
  await london.press('Enter');
  assert.equal(await london.getAttribute('aria-pressed'), 'true');
  assert.equal(await markers.and(page.locator('[data-city="london"]')).getAttribute('data-selected'), 'true');
  assert.equal((await name.innerText()).trim(), 'London');
  assert.match(await sessions.innerText(), /412/);

  await berlin.click();
  assert.equal((await name.innerText()).trim(), 'Berlin');
  assert.equal(new URL(page.url()).searchParams.get('city'), 'berlin');
  assert.equal(new URL(page.url()).searchParams.get('region'), 'europe');
  await page.reload();
  await root.waitFor();
  assert.equal(await region.inputValue(), 'europe');
  assert.equal(await rows.and(page.locator('[data-vector-city="berlin"]')).getAttribute('aria-pressed'), 'true');
  assert.match(await sessions.innerText(), /316/);
  const theme = page.getByRole('button', { name: 'Toggle theme' });
  await theme.click();
  await berlin.waitFor();
  assert.equal(await region.inputValue(), 'europe');
  assert.equal((await name.innerText()).trim(), 'Berlin');
  assert.equal(await berlin.getAttribute('data-selected'), 'true');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    root.getByRole('button', { name: 'Export SVG', exact: true }).click(),
  ]);
  assert.match(download.suggestedFilename(), /\.svg$/i);
  const xml = await readFile(await download.path(), 'utf8');
  const exported = await page.evaluate(source => {
    const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
    const markers = [...svg.querySelectorAll('.jvm-marker[data-city]')];
    const swatch = document.createElement('canvas').getContext('2d');
    function normalize(color) {
      swatch.fillStyle = '#010203';
      swatch.fillStyle = color;
      return swatch.fillStyle;
    }
    const colorsMatch = markers.every(marker => {
      const live = document.querySelector(`[data-vmap] .jvm-marker[data-city="${marker.getAttribute('data-city')}"]`);
      const fill = marker.style.fill || marker.getAttribute('fill');
      return live && fill && !fill.includes('var(') && normalize(fill) === normalize(getComputedStyle(live).fill);
    });
    return {
      namespace: svg.namespaceURI,
      title: svg.querySelector('title')?.textContent,
      description: svg.querySelector('desc')?.textContent,
      regions: svg.querySelectorAll('path[d]').length,
      cities: markers.map(marker => marker.getAttribute('data-city')).sort(),
      selectedCity: markers.find(marker => marker.getAttribute('data-selected') === 'true')?.getAttribute('data-city'),
      colorsMatch,
    };
  }, xml);
  assert.equal(exported.namespace, 'http://www.w3.org/2000/svg');
  const summary = `${exported.title} ${exported.description}`;
  assert.match(summary, /Europe/);
  assert.match(summary, /Berlin/);
  assert.equal(exported.selectedCity, 'berlin');
  assert(exported.colorsMatch, 'The exported markers use their active theme fills');
  assert(exported.regions > 100, 'The download contains world geometry');
  assert.deepEqual(exported.cities, ['berlin', 'london', 'riga']);
  await theme.click();
  const geometry = root.locator('[data-vmap] svg g[transform]').first();
  const beforeZoom = await geometry.getAttribute('transform');
  await root.getByRole('button', { name: 'Zoom in', exact: true }).click();
  assert.notEqual(await geometry.getAttribute('transform'), beforeZoom, 'Zoom changes the map extent');
  await root.getByRole('button', { name: 'Reset view', exact: true }).click();
  await markers.and(page.locator('[data-city="tokyo"]')).waitFor();
  assert.equal(await region.inputValue(), 'all');
  assert.equal(await markers.count(), 10);
  assert.equal((await name.innerText()).trim(), 'Riga');
}
