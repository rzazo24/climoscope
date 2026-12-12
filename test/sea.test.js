'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// Madrid is the start city; the marine API answers with a sea cell `offset` degrees away.
function start(marine) {
  const calls = [];
  const { elements } = loadApp({
    fetchImpl: mockFetch([
      ['v1/forecast', makeWeatherResponse()],
      ['v1/air-quality', makeAirQualityResponse()],
      ['marine-api', (url) => { calls.push(url); return marine(new URL(url).searchParams); }],
    ]),
  });
  return { elements, calls };
}
const near = (current) => (p) => ({ latitude: Number(p.get('latitude')) + 0.05, longitude: Number(p.get('longitude')), current });
const seaRow = (html) => (html.match(/<div class="sun-row sea-row".*?<\/div>\s*<\/div>\s*`?/s) || [])[0];
const settle = () => new Promise((r) => setTimeout(r, 50));

test('a coastal place shows waves, period and water temperature', async () => {
  const { elements, calls } = start(near({ wave_height: 1.24, wave_period: 8.4, sea_surface_temperature: 15.6 }));
  await waitFor(() => elements.mainPanel.innerHTML.includes('sea-row'));
  const html = elements.mainPanel.innerHTML;
  assert.match(html, /<div class="val">1\.2 m<\/div><div class="lbl">Waves<\/div>/);
  assert.match(html, /<div class="val">8 s<\/div><div class="lbl">Wave period<\/div>/);
  assert.match(html, /<div class="val">16°<\/div><div class="lbl">Water<\/div>/);
  assert.match(new URL(calls[0]).searchParams.get('current'), /wave_height/);
});

test('a sea cell far away, or without values, shows nothing', async () => {
  const far = start((p) => ({ latitude: Number(p.get('latitude')) + 2, longitude: Number(p.get('longitude')), current: { wave_height: 1, wave_period: 6, sea_surface_temperature: 14 } }));
  await waitFor(() => far.calls.length === 1);
  await settle();
  assert.equal(seaRow(far.elements.mainPanel.innerHTML), undefined);

  const empty = start(near({ wave_height: null, wave_period: null, sea_surface_temperature: null }));
  await waitFor(() => empty.calls.length === 1);
  await settle();
  assert.equal(seaRow(empty.elements.mainPanel.innerHTML), undefined);
});

test('if the marine API fails, the rest still works', async () => {
  const { elements, calls } = start(() => new Response('error', { status: 500 }));
  await waitFor(() => calls.length === 1);
  await settle();
  assert.match(elements.mainPanel.innerHTML, /metric/);
  assert.doesNotMatch(elements.mainPanel.innerHTML, /sea-row/);
});
