import test from 'node:test';
import assert from 'node:assert/strict';
import { bookIds, books, legacyBookIds } from '../src/books.js';
import { createItem, createBook } from '../src/model.js';
import { loadCollection, saveCollection, ownedBookIds, chooseActiveBook, keyFor } from '../src/storage.js';
import { emptyCollection, normalizeCollection, mergeCollections, mergeGuest, hasGuestProgress, clone, parseCollection, serializeCollection } from '../src/sync-model.js';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('catalog editions have unique ISBNs and new libraries start empty', () => {
  assert.equal(bookIds.length, 22);
  assert.equal(new Set(bookIds.map(id => books[id].isbn)).size, 22);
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
  b['secret-2009'].owned = true;
  b.magic.pages[0].items[0].found = 1;
  const result = mergeCollections(base, a, b);
  assert.deepEqual(ownedBookIds(result), ['time-1988', 'secret-2009']);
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

test('withdrawn Grande Expo is hidden while local and synced progress survives', () => {
  const id = 'expo-2006';
  assert.ok(!bookIds.includes(id));
  const local = storage();
  const old = createBook(id);
  old.owned = true;
  old.pages[0].items.push({ ...createItem('My find'), found: 1 });
  local.setItem(keyFor(id), JSON.stringify(old));
  local.setItem('carnet-charlie-active-book', id);
  const loaded = loadCollection(local);
  assert.equal(loaded.activeBook, null);
  assert.deepEqual(ownedBookIds(loaded.collection), []);
  assert.deepEqual(loaded.collection[id], old);
  assert.equal(hasGuestProgress(loaded.collection), true);
  loaded.collection.magic.owned = true;
  saveCollection(local, 'magic', loaded.collection);
  assert.deepEqual(loadCollection(local).collection[id], old);
  const base = emptyCollection();
  assert.ok(!Object.hasOwn(base, id));
  const imported = mergeGuest(base, loaded.collection);
  assert.deepEqual(imported[id], old);
  assert.deepEqual(ownedBookIds(imported), ['magic']);
  assert.deepEqual(parseCollection(serializeCollection(imported))[id], old);
  const a = clone(imported), b = clone(imported);
  a.magic.pages[0].items[0].found = 1;
  b[id].pages[0].items.push(createItem('Remote find'));
  const synced = mergeCollections(imported, a, b);
  assert.deepEqual(synced[id], b[id]);
  assert.equal(synced.magic.pages[0].items[0].found, 1);
});
