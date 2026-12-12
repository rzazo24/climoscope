'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// Historical daily highs for whatever range the app asks for, all equal to `max`.
function archive(max, calls) {
  return (url) => {
    calls.push(url);
    const p = new URL(url).searchParams;
    const time = [];
    for (let d = new Date(`${p.get('start_date')}T00:00Z`); d <= new Date(`${p.get('end_date')}T00:00Z`); d = new Date(d.getTime() + 86400000)) {
      time.push(d.toISOString().slice(0, 10));
    }
    return { daily: { time, temperature_2m_max: time.map(() => max) } };
  };
}

function start({ todayMax = 15, normal = 11, seed = {}, fail = false } = {}) {
  const res = makeWeatherResponse();
  res.daily.temperature_2m_max[0] = todayMax;
  const calls = [];
  const { elements, store } = loadApp({
    fetchImpl: mockFetch([
      ['v1/forecast', res],
      ['v1/air-quality', makeAirQualityResponse()],
      ['archive-api', fail ? () => new Response('error', { status: 500 }) : archive(normal, calls)],
    ]),
    localStorageSeed: seed,
  });
  return { elements, store, calls };
}
const line = (html) => (html.match(/<div class="vs-normal"[^>]*>(.*?)<\/div>/) || [])[1];

test('a warmer day says by how much, once the history arrives', async () => {
  const { elements, store, calls } = start({ todayMax: 15, normal: 11 });
  await waitFor(() => line(elements.mainPanel.innerHTML));
  assert.equal(line(elements.mainPanel.innerHTML), '4° above normal');
  assert.equal(calls.length, 1);
  const url = new URL(calls[0]);
  assert.equal(url.searchParams.get('daily'), 'temperature_2m_max');
  // 10 years back, ending a year ago (plus the ±7-day window)
  const years = (new Date(url.searchParams.get('end_date')) - new Date(url.searchParams.get('start_date'))) / (365.25 * 86400000);
  assert.ok(years > 9 && years < 9.2, `range of ${years} years`);
  assert.equal(Object.values(JSON.parse(store['climoscope:normals']))[0].max, 11);
});

test('colder days, and days close to normal', async () => {
  const colder = start({ todayMax: 6, normal: 11 });
  await waitFor(() => line(colder.elements.mainPanel.innerHTML));
  assert.equal(line(colder.elements.mainPanel.innerHTML), '5° below normal');
  const close = start({ todayMax: 12, normal: 11 });
  await waitFor(() => line(close.elements.mainPanel.innerHTML));
  assert.equal(line(close.elements.mainPanel.innerHTML), 'Normal for the season');
});

test('the difference is converted for °F', async () => {
  const { elements } = start({ todayMax: 15, normal: 11, seed: { 'climoscope:unit': 'F' } });
  await waitFor(() => line(elements.mainPanel.innerHTML));
  assert.equal(line(elements.mainPanel.innerHTML), '7° above normal');
});

test('a saved normal is used without asking again', async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: makeWeatherResponse().timezone }).format(new Date());
  const key = `40.42,-3.70,${today.slice(5)}`;
  const { elements, calls } = start({ seed: { 'climoscope:normals': JSON.stringify({ [key]: { max: 20, savedAt: Date.now() } }) } });
  await waitFor(() => line(elements.mainPanel.innerHTML));
  assert.equal(line(elements.mainPanel.innerHTML), '5° below normal');
  assert.equal(calls.length, 0);
});

test('without history there is no line, and the rest still works', async () => {
  const { elements } = start({ fail: true });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(line(elements.mainPanel.innerHTML), undefined);
});
