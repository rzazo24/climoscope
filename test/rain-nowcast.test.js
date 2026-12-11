'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

const QUARTER = 15 * 60 * 1000;
const madrid = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
// Open-Meteo's format, in Madrid time: "2024-07-01T20:15"
const madridTime = (ms) => {
  const p = Object.fromEntries(madrid.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

// 15-minute data from the current quarter (index 1) to 3 hours ahead, as
// Open-Meteo returns it with past_minutely_15=1. `mm[k]` is the k-th quarter
// from now on (k = 0 covers now to +15 min).
function minutely(mm = [], { snow = false, shiftQuarters = 0 } = {}) {
  const nowQuarter = Math.floor(Date.now() / QUARTER) * QUARTER + shiftQuarters * QUARTER;
  const time = Array.from({ length: 14 }, (_, i) => madridTime(nowQuarter + (i - 1) * QUARTER));
  const precipitation = time.map((_, i) => (i >= 2 ? mm[i - 2] || 0 : 0));
  return { time, precipitation, snowfall: precipitation.map((v) => (snow && v > 0 ? 0.3 : 0)) };
}

async function nowcastFor(minutely15) {
  const res = makeWeatherResponse();
  if (minutely15) res.minutely_15 = minutely15;
  const { elements } = loadApp({
    fetchImpl: mockFetch([['v1/forecast', res], ['v1/air-quality', makeAirQualityResponse()]]),
  });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  const m = elements.mainPanel.innerHTML.match(/<div class="nowcast"[^>]*>(.*?)<\/div>/s);
  return { html: m ? m[1] : null, data: minutely15 };
}

const at = (str) => new Date(str).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

test('nothing is shown when it stays dry, for a few drops, or without 15-minute data', async () => {
  assert.equal((await nowcastFor(null)).html, null);
  assert.equal((await nowcastFor(minutely([]))).html, null);
  assert.equal((await nowcastFor(minutely([0, 0.05, 0.05]))).html, null);
});

test('rain that starts later says roughly when', async () => {
  const { html, data } = await nowcastFor(minutely([0, 0, 0, 0.4, 0.8]));
  // The 4th quarter from now starts when the 3rd ends.
  assert.match(html, new RegExp(`Rain expected around ${at(data.time[4])}`));
  assert.match(html, /data-icon="rain"/);
});

test('rain that is falling now says when it stops, or that it goes on', async () => {
  const stopping = await nowcastFor(minutely([0.5, 0.5, 0.3, 0, 0]));
  assert.match(stopping.html, new RegExp(`Rain stopping around ${at(stopping.data.time[4])}`));
  const all = await nowcastFor(minutely([1, 1, 1, 1, 1, 1, 1, 1]));
  assert.match(all.html, /Rain for the next 2 hours/);
});

test('snow is called snow', async () => {
  const { html } = await nowcastFor(minutely([0, 0.6], { snow: true }));
  assert.match(html, /Snow expected around/);
  assert.match(html, /data-icon="snow"/);
});

test('data that no longer covers the next 2 hours is ignored', async () => {
  assert.equal((await nowcastFor(minutely([1, 1, 1], { shiftQuarters: -12 }))).html, null);
  assert.equal((await nowcastFor(minutely([1, 1, 1], { shiftQuarters: 8 }))).html, null);
});
