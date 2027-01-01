'use strict';

import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const base = String(process.env.YOZORA_WORKER_BASE || '').replace(/\/+$/, '');
const title = String(process.env.YOZORA_STAGING_TEST_TITLE || 'Code Geass: Akito the Exiled').trim();
const episode = String(process.env.YOZORA_STAGING_TEST_EPISODE || '1').trim();
const timeoutMs = 45000;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function get(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  assert(base, 'Set YOZORA_WORKER_BASE to the dedicated staging Worker URL.');
  assert(title, 'Set YOZORA_STAGING_TEST_TITLE to a title known to be available on MegaPlay.');
  assert(/^\d+$/.test(episode) && Number(episode) > 0, 'MegaPlay test episode must be a positive integer.');
  const parsed = new URL(base);
  assert(parsed.protocol === 'https:', 'The staging Worker URL must use HTTPS.');

  console.log('Yozora staging provider compatibility test');
  console.log('Worker:', base);

  const source = await readFile(new URL('../../../packages/yozora-playback/src/yozora-stream.js', import.meta.url), 'utf8');
  const context = {
    window: {},
    URLSearchParams,
    encodeURIComponent,
    fetch: (...args) => fetch(...args),
    AbortController,
    setTimeout,
    clearTimeout
  };
  runInNewContext(source, context);
  const Stream = context.window.YozoraStreamOrchestrator;
  assert(typeof Stream === 'function', 'Candidate Stream Orchestrator did not load.');

  const stream = new Stream({
    workerBase: base,
    fetch: (...args) => fetch(...args),
    restoreSession: false,
    storage: null,
    onLog: message => console.log('[search]', message)
  });
  const outcomes = [];
  let japaneseResults = [];

  try {
    const japanese = await stream.search('Attack on Titan');
    japaneseResults = japanese.results;
    assert(
      japanese.results.some(item => Number(item.id) === 16498 ||
        (Array.isArray(item.aliases) && item.aliases.includes('進撃の巨人'))),
      'Kitsu identity search did not return Attack on Titan / AniList 16498.'
    );
    console.log('PASS candidate SDK English title identity search');
    outcomes.push({ name: 'Japanese native-title search', passed: true });
  } catch (error) {
    console.error('FAIL Japanese native-title search:', error && error.message || error);
    outcomes.push({ name: 'Japanese native-title search', passed: false });
  }

  try {
    const candidate = japaneseResults.find(item => Number(item.id) === 16498);
    assert(candidate, 'Kitsu identity search did not produce an AniList ID for Attack on Titan.');
    const requests = [];
    const identityStream = new Stream({
      workerBase: base,
      fetch: async (...args) => {
        const parsed = new URL(args[0]);
        if (parsed.pathname === '/provider/megaplay') requests.push(parsed);
        return fetch(...args);
      },
      restoreSession: false,
      storage: null
    });
    identityStream.selected = { ...candidate, title: candidate.title || 'Attack on Titan' };
    try {
      await identityStream.resolveMegaPlay(identityStream.sequence);
    } catch (error) {
      console.log('MegaPlay source availability · ' + (error && error.message || error));
    }
    const megaRequest = requests.find(url => url.pathname === '/provider/megaplay');
    assert(megaRequest, 'MegaPlay resolver was not called after Kitsu identity discovery.');
    assert.strictEqual(megaRequest.searchParams.get('anilistId'), '16498',
      'MegaPlay must receive the resolved AniList ID, not only the title text.');
    if (candidate.malId) {
      assert.strictEqual(megaRequest.searchParams.get('malId'), String(candidate.malId),
        'MegaPlay should also receive the Kitsu-mapped MAL ID when available.');
    }
    console.log('PASS Kitsu identity handoff to MegaPlay · AniList 16498' +
      (candidate.malId ? ' · MAL ' + candidate.malId : ''));
    outcomes.push({ name: 'Kitsu identity handoff to MegaPlay', passed: true });
  } catch (error) {
    console.error('FAIL Kitsu identity handoff to MegaPlay:', error && error.message || error);
    outcomes.push({ name: 'Kitsu identity handoff to MegaPlay', passed: false });
  }

  console.log('\nStaging provider test summary:');
  for (const outcome of outcomes) {
    console.log((outcome.passed ? 'PASS ' : 'FAIL ') + outcome.name);
  }
  if (outcomes.every(outcome => outcome.passed)) {
    console.log('ALL STAGING PROVIDER CHECKS PASSED');
  } else {
    throw new Error(outcomes.filter(outcome => !outcome.passed).length +
      ' of ' + outcomes.length + ' staging provider checks failed.');
  }
}

main().catch(error => {
  console.error('STAGING PROVIDER TEST FAILED:', error && error.stack || error);
  process.exitCode = 1;
});
