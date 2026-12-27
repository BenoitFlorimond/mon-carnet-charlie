import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { books, bookIds } from '../src/books.js';
import { GROUPS, createBook, createPage, migrateBook, createItem } from '../src/model.js';
import { emptyCollection, normalizeCollection, mergeCollections, clone } from '../src/sync-model.js';

test('all catalog ISBNs are valid ISBN-13s and the edition year is visible', () => {
  for (const id of bookIds) {
    const { isbn, year, title } = books[id];
    assert.match(isbn, /^\d{13}$/);
    assert.equal([...isbn].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0) % 10, 0);
    assert.ok(title.includes(String(year)));
  }
});

test('early editions do not inherit later characters or unrelated object checklists', () => {
  const names = id => createBook(id).pages[0].items.map(item => item.name);
  assert.deepEqual(names('time-1988'), ['Charlie']);
  assert.deepEqual(names('fantastic-1989'), ['Charlie', 'Parchemin de Blanchebarbe']);
  assert.ok(names('time-1998').includes('Pouah'));
  assert.ok(names('fantastic-1998').includes('Félicie'));
  assert.ok(names('hollywood-1998').includes('Bobine de film'));
  assert.ok(!names('time-1998').includes('Bobine de film'));
  assert.ok(names('original-1998').includes('Tasse de Charlie'));
  assert.equal(createBook('original').pages[4].items[1].name, 'Équipement perdu de Charlie (à préciser)');
  assert.equal(createBook('original').pages[5].items[1].name, 'Équipement perdu de Charlie (à préciser)');
  assert.equal(createBook('secret-2009').pages.length, 7);
  assert.ok(names('secret-2009').includes('Feuille du carnet secret'));
  assert.deepEqual(names('expo-2006'), []);
  assert.deepEqual(createPage(13, 'magic').items, []);
});

test('catalog migration updates only untouched starter sheets and preserves custom content and ownership', () => {
  const blank = id => ({
    pages: [{ id: id + '-page-1', title: 'Double page 1', items: [] }],
    owned: true, selected: id + '-page-1', hide: true, editionVersion: 2,
  });
  const clean = blank('time-1988');
  const upgraded = migrateBook(clean, 'time-1988');
  assert.equal(upgraded.pages.length, 12);
  assert.equal(upgraded.selected, 'time-1988-page-1');
  assert.equal(upgraded.owned, true);
  assert.equal(upgraded.hide, true);
  assert.deepEqual(migrateBook(clone(upgraded), 'time-1988'), upgraded);
  const custom = blank('time-1998');
  custom.pages[0].title = 'My page';
  custom.pages[0].items.push({ ...createItem('My item'), found: 1 });
  const originalPages = clone(custom.pages);
  assert.deepEqual(migrateBook(custom, 'time-1998').pages, originalPages);
});

test('legacy original template corrects unmarked guesses without relabeling collected items', () => {
  const old = createBook('original');
  delete old.catalogVersion;
  old.owned = true;
  old.pages[4].items[1].name = 'Sac de couchage de Charlie';
  old.pages[5].items[1].name = 'Pelle de Charlie';
  old.pages[5].items[1].found = 1;
  const preserved = clone(old.pages[5].items[1]);
  const upgraded = migrateBook(old, 'original');
  assert.equal(upgraded.pages[4].items[1].name, 'Équipement perdu de Charlie (à préciser)');
  assert.deepEqual(upgraded.pages[5].items[1], preserved);
  assert.equal(upgraded.owned, true);
});

test('new templates use consistent identifiers and preserve independent sync edits', () => {
  const base = emptyCollection();
  const a = clone(base), b = clone(base);
  a['time-1988'].owned = true;
  a['time-1988'].pages[1].items[0].found = 1;
  b['time-1988'].pages[2].items[0].found = 1;
  const result = mergeCollections(base, a, b);
  assert.equal(result['time-1988'].owned, true);
  assert.equal(result['time-1988'].pages[1].items[0].found, 1);
  assert.equal(result['time-1988'].pages[2].items[0].found, 1);
  assert.deepEqual(normalizeCollection(result), result);
});

test('each active edition has a distinct local icon that is precached for offline use', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const assets = bookIds.map(id => {
    const { icon, year } = books[id];
    assert.match(icon, /^\.\/assets\/book-icons\/[a-z0-9-]+\.svg$/);
    const svg = readFileSync(new URL('../' + icon, import.meta.url), 'utf8');
    assert.match(svg, /<svg[ >]/);
    assert.ok(svg.includes('>' + year + '</text>'));
    assert.ok(sw.includes("'" + icon + "'"), icon);
    return svg;
  });
  assert.equal(new Set(assets).size, bookIds.length);
});
