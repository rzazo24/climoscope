'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

const settle = () => new Promise((r) => setTimeout(r, 30));

// Loads the app with one favorite (Paris) and presses "use my location",
// leaving the position pending until the test calls geo.success/geo.error.
async function startLocating() {
  const urls = [];
  const inner = mockFetch([
    ['v1/forecast', makeWeatherResponse()],
    ['v1/air-quality', makeAirQualityResponse()],
    ['nominatim', { name: 'Bilbao', address: { country: 'Spain' } }],
  ]);
  const { elements, store } = loadApp({
    fetchImpl: async (url) => { urls.push(String(url)); return inner(url); },
    localStorageSeed: {
      'climoscope:favorites': JSON.stringify([{ name: 'Paris', country: 'France', lat: 48.85341, lon: 2.3488 }]),
    },
  });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));

  const geo = {};
  global.navigator = {
    geolocation: { getCurrentPosition(success, error) { Object.assign(geo, { success, error }); } },
  };
  elements.geoBtn.click();
  return { elements, store, urls, geo };
}

const position = { coords: { latitude: 43.2630126, longitude: -2.9349852 } };

test('the exact position is rounded before it is stored or sent anywhere', async () => {
  const { elements, store, urls, geo } = await startLocating();
  geo.success(position);
  await waitFor(() => elements.mainPanel.innerHTML.includes('Bilbao'));

  const saved = JSON.parse(store['climoscope:lastCity']);
  assert.equal(saved.lat, 43.26);
  assert.equal(saved.lon, -2.93);
  assert.ok(!urls.some((u) => u.includes('43.263') || u.includes('2.9349')));
});

test('a city picked while locating is not replaced by the late position', async () => {
  const { elements, geo } = await startLocating();
  elements.favoritesMenu.querySelector('.suggestion-item').click();
  await waitFor(() => elements.mainPanel.innerHTML.includes('Paris'));

  geo.success(position);
  await settle();
  assert.match(elements.mainPanel.innerHTML, /Paris/);
  assert.equal(elements.geoBtn.disabled, false);
});

test('a city picked while locating is not replaced by a late geolocation error', async () => {
  const { elements, geo } = await startLocating();
  elements.favoritesMenu.querySelector('.suggestion-item').click();
  await waitFor(() => elements.mainPanel.innerHTML.includes('Paris'));

  geo.error(new Error('timeout'));
  await settle();
  assert.match(elements.mainPanel.innerHTML, /Paris/);
});
