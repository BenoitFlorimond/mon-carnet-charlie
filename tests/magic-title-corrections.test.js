import test from 'node:test';
import assert from 'node:assert/strict';
import { books } from '../src/books.js?v=notebook28';
import { createBook, migrateBook, parseBackup } from '../src/model.js?v=notebook28';
import { loadBook, keyFor } from '../src/storage.js?v=notebook28';
import { emptyCollection, normalizeCollection, mergeCollections, mergeGuest } from '../src/sync-model.js?v=notebook28';
import { pageLabel } from '../src/catalog-labels.js?v=notebook28';
import { setLanguage } from '../src/i18n.js?v=notebook25';

function legacyMagic() {
  const state = createBook('magic');
  state.pages[2].title = 'Le monde des jeux';
  state.pages[10].title = 'Les couloirs du temps';
  state.pages[2].items[0].found = 1;
  state.pages[10].items[1].found = 1;
  state.owned = true;
  state.selected = state.pages[10].id;
  state.hide = true;
  return state;
}

test('issues #42, #45 and #56 correct only the requested French edition', () => {
  assert.equal(books.magic.isbn, '9782700041170');
  const pages = createBook('magic').pages;
  assert.equal(pages[2].title, 'Échecs et maths');
  assert.equal(pages[10].title, 'Les couloirs du temps');
  assert.equal(pages[2].id, 'magic-page-3');
  assert.equal(pages[10].id, 'magic-page-11');
  for (const id of ['uk-wonder-2007','us-wonder-2020']) {
    const other = createBook(id);
    assert.equal(other.pages[2].title, 'Le monde des jeux');
    assert.equal(other.pages[10].title, 'Les couloirs du temps');
    assert.deepEqual(migrateBook(structuredClone(other), id).pages, other.pages);
  }
  setLanguage('en');
  assert.equal(pageLabel('magic',pages[2]), 'Chess and maths');
  assert.equal(pageLabel('magic',pages[10]), 'Corridors of time');
  setLanguage('fr');
});

test('local storage and backups migrate just the old labels, keeping findings and selection', () => {
  const old = legacyMagic();
  const expected = structuredClone(old);
  expected.pages[2].title = 'Échecs et maths';
  expected.pages[10].title = 'Les couloirs du temps';
  const storage = { getItem: key => key === keyFor('magic') ? JSON.stringify(old) : null };
  assert.deepEqual(loadBook('magic',storage), expected);
  assert.deepEqual(parseBackup(JSON.stringify(old)).state, expected);
  assert.deepEqual(migrateBook(structuredClone(expected),'magic'), expected);
});

test('cloud and guest merges keep discoveries and do not resurrect deleted or override custom pages', () => {
  const base = emptyCollection();
  base.magic = legacyMagic();
  const local = structuredClone(base), remote = structuredClone(base);
  local.magic.pages[2].title = 'Personal title';
  remote.magic.pages[2].items[1].found = 1;
  remote.magic.pages[10].items[2].found = 1;
  const result = mergeCollections(base,local,remote);
  assert.equal(result.magic.pages[2].title, 'Personal title');
  assert.equal(result.magic.pages[2].items[0].found, 1);
  assert.equal(result.magic.pages[2].items[1].found, 1);
  assert.equal(result.magic.pages[10].title, 'Les couloirs du temps');
  assert.equal(result.magic.pages[10].items[2].found, 1);
  assert.deepEqual(normalizeCollection(result),result);
  const account = emptyCollection();
  const guest = mergeGuest(account,base);
  assert.equal(guest.magic.pages[2].title,'Échecs et maths');
  assert.equal(guest.magic.pages[2].items[0].found,1);
  assert.equal(guest.magic.pages[10].items[1].found,1);
  const old = legacyMagic();
  const custom = { ...structuredClone(old.pages[2]), id:'custom-page', title:'Le monde des jeux' };
  old.pages.push(custom);
  old.pages.splice(10,1);
  const updated = migrateBook(old,'magic');
  assert.equal(updated.pages.find(page=>page.id==='custom-page').title,'Le monde des jeux');
  assert.ok(!updated.pages.some(page=>page.id==='magic-page-11'));
});

test('earliest generated-ID backups receive unambiguous corrections in place', () => {
  const state = legacyMagic();
  state.pages.forEach((page,index) => { page.id = 'legacy-' + index; });
  state.selected = state.pages[10].id;
  const expected = structuredClone(state);
  expected.pages[2].title = 'Échecs et maths';
  expected.pages[10].title = 'Les couloirs du temps';
  assert.deepEqual(migrateBook(state,'magic'),expected);
});

test('issue #56 migrates the previously published page-11 title, not a custom title', () => {
  const prior = createBook('magic');
  prior.pages[10].title = 'Les corridors du temps';
  prior.pages[10].items[0].found = 1;
  prior.selected = prior.pages[10].id;
  prior.owned = true;
  const expected = structuredClone(prior);
  expected.pages[10].title = 'Les couloirs du temps';
  assert.deepEqual(migrateBook(structuredClone(prior), 'magic'), expected);
  assert.deepEqual(parseBackup(JSON.stringify(prior)).state, expected);
  const old = emptyCollection();
  old.magic = prior;
  assert.deepEqual(normalizeCollection(old).magic, expected);
  const custom = structuredClone(prior);
  custom.pages[10].title = 'My own title';
  assert.deepEqual(migrateBook(structuredClone(custom), 'magic'), custom);
  const legacy = structuredClone(prior);
  legacy.pages.forEach((page,index) => { page.id = 'legacy-' + index; });
  legacy.selected = legacy.pages[10].id;
  assert.equal(migrateBook(legacy,'magic').pages[10].title, 'Les couloirs du temps');
});
