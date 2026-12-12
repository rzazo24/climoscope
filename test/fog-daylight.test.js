'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// The fixture's hours are all on one past day, so the "current hour" is the first.
async function render(change) {
  const res = makeWeatherResponse();
  change(res);
  const { elements } = loadApp({ fetchImpl: mockFetch([['v1/forecast', res], ['v1/air-quality', makeAirQualityResponse()]]) });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  return elements.mainPanel.innerHTML;
}
const notices = (html) => [...html.matchAll(/<div class="nowcast"[^>]*>.*?<span>(.*?)<\/span><\/div>/gs)].map((m) => m[1]);

test('fog now shows the lowest visibility while it lasts', async () => {
  const html = await render((r) => { r.hourly.visibility = r.hourly.time.map((_, i) => [800, 230, 600, 20000][i] ?? 20000); });
  assert.deepEqual(notices(html), ['Fog: visibility 250 m']);
  assert.match(html, /data-icon="fog"/);
});

test('fog later says roughly when', async () => {
  const html = await render((r) => { r.hourly.visibility = r.hourly.time.map((_, i) => (i === 4 ? 400 : 15000)); });
  assert.equal(notices(html).length, 1);
  assert.match(notices(html)[0], /^Fog expected around .+, visibility 400 m$/);
});

test('no notice when it stays clear, fog is more than 6 hours away, or there is no visibility data', async () => {
  assert.deepEqual(notices(await render((r) => { r.hourly.visibility = r.hourly.time.map(() => 12000); })), []);
  assert.deepEqual(notices(await render((r) => { r.hourly.visibility = r.hourly.time.map((_, i) => (i === 8 ? 300 : 12000)); })), []);
  assert.deepEqual(notices(await render(() => {})), []);
});

test('daylight shows today and the change for tomorrow', async () => {
  const longer = await render((r) => { r.daily.daylight_duration = r.daily.time.map((_, i) => 33150 + i * 70); });
  assert.match(longer, /<div class="val">9h 13m<\/div>\s*<div class="lbl">Daylight<\/div>\s*<div class="sub">tomorrow \+1 min<\/div>/);
  const shorter = await render((r) => { r.daily.daylight_duration = r.daily.time.map((_, i) => 33150 - i * 25); });
  assert.match(shorter, /tomorrow −25 s/);
  assert.doesNotMatch(await render(() => {}), /Daylight/);
});
