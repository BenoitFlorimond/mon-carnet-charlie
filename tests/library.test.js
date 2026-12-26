import test from 'node:test';
import assert from 'node:assert/strict';
import { bookIds, books, legacyBookIds } from '../src/books.js';
import { createItem } from '../src/model.js';
import { loadCollection, saveCollection, ownedBookIds, chooseActiveBook } from '../src/storage.js';
import { emptyCollection, normalizeCollection, mergeCollections, mergeGuest, hasGuestProgress, clone, parseCollection, serializeCollection } from '../src/sync-model.js';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('eleven editions have unique ISBNs and new libraries start empty', () => {
  assert.equal(bookIds.length, 11);
  assert.equal(new Set(bookIds.map(id => books[id].isbn)).size, 11);
  const loaded = loadCollection(storage());
  assert.equal(loaded.activeBook, null);
  assert.deepEqual(ownedBookIds(loaded.collection), []);
  assert.equal(hasGuestProgress(loaded.collection), false);
});

test('removing a book hides it but preserves its progress and can be reversed', () => {
  const local = storage(), collection = emptyCollection();
  collection.magic.owned = true;
  collection.magic.pages[0].items[0].found = 1;
  saveCollection(local, 'magic', collection);
  let loaded = loadCollection(local);
  assert.deepEqual(ownedBookIds(loaded.collection), ['magic']);
  loaded.collection.magic.owned = false;
  saveCollection(local, null, loaded.collection);
  loaded = loadCollection(local);
  assert.equal(loaded.activeBook, null);
  assert.deepEqual(ownedBookIds(loaded.collection), []);
  loaded.collection.magic.owned = true;
  assert.equal(chooseActiveBook(loaded.collection, null), 'magic');
  assert.equal(loaded.collection.magic.pages[0].items[0].found, 1);
});

test('old three-book cloud records migrate without adding new catalog entries', () => {
  const old = Object.fromEntries(legacyBookIds.map(id => [id, emptyCollection()[id]]));
  for (const id of legacyBookIds) delete old[id].owned;
  old.hollywood.pages[0].items[0].found = 1;
  const migrated = parseCollection(JSON.stringify(old));
  assert.deepEqual(ownedBookIds(migrated), ['hollywood']);
  assert.equal(migrated.hollywood.pages[0].items[0].found, 1);
  assert.deepEqual(parseCollection(serializeCollection(migrated)), migrated);
});

test('independent catalog edits sync, and removal does not erase remote progress', () => {
  const base = emptyCollection();
  base.magic.owned = true;
  const a = clone(base), b = clone(base);
  a.magic.owned = false;
  a['time-1988'].owned = true;
  b['expo-2006'].owned = true;
  b.magic.pages[0].items[0].found = 1;
  const result = mergeCollections(base, a, b);
  assert.deepEqual(ownedBookIds(result), ['time-1988', 'expo-2006']);
  assert.equal(result.magic.pages[0].items[0].found, 1);
});

test('guest migration imports selected books even without scores and preserves manual page edits', () => {
  const guest = emptyCollection(), remote = emptyCollection();
  guest['time-1988'].owned = true;
  guest['time-1988'].pages[0].title = 'My custom page';
  guest['time-1988'].pages[0].items.push(createItem('My item'));
  guest['secret-2009'].owned = true;
  remote.magic.owned = true;
  const merged = mergeGuest(remote, guest);
  assert.deepEqual(ownedBookIds(merged), ['time-1988', 'magic', 'secret-2009']);
  assert.equal(merged['time-1988'].pages[0].title, 'My custom page');
  assert.equal(merged['time-1988'].pages[0].items.filter(item => item.name === 'My item').length, 1);
  assert.equal(hasGuestProgress(guest), true);
});

test('catalog upgrades preserve unknown future book records', () => {
  const collection = emptyCollection();
  collection.future = { owned:true, pages:[] };
  assert.deepEqual(normalizeCollection(collection).future, collection.future);
});
