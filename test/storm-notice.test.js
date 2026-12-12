'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// The fixture's hours are all on one past day, so the "current hour" is the first.
async function notices(codes) {
  const res = makeWeatherResponse();
  res.hourly.weathercode = res.hourly.time.map((_, i) => codes[i] ?? 0);
  const { elements } = loadApp({ fetchImpl: mockFetch([['v1/forecast', res], ['v1/air-quality', makeAirQualityResponse()]]) });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  return [...elements.mainPanel.innerHTML.matchAll(/<div class="nowcast"[^>]*>.*?data-icon="(\w+)".*?<span>(.*?)<\/span><\/div>/gs)]
    .map((m) => `${m[1]}: ${m[2]}`);
}

test('a thunderstorm now, and one later with hail', async () => {
  assert.deepEqual(await notices({ 0: 95, 1: 95 }), ['storm: Thunderstorm now']);
  const later = await notices({ 5: 95, 6: 96 });
  assert.equal(later.length, 1);
  assert.match(later[0], /^storm: Thunderstorms with hail possible around .+$/);
});

test('no notice without storms in the next 12 hours', async () => {
  assert.deepEqual(await notices({ 3: 63, 4: 80 }), []);
  assert.deepEqual(await notices({ 13: 95 }), []);
});
