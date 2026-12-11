'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

const MADRID = { name: 'Madrid', country: 'Spain', lat: 40.4168, lon: -3.7038 };
const settle = () => new Promise((r) => setTimeout(r, 30));

function savedWeather(overrides = {}) {
  const data = makeWeatherResponse();
  data.current.pressure_msl = 999;
  return JSON.stringify({ data, airQuality: null, ...MADRID, loadedAt: Date.now() - 60 * 60 * 1000, ...overrides });
}

// The forecast API is down (offline) until `server.online` is set.
function setup(seed, { online = false } = {}) {
  const server = { online };
  const onlineFetch = mockFetch([['v1/forecast', makeWeatherResponse()], ['v1/air-quality', makeAirQualityResponse()]]);
  const { elements, store } = loadApp({
    fetchImpl: (url) => (server.online ? onlineFetch(url) : Promise.reject(new TypeError('Failed to fetch'))),
    localStorageSeed: { 'climoscope:lastCity': JSON.stringify(MADRID), ...seed },
  });
  return { elements, store, server };
}

test('a successful load saves the forecast', async () => {
  const { elements, store } = setup({}, { online: true });
  await waitFor(() => 'climoscope:lastWeather' in store);
  assert.equal(JSON.parse(store['climoscope:lastWeather']).name, 'Madrid');
  assert.doesNotMatch(elements.mainPanel.innerHTML, /offline-note/);
});

test('offline, the saved forecast is shown with a note, and replaced once back online', async () => {
  const { elements, server } = setup({ 'climoscope:lastWeather': savedWeather() });
  await waitFor(() => elements.mainPanel.innerHTML.includes('offline-note'));
  assert.match(elements.mainPanel.innerHTML, /999 hPa/);
  assert.match(elements.mainPanel.innerHTML, /Offline · last updated: /);

  server.online = true;
  window.dispatchEvent({ type: 'online' });
  await waitFor(() => !elements.mainPanel.innerHTML.includes('offline-note'));
  assert.doesNotMatch(elements.mainPanel.innerHTML, /999 hPa/);
});

test('a forecast saved for another place, or too long ago, is not used', async () => {
  for (const overrides of [{ lat: 48.85, lon: 2.35, name: 'Paris' }, { loadedAt: Date.now() - 6 * 24 * 60 * 60 * 1000 }]) {
    const { elements } = setup({ 'climoscope:lastWeather': savedWeather(overrides) });
    await waitFor(() => elements.mainPanel.innerHTML.includes('status-line error'));
    await settle();
  }
});

test('a forecast saved on an earlier day starts the 7-day list at today', async () => {
  // Saved yesterday: hourly data for yesterday and today, daily from yesterday on.
  const dayInMadrid = (offsetDays) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })
    .format(new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000));
  const data = makeWeatherResponse();
  const [yesterday, today] = [dayInMadrid(-1), dayInMadrid(0)];
  data.hourly.time = [yesterday, today].flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
  for (const key of ['temperature_2m', 'weathercode', 'precipitation_probability', 'uv_index']) {
    data.hourly[key] = data.hourly.time.map((_, i) => data.hourly[key][i % 24]);
  }
  data.daily.time = Array.from({ length: 7 }, (_, i) => dayInMadrid(i - 1));

  const { elements } = setup({ 'climoscope:lastWeather': savedWeather({ data, loadedAt: Date.now() - 20 * 60 * 60 * 1000 }) });
  await waitFor(() => elements.mainPanel.innerHTML.includes('offline-note'));

  const rows = elements.dailyList.innerHTML.split('class="day-row"').slice(1);
  assert.equal(rows.length, 6);
  assert.match(rows[0], /<div class="d-name">Today<\/div>/);
  assert.match(rows[0], /<span class="d-max">21°<\/span>/); // yesterday's max was 20°
});
