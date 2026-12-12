'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

// An ensemble answer with `members` members for the forecast's days, where
// member k's high on day d is 10 + k * step(d): the larger the step, the more
// the members disagree.
function ensemble(days, members, step) {
  const daily = { time: days, temperature_2m_max: days.map(() => 10) };
  for (let k = 1; k < members; k++) {
    daily[`temperature_2m_max_member${String(k).padStart(2, '0')}`] = days.map((_, d) => 10 + k * step(d));
  }
  return { daily };
}

function start(answer, seed = {}) {
  const res = makeWeatherResponse();
  const calls = [];
  const { elements } = loadApp({
    fetchImpl: mockFetch([
      ['v1/forecast', res],
      ['v1/air-quality', makeAirQualityResponse()],
      ['ensemble-api', (url) => { calls.push(url); return answer(res.daily.time); }],
    ]),
    localStorageSeed: seed,
  });
  return { elements, calls };
}
const spreads = (html) => [...html.matchAll(/<span class="d-spread">(.*?)<\/span>/g)].map((m) => m[1]);
const settle = () => new Promise((r) => setTimeout(r, 50));

test('uncertain days get a ± and the note explains it', async () => {
  // 40 members; day 0 they agree, then they spread more each day
  const { elements, calls } = start((days) => ensemble(days, 40, (d) => d * 0.05));
  await waitFor(() => elements.dailyList.innerHTML.includes('d-spread'));
  const s = spreads(elements.dailyList.innerHTML);
  assert.equal(s.length, elements.dailyList.innerHTML.split('class="day-row"').length - 1, 'one cell per row, so they line up');
  assert.equal(s[0], '');
  assert.equal(s[1], ''); // ±0.8: under 2°
  assert.equal(s[6], '±5'); // highs 10, 10.3 ... 21.7: p10 11.2, p90 20.5, half of that range 4.7
  assert.equal(elements.dailyNote.textContent, '±: how much the high could vary, according to 40 scenarios of the ICON model');
  assert.match(new URL(calls[0]).searchParams.get('models'), /icon/);
});

test('in °F the ± is converted', async () => {
  const { elements } = start((days) => ensemble(days, 40, (d) => d * 0.05), { 'climoscope:unit': 'F' });
  await waitFor(() => elements.dailyList.innerHTML.includes('d-spread'));
  assert.equal(spreads(elements.dailyList.innerHTML)[6], '±8'); // 4.7 °C of range is 8.4 °F
});

test('no column and no note when the members agree, there are too few, or the API fails', async () => {
  for (const answer of [
    (days) => ensemble(days, 40, () => 0.01),
    (days) => ensemble(days, 5, (d) => d),
    () => new Response('error', { status: 500 }),
  ]) {
    const { elements, calls } = start(answer);
    await waitFor(() => calls.length === 1);
    await settle();
    assert.doesNotMatch(elements.dailyList.innerHTML, /d-spread/);
    assert.equal(elements.dailyNote.textContent, '');
  }
});
