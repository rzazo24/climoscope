'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

// The rest of the suite runs js/app.js against a fake document that makes up
// any element it's asked for, so it passes even with a broken index.html:
// 1.4.8 shipped an empty one. These check the real file.
const html = read('index.html');

test('index.html has every element js/app.js looks up by id', () => {
  const ids = [...read('js/app.js').matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(ids.length > 0);
  const missing = ids.filter((id) => !html.includes(`id="${id}"`));
  assert.deepEqual(missing, []);
});

test('index.html loads the app script and stylesheet', () => {
  assert.match(html, /<script src="js\/app\.js"><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="css\/style\.css">/);
});

test('every file the service worker precaches exists and is not empty', () => {
  // A single missing file makes cache.addAll() reject and the install fail.
  const list = read('sw.js').match(/PRECACHE_URLS = \[([^\]]*)\]/)[1];
  const files = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(files.length > 0);
  for (const file of files) assert.ok(fs.statSync(path.join(ROOT, file)).size > 0, `${file} is empty`);
});

test('the footer version matches the latest release in CHANGELOG.md', () => {
  const latest = read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\]/m)[1];
  assert.ok(html.includes(`>v${latest}</a>`), `expected v${latest} in the footer`);
});
