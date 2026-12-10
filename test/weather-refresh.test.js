'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

const settle = () => new Promise((r) => setTimeout(r, 30));

test('returning to the app refreshes stale weather, and a failed refresh keeps what was on screen', async (t) => {
  let forecastCalls = 0;
  let fail = false;
  const { elements } = loadApp({
    fetchImpl: mockFetch([
      ['v1/forecast', () => {
        forecastCalls++;
        if (fail) throw new Error('offline');
        const res = makeWeatherResponse();
        res.current.pressure_msl = 1000 + forecastCalls;
        return res;
      }],
      ['v1/air-quality', makeAirQualityResponse()],
    ]),
  });
  await waitFor(() => elements.mainPanel.innerHTML.includes('1001 hPa'));

  const realNow = Date.now;
  t.after(() => { Date.now = realNow; });
  const comeBack = () => document.dispatchEvent({ type: 'visibilitychange' });

  comeBack();
  await settle();
  assert.equal(forecastCalls, 1, 'fresh weather must not be requested again');

  Date.now = () => realNow() + 16 * 60 * 1000;
  fail = true;
  comeBack();
  await settle();
  assert.equal(forecastCalls, 2);
  assert.match(elements.mainPanel.innerHTML, /1001 hPa/);

  fail = false;
  comeBack();
  await settle();
  assert.equal(forecastCalls, 3, 'a failed refresh must not block the next one');
  assert.match(elements.mainPanel.innerHTML, /1003 hPa/);
});
