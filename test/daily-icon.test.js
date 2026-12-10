'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// Renders a first day with daylight from 8:00 to 17:59 (10 hours) and returns
// its icon. `codes` maps an hour to its weather code; the rest are `base`.
async function firstDayIcon({ base = 0, codes = {}, daily = 45, isDay = (h) => h >= 8 && h < 18 }) {
  const res = makeWeatherResponse();
  res.hourly.weathercode = res.hourly.time.map((_, h) => (h in codes ? codes[h] : base));
  res.hourly.is_day = res.hourly.time.map((_, h) => Number(isDay(h)));
  res.daily.weathercode[0] = daily;
  const { elements } = loadApp({
    fetchImpl: mockFetch([['v1/forecast', res], ['v1/air-quality', makeAirQualityResponse()]]),
  });
  await waitFor(() => elements.dailyList.innerHTML.includes('day-row'));
  return elements.dailyList.innerHTML.match(/data-icon="(\w+)"/)[1];
}

test('fog at dawn does not mark a sunny day as foggy', async () => {
  assert.equal(await firstDayIcon({ codes: { 6: 45, 7: 45, 8: 45, 9: 45 } }), 'sun');
});

test('a day that is mostly foggy still shows fog', async () => {
  assert.equal(await firstDayIcon({ base: 45, codes: { 14: 0, 15: 0, 16: 0 } }), 'fog');
});

test('night hours do not count', async () => {
  assert.equal(await firstDayIcon({ base: 63, codes: Object.fromEntries([8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((h) => [h, 3])) }), 'cloud');
});

test('rain shows from a quarter of the daylight hours, not for a brief shower', async () => {
  assert.equal(await firstDayIcon({ base: 3, codes: { 12: 61, 13: 61 } }), 'cloud');
  assert.equal(await firstDayIcon({ base: 3, codes: { 12: 61, 13: 63, 14: 61 } }), 'rain');
});

test('a single hour of thunderstorm always shows', async () => {
  assert.equal(await firstDayIcon({ codes: { 16: 95 } }), 'storm');
});

test('polar night uses the whole day, and missing hourly codes fall back to the daily one', async () => {
  assert.equal(await firstDayIcon({ base: 3, isDay: () => false }), 'cloud');
  assert.equal(await firstDayIcon({ base: null, daily: 71 }), 'snow');
});
