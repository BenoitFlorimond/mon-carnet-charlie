import test from 'node:test';
import assert from 'node:assert/strict';
import { books, bookIds } from '../src/books.js?v=catalog9';
import { createBook, migrateBook, parseBackup, GROUPS, isValidBook } from '../src/model.js?v=catalog9';
import { itemLabel } from '../src/catalog-labels.js?v=catalog9';
import { setLanguage } from '../src/i18n.js?v=catalog9';
import { emptyCollection, normalizeCollection, mergeCollections, mergeGuest, serializeCollection, parseCollection } from '../src/sync-model.js?v=catalog9';
import { keyFor, loadCollection, saveCollection } from '../src/storage.js?v=catalog9';

const ids = bookIds.filter(id=>books[id].language==='en');
const oldStarter = id => {
  const b=createBook(id);
  delete b.englishTargetsVersion;
  for (const p of b.pages) {
    p.items=p.items.filter(i=>/-item-[12]$/.test(i.id));
    if(p.items[1]) p.items[1].name=books[id].template==='fantastic'?'Parchemin de Blanchebarbe':'Feuille du carnet secret';
  }
  b.selected=b.pages[0].id;
  return b;
};

test('all twelve ISBNs have five recurring characters and confirmed objects; special targets do not duplicate',()=>{
  for (const id of ids) {
    const b=createBook(id), hero=books[id].protagonist;
    for(const p of b.pages){
      const names=p.items.map(i=>i.name);
      const expected=[hero,'Wenda','Odlaw','Wizard Whitebeard','Woof',hero+"'s key","Wenda's camera","Odlaw's binoculars","Wizard Whitebeard's scroll","Woof's bone"];
      if(books[id].template==='original')expected.push(hero+"'s lost travel item");
      if(books[id].template==='paper')expected.push('Lost piece of paper');
      assert.deepEqual(new Set(names),new Set(expected),id);
      assert.equal(names.length,expected.length);
      assert.ok(p.items.every(i=>i.goal===1 && i.found===0));
      for(const locale of ['en','fr']){
        setLanguage(locale);
        for(const i of p.items)assert.equal(itemLabel(id,p,i),i.name);
      }
    }
    assert.ok(isValidBook(b));
    assert.deepEqual(createBook(id),b);
  }
  setLanguage('fr');
});

test('legacy discoveries and IDs survive migration; manually entered equivalents are not duplicated',()=>{
  for (const id of ids) {
    const old=oldStarter(id), first=old.pages[0], second=old.pages[1];
    old.owned=true; old.hide=true; old.selected=second.id;
    first.items[0].found=1;
    const stable=structuredClone(first.items[0]);
    if(first.items[1]) first.items[1].found=1;
    first.items.push({id:'custom-camera',name:'Appareil photo de Félicie',group:GROUPS.objects,goal:2,found:1});
    first.items.push({id:'custom-wenda',name:'Wenda',group:GROUPS.characters,goal:2,found:1});
    const oldIds=first.items.map(i=>i.id);
    // User deliberately removed a seed and an entire page.
    second.items.splice(0,1);
    old.pages.splice(2,1);
    const removed=structuredClone(second);
    // A renamed page is not assumed to be a canonical scene.
    old.pages[2].title='My custom page';
    const customPage=structuredClone(old.pages[2]);
    const next=migrateBook(old,id);
    assert.deepEqual(next.pages[0].items[0],stable);
    assert.equal(next.pages[0].items.filter(i=>i.name==='Wenda').length,1);
    assert.equal(next.pages[0].items.filter(i=>i.id==='custom-camera').length,1);
    assert.ok(!next.pages[0].items.some(i=>i.name==="Wenda's camera"));
    assert.deepEqual(next.pages[0].items.filter(i=>oldIds.includes(i.id)).map(i=>i.id),oldIds);
    assert.equal(next.pages[0].items.find(i=>i.id==='custom-wenda').found,1);
    if(books[id].template==='fantastic'||books[id].template==='paper'){
      assert.equal(next.pages[0].items[1].found,1);
      assert.equal(next.pages[0].items[1].name,books[id].template==='fantastic'?"Wizard Whitebeard's scroll":'Lost piece of paper');
    }
    assert.deepEqual(next.pages[1],removed);
    assert.deepEqual(next.pages[2],customPage);
    assert.equal(next.pages.length,books[id].scenes.length-1);
    assert.ok(next.owned&&next.hide);
    assert.equal(next.selected,second.id);
    const before=structuredClone(next);
    assert.deepEqual(migrateBook(next,id),before);
    // Deletion after upgrade survives reload.
    next.pages[0].items=next.pages[0].items.filter(i=>i.name!=='Odlaw');
    assert.ok(!migrateBook(next,id).pages[0].items.some(i=>i.name==='Odlaw'));
  }
});

test('legacy offline saves and backups expand safely; mixed-version cloud merge preserves finds and deletions',()=>{
  const id='us-fantastic-2019', base=emptyCollection();
  base[id]=oldStarter(id);
  base[id].owned=true;
  base[id].pages[0].items[0].found=1;
  const before=structuredClone(base.magic);
  const local=normalizeCollection(base), remote=structuredClone(base);
  local[id].pages[0].items=local[id].pages[0].items.filter(i=>i.name!=='Odlaw');
  local[id].pages[0].items.find(i=>i.name==='Wenda').found=1;
  remote[id].pages[1].items[1].found=1;
  const merged=mergeCollections(base,local,remote);
  assert.equal(merged[id].pages[0].items[0].found,1);
  assert.equal(merged[id].pages[0].items.find(i=>i.name==='Wenda').found,1);
  assert.ok(!merged[id].pages[0].items.some(i=>i.name==='Odlaw'));
  assert.equal(merged[id].pages[1].items[1].found,1);
  assert.equal(merged[id].pages[1].items[1].name,"Wizard Whitebeard's scroll");
  assert.deepEqual(merged.magic,before);
  assert.deepEqual(parseCollection(serializeCollection(merged)),merged);
  // Importing guest progress does not resurrect account-deleted starter targets.
  const guest=normalizeCollection(base);
  const imported=mergeGuest(merged,guest);
  assert.ok(!imported[id].pages[0].items.some(i=>i.name==='Odlaw'));
  const storage=new Map([[keyFor(id),JSON.stringify(base[id])]]);
  const api={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  const offline=loadCollection(api);
  assert.equal(offline.collection[id].pages[0].items[0].found,1);
  const oldBackup=parseBackup(JSON.stringify({...base[id],bookId:id}));
  assert.equal(oldBackup.state.pages[0].items[0].found,1);
  assert.equal(oldBackup.state.englishTargetsVersion,1);
  saveCollection(api,id,offline.collection);
  assert.deepEqual(loadCollection(api).collection,offline.collection);
});

test('legacy manually added character in the objects group retains its ID and remote discoveries',()=>{
  const id='uk-time-2007', base=emptyCollection();
  base[id]=oldStarter(id);
  const local=structuredClone(base), remote=normalizeCollection(base);
  local[id].pages[0].items.push({id:'manual',name:'Wenda',group:GROUPS.objects,goal:1,found:0});
  remote[id].pages[0].items.find(i=>i.name==='Wenda').found=1;
  const result=mergeCollections(base,local,remote);
  const matches=result[id].pages[0].items.filter(i=>i.name==='Wenda');
  assert.equal(matches.length,1);
  assert.equal(matches[0].id,'manual');
  assert.equal(matches[0].found,1);
  assert.equal(matches[0].group,GROUPS.objects);
});
