'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp, waitFor } = require('./dom-stub');
const { mockFetch } = require('./mock-fetch');
const { makeWeatherResponse, makeAirQualityResponse } = require('./fixtures');

const fetchImpl = mockFetch([['v1/forecast', makeWeatherResponse()], ['v1/air-quality', makeAirQualityResponse()]]);

// loadApp() sets navigator to an empty object just before loading app.js,
// so the device languages are added at that moment.
function startWith({ languages, saved }) {
  const realDefine = Object.defineProperty;
  Object.defineProperty = function (obj, prop, desc) {
    if (obj === global && prop === 'navigator') desc = { ...desc, value: { ...desc.value, languages, language: languages[0] } };
    return realDefine(obj, prop, desc);
  };
  try {
    return loadApp({ fetchImpl, localStorageSeed: saved ? { 'climoscope:lang': saved } : {} });
  } finally {
    Object.defineProperty = realDefine;
  }
}

test('a first visit uses Spanish when the device prefers it', async () => {
  const { elements } = startWith({ languages: ['es-ES', 'en'] });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  assert.equal(elements.cityInput.placeholder, 'Buscar ciudad...');
});

test('other languages get English', async () => {
  const { elements } = startWith({ languages: ['fr-FR', 'es-ES'] });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  assert.equal(elements.cityInput.placeholder, 'Search city...');
});

test('a saved choice wins over the device language', async () => {
  const { elements } = startWith({ languages: ['es-ES'], saved: 'en' });
  await waitFor(() => elements.mainPanel.innerHTML.includes('metric'));
  assert.equal(elements.cityInput.placeholder, 'Search city...');
});
