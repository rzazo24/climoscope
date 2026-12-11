'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// The other test files assert on #mainPanel (or localStorage). The hourly
// strip, the 7-day list, the day/night sky switch and the clock are separate
// render targets that nothing exercised.
function weatherFetch(weather) {
  return mockFetch([
    ['v1/forecast', weather],
    ['v1/air-quality', makeAirQualityResponse()],
  ]);
}

test('the hourly strip renders 24 columns, labelling the first one "Now"', async () => {
  const { elements } = loadApp({ fetchImpl: weatherFetch(makeWeatherResponse()) });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));

  const cols = elements.hourlyScroll.innerHTML.match(/class="hour-col"/g) || [];
  assert.strictEqual(cols.length, 24);
  assert.match(elements.hourlyScroll.innerHTML, /class="h-time">Now</);
  assert.strictEqual(elements.hourlyPanel.style.display, 'block');
});

test('the daily list renders one row per forecast day', async () => {
  const { elements } = loadApp({ fetchImpl: weatherFetch(makeWeatherResponse()) });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));

  const rows = elements.dailyList.innerHTML.match(/class="day-row"/g) || [];
  assert.strictEqual(rows.length, 7);
  assert.match(elements.dailyList.innerHTML, /class="d-name">Today</);
  assert.strictEqual(elements.dailyPanel.style.display, 'block');
});

test('a clear night shows the stars layer; a clear day hides it', async () => {
  const base = makeWeatherResponse();
  const clearNight = makeWeatherResponse({ current: { ...base.current, weathercode: 0, is_day: 0 } });
  const clearDay = makeWeatherResponse({ current: { ...base.current, weathercode: 0, is_day: 1 } });

  const night = loadApp({ fetchImpl: weatherFetch(clearNight) });
  await waitFor(() => night.elements.mainPanel.innerHTML.includes('metric'));
  assert.strictEqual(night.elements.starsLayer.classList.contains('visible'), true);

  const day = loadApp({ fetchImpl: weatherFetch(clearDay) });
  await waitFor(() => day.elements.mainPanel.innerHTML.includes('metric'));
  assert.strictEqual(day.elements.starsLayer.classList.contains('visible'), false);
});

test('an unknown timezone in the forecast falls back to the device clock instead of breaking the render', async () => {
  const { elements } = loadApp({ fetchImpl: weatherFetch(makeWeatherResponse({ timezone: 'Not/AZone' })) });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));

  assert.match(elements.mainPanel.innerHTML, /Madrid/); // updateClock's throw didn't abort renderAll
  assert.match(elements.clockNow.textContent, /·/); // "HH:MM · D Mon" fallback format
});

test('the hourly strip shows a moon instead of a sun at night', async () => {
  const res = makeWeatherResponse();
  res.hourly.weathercode = res.hourly.time.map(() => 0);
  res.hourly.is_day = res.hourly.time.map((_, i) => (i >= 8 && i < 18 ? 1 : 0));
  const { elements } = loadApp({ fetchImpl: weatherFetch(res) });
  await waitFor(() => elements.hourlyScroll.innerHTML.includes('hour-col'));

  assert.equal(elements.hourlyScroll.innerHTML.split('data-icon="sun"').length - 1, 10);
  assert.equal(elements.hourlyScroll.innerHTML.split('data-icon="moon"').length - 1, 14);
});

test('every weather code renders an icon from the set, by day and by night', async () => {
  const codes = [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99, 1234];
  for (const isDay of [1, 0]) {
    for (const code of codes) {
      const res = makeWeatherResponse();
      res.hourly.weathercode = res.hourly.time.map(() => code);
      res.hourly.is_day = res.hourly.time.map(() => isDay);
      const { elements } = loadApp({ fetchImpl: weatherFetch(res) });
      await waitFor(() => elements.hourlyScroll.innerHTML.includes('hour-col'));
      assert.match(elements.hourlyScroll.innerHTML, /<svg class="wx-icon"/);
      assert.doesNotMatch(elements.hourlyScroll.innerHTML, /undefined/, `code ${code}, is_day ${isDay}`);
    }
  }
});

test('the hourly chart has a point and a label per hour, and bars only where rain is possible', async () => {
  const res = makeWeatherResponse();
  res.hourly.precipitation_probability = res.hourly.time.map((_, i) => (i === 3 ? 40 : i === 4 ? 100 : 0));
  const { elements } = loadApp({ fetchImpl: weatherFetch(res) });
  await waitFor(() => elements.hourlyScroll.innerHTML.includes('hourly-chart'));
  const html = elements.hourlyScroll.innerHTML;

  assert.equal((html.match(/class="chart-dot/g) || []).length, 24);
  assert.equal((html.match(/class="chart-temp"/g) || []).length, 24);
  assert.equal((html.match(/class="chart-rain"/g) || []).length, 2);
  assert.match(html, /class="chart-precip" x="194" y="[\d.]+">40%<\/text>/);
  assert.match(html, /<text class="chart-temp" x="26" y="[\d.]+">15°<\/text>/); // first hour, first column
  assert.doesNotMatch(html, /NaN/);
});

test('a day with the same temperature every hour draws a flat line', async () => {
  const res = makeWeatherResponse();
  res.hourly.temperature_2m = res.hourly.time.map(() => 7);
  const { elements } = loadApp({ fetchImpl: weatherFetch(res) });
  await waitFor(() => elements.hourlyScroll.innerHTML.includes('hourly-chart'));
  const ys = [...elements.hourlyScroll.innerHTML.matchAll(/class="chart-dot[^"]*" cx="[\d.]+" cy="([\d.]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ys).size, 1);
  assert.doesNotMatch(elements.hourlyScroll.innerHTML, /NaN|Infinity/);
});

test('the space for rain bars is only kept when rain is possible', async () => {
  const heightFor = async (probs) => {
    const res = makeWeatherResponse();
    res.hourly.precipitation_probability = res.hourly.time.map(probs);
    const { elements } = loadApp({ fetchImpl: weatherFetch(res) });
    await waitFor(() => elements.hourlyScroll.innerHTML.includes('hourly-chart'));
    return Number(elements.hourlyScroll.innerHTML.match(/<svg class="hourly-chart" width="\d+" height="(\d+)"/)[1]);
  };
  const dry = await heightFor(() => 0);
  const wet = await heightFor((_, i) => (i === 20 ? 5 : 0));
  assert.ok(dry < wet, `dry ${dry}, wet ${wet}`);
});
