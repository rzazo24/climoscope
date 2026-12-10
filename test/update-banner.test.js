'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./dom-stub');

const settle = () => new Promise((r) => setTimeout(r, 30));

async function setup() {
  const etags = { './': 'a', 'css/style.css': 'b', 'js/app.js': 'c' };
  const server = { etags, status: 200 };
  const { elements } = loadApp({
    fetchImpl: async (url) => (url in etags
      ? new Response(null, { status: server.status, headers: { etag: etags[url] } })
      : new Response('{}', { status: 404 })),
  });
  await settle();
  const check = async () => {
    document.dispatchEvent({ type: 'visibilitychange' });
    await settle();
    return elements.updateBanner.style.display === 'flex';
  };
  return { server, check };
}

for (const file of ['./', 'css/style.css', 'js/app.js']) {
  test(`the update banner shows when ${file} changes`, async () => {
    const { server, check } = await setup();
    assert.equal(await check(), false, 'nothing changed yet');
    server.etags[file] = 'new';
    assert.equal(await check(), true);
  });
}

test('a server error is not mistaken for a new version', async () => {
  const { server, check } = await setup();
  server.status = 500;
  server.etags['./'] = 'error-page';
  assert.equal(await check(), false);
});
