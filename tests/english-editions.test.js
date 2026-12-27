import test from 'node:test';
import assert from 'node:assert/strict';
import { books, bookIds } from '../src/books.js?v=catalog8';
import { createBook, parseBackup } from '../src/model.js?v=catalog8';
import { catalogMatches, editionLanguage } from '../src/library-view.js?v=catalog8';
import { pageLabel, itemLabel } from '../src/catalog-labels.js?v=catalog8';
import { setLanguage } from '../src/i18n.js?v=catalog8';
import { emptyCollection, normalizeCollection, mergeCollections, mergeGuest, serializeCollection, parseCollection } from '../src/sync-model.js?v=catalog8';
import { loadCollection, saveCollection, ownedBookIds } from '../src/storage.js?v=catalog8';

const en = bookIds.filter(id=>books[id].language==='en');
const fr = bookIds.filter(id=>books[id].language==='fr');
const find = query => bookIds.filter(id=>catalogMatches(books[id],query));

test('English physical language, region, ISBN, title and year are searchable in either interface locale', () => {
  assert.equal(en.length,12);
  assert.equal(fr.length,10);
  assert.equal(en.filter(id=>books[id].region==='GB').length,6);
  assert.equal(en.filter(id=>books[id].region==='US').length,6);
  for (const locale of ['fr','en']) {
    setLanguage(locale);
    assert.deepEqual(find('anglais'),en);
    assert.deepEqual(find('English'),en);
    assert.deepEqual(find('French'),fr);
    assert.deepEqual(find('Wally 2007'),en.filter(id=>books[id].region==='GB'&&books[id].year===2007));
    assert.deepEqual(find('Waldo 2020'),en.filter(id=>books[id].region==='US'&&books[id].year===2020));
    assert.deepEqual(find("Where’s Waldo? 9781536210651"),['us-original-2019']);
    assert.equal(editionLanguage(books['uk-time-2007']),locale==='fr'?'Anglais (Royaume-Uni)':'English (UK)');
  }
  setLanguage('fr');
});

test('common scene definitions are reused, but edition-specific targets and progress remain isolated', () => {
  assert.equal(books['uk-original-2007'].scenes,books['us-original-2019'].scenes);
  assert.equal(books['uk-time-2007'].scenes,books['time-1998'].scenes);
  const a=createBook('uk-original-2007'), b=createBook('us-original-2019');
  assert.notEqual(a.pages[0].id,b.pages[0].id);
  assert.notEqual(a.pages[0].items[0].id,b.pages[0].items[0].id);
  assert.equal(a.pages[0].items[0].name,'Wally');
  assert.equal(b.pages[0].items[0].name,'Waldo');
  assert.deepEqual(createBook('us-fantastic-2019').pages[0].items.map(i=>i.name),['Waldo','Parchemin de Blanchebarbe']);
  assert.equal(createBook('uk-paper-2010').pages.length,7);
  assert.deepEqual(createBook('uk-paper-2010').pages[0].items.map(i=>i.name),['Wally','Feuille du carnet secret']);
  assert.equal(createBook('us-hollywood-2020').pages[0].items.length,1);
  for (const locale of ['en','fr']) {
    setLanguage(locale);
    assert.equal(itemLabel('us-original-2019',b.pages[0],b.pages[0].items[0]),'Waldo');
    assert.equal(pageLabel('us-original-2019', b.pages[0]),locale==='en'?'In town':'En ville');
  }
  setLanguage('fr');
});

test('existing French collections migrate without ownership changes; English scores persist offline and merge independently', () => {
  const full=emptyCollection(), previous=Object.fromEntries(fr.map(id=>[id,full[id]]));
  previous.magic.owned=true;
  previous.magic.pages[0].items[0].found=1;
  previous.magic.pages[0].title='My custom page';
  const base=normalizeCollection(previous);
  assert.deepEqual(ownedBookIds(base),['magic']);
  assert.deepEqual(base.magic,previous.magic);
  const local=structuredClone(base), remote=structuredClone(base);
  local['uk-original-2007'].owned=true;
  local['uk-original-2007'].pages[0].items[0].found=1;
  remote['us-original-2019'].owned=true;
  remote['us-original-2019'].pages[1].items[0].found=1;
  const merged=mergeCollections(base,local,remote);
  const guest=mergeGuest(remote,local);
  for (const data of [merged,guest]) {
    assert.equal(data['uk-original-2007'].pages[0].items[0].found,1);
    assert.equal(data['us-original-2019'].pages[0].items[0].found,0);
    assert.equal(data['us-original-2019'].pages[1].items[0].found,1);
    assert.deepEqual(data.magic,previous.magic);
  }
  assert.deepEqual(parseCollection(serializeCollection(merged)),merged);
  const values=new Map();
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  saveCollection(storage,'us-original-2019',merged);
  assert.deepEqual(loadCollection(storage),{activeBook:'us-original-2019',collection:merged});
  const backup=parseBackup(JSON.stringify({...merged['us-original-2019'],bookId:'us-original-2019'}));
  assert.equal(backup.bookId,'us-original-2019');
  assert.equal(backup.state.pages[1].items[0].found,1);
});
