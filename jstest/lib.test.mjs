import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };
const { fuzzy, rank } = await import('../js/fuzzy.js');
const { kbd, specOf } = await import('../js/keys.js');
const { barHints } = await import('../js/keybar.js');
const { T, configure } = await import('../js/host.js');

test('fuzzy finds letters in order and likes the start of words', () => {
  assert.equal(fuzzy('xz', 'zx'), null);
  assert.deepEqual(fuzzy('fb', 'foo bar').idx, [0, 4]);
  assert.deepEqual(rank(['the bar', 'bar', 'crab a'], 'bar'), ['bar', 'the bar']);
});
test('shortcuts', () => {
  assert.equal(kbd('ctrl+Enter'), '⌃⏎');
  assert.equal(kbd('ctrl++'), '⌃+');
  assert.equal(specOf({ key: '?', shiftKey: true }), '?');
  assert.equal(specOf({ key: 'Tab', shiftKey: true }), 'shift+Tab');
  assert.equal(specOf({ key: ' ', ctrlKey: true }), 'ctrl+Space');
});
test('key bar hints share a label, wait for no panel, global last', () => {
  const run = () => {}, row = (spec, bar, rank) => ({ spec, bar, run, rank });
  assert.deepEqual(barHints([row('g', 'go', 2), row('[', 'view', 0), row(']', 'view', 0), row('x', 'waits', 1), row('q', '', 0)]).map(x => [x.label, x.keys.map(k => k.spec), x.global]), [['view', ['[', ']'], false], ['go', ['g'], true]]);
});
test('texts', () => {
  assert.equal(T('%d of %s, 100%%', 2, 'x'), '2 of x, 100%');
  configure({ T: m => m.toUpperCase(), storage: null });
  assert.equal(T('ok'), 'OK');
});
