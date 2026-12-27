'use strict';
const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '../src/yozora-stream.js'), 'utf8');
const context = { window: {}, URLSearchParams, setTimeout, clearTimeout, Date, Promise };
vm.runInNewContext(source, context);
const Stream = context.window.YozoraStreamOrchestrator;

function response(value) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(value)
  };
}

async function run() {
  const requested = [];
  const stream = new Stream({
    workerBase: 'https://worker.example',
    storage: null,
    fetch: async url => {
      const parsed = new URL(url);
      requested.push(parsed.pathname);
      if (parsed.pathname === '/provider/anime-search') {
        return response({ results: [{ id: 154587, title: 'Cowboy Bebop' }] });
      }
      // Keep slower sources pending: the exact catalogue match should start
      // the fast auto-selection path without waiting for them.
      return new Promise(() => {});
    }
  });

  const result = await stream.search('Cowboy Bebop', { autoSelect: true });
  assert.strictEqual(result.autoSelected, true);
  assert.strictEqual(result.partial, true);
  assert.strictEqual(result.selected.title, 'Cowboy Bebop');
  assert.strictEqual(result.selected.id, 154587);
  assert.strictEqual(requested.length, 6, 'all discovery sources should be launched concurrently');
  assert.deepStrictEqual(
    requested.slice().sort(),
    [
      '/provider/anime-search',
      '/provider/anineko-search',
      '/provider/anizone-search',
      '/provider/animeparadise-search',
      '/provider/anime-identity',
      '/provider/anilist-search'
    ].sort()
  );
  process.stdout.write('Fast discovery early auto-selection test passed.\n');
}

run().catch(error => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
