import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getLanguage, loadLanguage, setLanguage, t, templateLabel } from '../src/i18n.js?v=notebook11';
import { books, bookIds } from '../src/books.js?v=notebook11';
import { pageLabel, itemLabel, bookTitle } from '../src/catalog-labels.js?v=notebook11';
import { createBook, parseBackup } from '../src/model.js?v=notebook11';
import { emptyCollection, normalizeCollection, mergeCollections, serializeCollection, parseCollection } from '../src/sync-model.js?v=notebook11';

test('interface locale is a separate local preference; old, missing and inaccessible storage defaults to French', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  assert.equal(loadLanguage(storage), 'fr');
  setLanguage('en', storage);
  assert.equal(t('✓ Synchronisé'), '✓ Synced');
  assert.equal(loadLanguage(storage), 'en');
  assert.equal(loadLanguage({getItem(){throw Error('offline storage blocked');}}), 'fr');
  assert.equal(setLanguage('invalid', storage), 'fr');
  assert.equal(getLanguage(), 'fr');
});

test('each active catalog template has English labels without changing physical title, IDs or saved data', () => {
  setLanguage('en');
  for (const id of bookIds) {
    const state = createBook(id);
    const before = JSON.stringify(state);
    assert.equal(bookTitle(id), books[id].album + ' — Edition ' + books[id].year);
    assert.ok(['fr','en'].includes(books[id].language));
    for (const page of state.pages) {
      assert.notEqual(pageLabel(id,page), page.title, page.title);
      for (const item of page.items) {
        if (books[id].language === 'en') assert.equal(itemLabel(id,page,item), item.name);
        else assert.notEqual(itemLabel(id,page,item), item.name, item.name);
      }
    }
    assert.equal(JSON.stringify(state), before);
  }
  setLanguage('fr');
});

test('custom labels and legacy backups are not overwritten; cloud edits from mixed UI locales merge by unchanged IDs', () => {
  const base = emptyCollection();
  base.magic.owned = true;
  const local = structuredClone(base), remote = structuredClone(base);
  const page = local.magic.pages[0];
  page.items[0].found = 1;
  page.items.push({id:'custom',name:'Charlie',goal:1,found:0,group:'Personnages'});
  const custom = page.items.at(-1);
  // A custom name can match a canonical word without being a built-in target.
  setLanguage('en');
  assert.equal(itemLabel('magic',page,custom),'Charlie');
  assert.equal(itemLabel('magic',page,page.items[0]),'Wally');
  page.title = 'Titre personnel';
  assert.equal(pageLabel('magic',page),'Titre personnel');
  const backup = parseBackup(JSON.stringify({...local.magic,bookId:'magic'})).state;
  assert.equal(backup.pages[0].items[0].name,'Charlie');
  assert.equal(backup.pages[0].items[0].found,1);
  const canonical = serializeCollection(local);
  setLanguage('fr');
  assert.equal(serializeCollection(local),canonical);
  assert.equal(serializeCollection(parseCollection(canonical)),canonical);
  remote.magic.pages[0].items[1].found = 1;
  const merged = mergeCollections(base,local,remote);
  assert.equal(merged.magic.pages[0].items[0].found,1);
  assert.equal(merged.magic.pages[0].items[1].found,1);
  assert.equal(merged.magic.pages[0].items.at(-1).name,'Charlie');
  assert.deepEqual(normalizeCollection(local),local);
});

test('English manifest keeps identical app identity, icons and scope; both locales work from the offline shell', () => {
  const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const fr = JSON.parse(read('manifest.webmanifest'));
  const en = JSON.parse(read('manifest-en.webmanifest'));
  assert.equal(en.lang,'en');
  assert.notEqual(en.name,fr.name);
  for(const k of ['id','start_url','scope','icons','display']) assert.deepEqual(en[k],fr[k]);
  const sw = read('sw.js');
  for (const asset of ['./manifest.webmanifest?v=4','./manifest-en.webmanifest?v=4','./src/i18n.js?v=notebook11','./src/catalog-labels.js?v=notebook11']) assert.ok(sw.includes(asset),asset);
  assert.ok(read('index.html').includes('id="languageSelect"'));
  for (const [,label] of read('index.html').matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) {
    setLanguage('en'); assert.notEqual(t(label),label,label);
  }
  setLanguage('fr');
});
