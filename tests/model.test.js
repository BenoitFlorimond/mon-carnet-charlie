import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook, createPage, migrateBook, parseBackup, tally, percentage, GROUPS } from '../src/model.js';
import { keyFor, loadCollection, saveBook } from '../src/storage.js';

const makeStorage = () => {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};

test('all editions retain their current page and item totals', () => {
  for (const [id, total] of Object.entries({ original: 24, hollywood: 108, magic: 120 })) {
    const state = createBook(id);
    assert.equal(state.pages.length, 12);
    assert.deepEqual(tally(state.pages.flatMap((page) => page.items)), { found: 0, total });
  }
});

test('scores, selected page and per-book storage remain compatible', () => {
  const storage = makeStorage();
  const original = createBook('original');
  original.pages[0].items[0].found = 1;
  original.selected = original.pages[3].id;
  delete original.owned; // Simulate the format saved before personal libraries.
  saveBook(storage, 'original', original);
  const loaded = loadCollection(storage);
  assert.equal(loaded.activeBook, 'original');
  assert.equal(loaded.collection.original.pages[0].items[0].found, 1);
  assert.equal(loaded.collection.original.selected, original.selected);
  assert.equal(tally(loaded.collection.magic.pages.flatMap((page) => page.items)).found, 0);
  assert.equal(keyFor('magic'), 'carnet-charlie-v1');
  assert.equal(percentage({ found: 1, total: 4 }), 25);
});

test('legacy backup lacking bookId is imported as the magic book', () => {
  const state = createBook('magic');
  state.pages[0].items[0].found = 1;
  const result = parseBackup(JSON.stringify(state));
  assert.equal(result.bookId, 'magic');
  assert.equal(result.state.pages[0].items[0].found, 1);
});

test('1993 migration archives obsolete accessories without losing scores', () => {
  const page = createPage(1, 'magic');
  const removed = page.items.find((item) => item.name === 'Jumelles de Pouah');
  removed.found = 1;
  const migrated = migrateBook({ pages: [page] }, 'hollywood');
  assert.equal(migrated.hollywoodEdition, 1993);
  assert.equal(page.archivedEditionItems.find((item) => item.id === removed.id).found, 1);
  assert.equal(page.items.some((item) => item.id === removed.id), false);
});

test('reject malformed backups and invalid counts', () => {
  assert.throws(() => parseBackup('{"pages":[]}'));
  const state = createBook('magic');
  state.pages[0].items[0].found = 2;
  assert.throws(() => parseBackup(JSON.stringify(state)));
  state.pages[0].items[0].found = 1;
  assert.throws(() => parseBackup(JSON.stringify({ ...state, bookId: 'unknown' })));
});

test('user-supplied names are preserved as plain data', () => {
  const state = createBook('magic');
  const name = '<img src=x onerror=alert(1)>';
  state.pages[0].items[0].name = name;
  assert.equal(parseBackup(JSON.stringify(state)).state.pages[0].items[0].name, name);
  assert.equal(GROUPS.characters, 'Personnages');
});
