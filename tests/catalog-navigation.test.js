import test from 'node:test';
import assert from 'node:assert/strict';
import { books, bookIds } from '../src/books.js?v=notebook11';
import { catalogGroups, editionCountry, loadCatalogCountry, saveCatalogCountry } from '../src/library-view.js?v=notebook11';

test('all editions appear once in chronological album families', () => {
  const groups = catalogGroups();
  assert.deepEqual(groups.map(group => group.family), ['original', 'time', 'fantastic', 'hollywood', 'wonder', 'paper']);
  assert.deepEqual(groups.flatMap(group => group.ids).sort(), [...bookIds].sort());
  assert.deepEqual(groups.map(group => group.ids.length), [4, 4, 4, 4, 3, 3]);
  for (const group of groups) assert.deepEqual(group.ids.map(id => books[id].year), group.ids.map(id => books[id].year).sort((a,b) => a-b));
});

test('country shortcuts filter physical editions and combine with search', () => {
  for (const [region, count] of [['FR',10], ['GB',6], ['US',6]]) {
    const ids = catalogGroups(region).flatMap(group => group.ids);
    assert.equal(ids.length, count);
    assert.ok(ids.every(id => editionCountry(books[id]) === region));
  }
  assert.deepEqual(catalogGroups('all', '9781536213065').flatMap(group => group.ids), ['us-hollywood-2020']);
  assert.deepEqual(catalogGroups('GB', '9781536213065'), []);
  assert.deepEqual(catalogGroups('FR', 'hollywood 1998').flatMap(group => group.ids), ['hollywood-1998']);
  assert.deepEqual(catalogGroups('US', 'waldo 2019').flatMap(group => group.ids).sort(), ['us-fantastic-2019','us-original-2019','us-time-2019']);
  assert.equal(catalogGroups('FR', 'voyage fantastique')[0].family, 'fantastic');
});

test('country preference persists independently and tolerates blocked storage', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key,value) => values.set(key,value) };
  assert.equal(loadCatalogCountry(storage), 'all');
  assert.equal(saveCatalogCountry('GB',storage), 'GB');
  assert.equal(loadCatalogCountry(storage), 'GB');
  assert.equal(saveCatalogCountry('invalid',storage), 'all');
  assert.equal(loadCatalogCountry(storage), 'all');
  const blocked = { getItem(){throw Error('blocked');}, setItem(){throw Error('blocked');} };
  assert.equal(saveCatalogCountry('FR',blocked), 'FR');
  assert.equal(loadCatalogCountry(blocked), 'all');
});
