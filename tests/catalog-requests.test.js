import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalog, normalizeRequest, normalizeISBN, cleanName, fingerprintInput } from '../src/request-model.js';
import { issueFor, processBatch } from '../scripts/catalog-request-relay.mjs';
const book='magic',page=catalog[book].pages[0],spread=page.id,target=page.items[0].id;
const forms=[
  {type:'book-title',book,name:'Un nouveau titre'},
  {type:'spread-title',book,spread,name:'La première recherche'},
  {type:'target-name',book,spread,target,name:'Un personnage'},
  {type:'target-add',book,spread,category:'object',name:'Une lanterne',quantity:2},
  {type:'target-remove',book,spread,target},
  {type:'target-count',book,spread,target,quantity:2},
  {type:'spread-add',book,position:2,name:'Une autre recherche'},
  {type:'spread-remove',book,spread},
  {type:'edition-add',isbn:'0-306-40615-2',name:'Nouveau livre',region:'FR',year:1999},
];
test('all guided requests use canonical IDs, exact fields and meaningful changes',()=>{
  for(const form of forms)assert.ok(normalizeRequest(form).type===form.type);
  for(const bad of [
    {...forms[0],freeText:'anything'},
    {...forms[1],spread:'custom-page'},
    {...forms[2],target:'custom-object'},
    {...forms[3],quantity:0},{...forms[3],quantity:101},{...forms[3],category:'anything'},
    {...forms[4],book:'expo-2006'},{...forms[5],quantity:page.items[0].goal},
    {...forms[6],position:99},{...forms[7],spread:catalog.original.pages[0].id},
    {...forms[8],region:'unknown'},{...forms[8],year:42},
    {...forms[1],name:page.title},
  ])assert.throws(()=>normalizeRequest(bad));
});
test('ISBN-10 and ISBN-13 normalize and validate, and existing editions are rejected',()=>{
  assert.equal(normalizeISBN('0-306-40615-2'),'9780306406157');
  assert.equal(normalizeISBN('978-0-306-40615-7'),'9780306406157');
  for(const isbn of ['9780306406158','030640615X','123','9782700041171'])assert.throws(()=>normalizeISBN(isbn));
  assert.throws(()=>normalizeRequest({...forms[8],isbn:'9782700041170'}),/existing-isbn/);
  assert.equal(fingerprintInput(forms[8]),fingerprintInput({...forms[8],isbn:'9780306406157',name:'Another title'}));
});
test('short names reject markup, mentions, links, controls, and excessive text',()=>{
  assert.equal(cleanName("  L’épée  du roi "),"L’épée du roi");
  for(const raw of ['<script>','@owner','https://example.com','example.fr','a\nb','x'.repeat(81),'','A😀','a#9','[link]','a\u0000'])assert.throws(()=>cleanName(raw));
  assert.equal(fingerprintInput(forms[0]),fingerprintInput({...forms[0],name:' UN NOUVEAU TITRE '}));
});
test('issue formatting uses only catalog content and a stable public fingerprint',()=>{
  const issue=issueFor(forms[2]);
  assert.match(issue.body,/Existing target/);
  assert.match(issue.body,/Proposed name\/title/);
  assert.match(issue.body,/<!-- catalog-request:[a-f0-9]{64} -->/);
  assert.doesNotMatch(issue.body,/ownerUid|submittedAt|email/);
  assert.throws(()=>issueFor({...forms[2],email:'private'}));
});
test('relay validates records, deduplicates across accounts and keeps failed approved requests queued',async()=>{
  const issued=[], marked=[];
  const old=issueFor(forms[0]);
  const queue=[{status:'approved',request:forms[0]},{status:'approved',request:forms[1]},{status:'approved',request:forms[1]},{status:'approved',request:{type:'bad'}}];
  const result=await processBatch({
    loadQueue:async()=>queue,loadIssues:async()=>[{number:100,body:old.body,created_at:'2026-01-01'}],
    createIssue:async issue=>{issued.push(issue);return 101;},
    mark:async(entry,status,number)=>marked.push([status,number]),
  });
  assert.deepEqual(result,{processed:4,created:1});
  assert.deepEqual(marked,[['sent',100],['sent',101],['sent',101],['rejected',undefined]]);
  assert.equal(issued.length,1);
  let markedAfterFailure=false;
  await assert.rejects(processBatch({loadQueue:async()=>[{status:'approved',request:forms[1]}],loadIssues:async()=>[],
    createIssue:async()=>{throw new Error('timeout');},mark:async()=>{markedAfterFailure=true;}}));
  assert.equal(markedAfterFailure,false);
});
test('relay daily cap and batch bound stop additional issue creation',async()=>{
  const old=issueFor(forms[0]),now=new Date('2026-01-02T10:00:00Z');
  const existing=Array.from({length:20},(_,i)=>({number:i+1,body:old.body,created_at:now.toISOString()}));
  const result=await processBatch({loadQueue:async()=>[{status:'approved',request:forms[1]}],loadIssues:async()=>existing,
    createIssue:async()=>{throw new Error('cap bypass');},mark:async()=>{},now});
  assert.equal(result.created,0);
  assert.equal(result.processed,0);
});
test('client shell precaches form and relay workflow uses only explicit issue-writing permission',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.match(read('sw.js'),/request-view\.js\?v=3/);
  assert.match(read('sw.js'),/request-model\.js\?v=1/);
  assert.match(read('index.html'),/id="requestDialog"/);
  assert.match(read('.github/workflows/catalog-requests.yml'),/issues: write/);
  assert.match(read('firestore.rules'),/email_verified == true/);
  assert.match(read('firestore.rules'),/duration.value\(30,'m'\)/);
  assert.match(read('firestore.rules'),/getAfter/);
});


test('relay cannot publish pending, rejected or already sent requests',async()=>{
  const results=await processBatch({loadQueue:async()=>['pending','rejected','sent',undefined].map(status=>({status,request:forms[0]})),
    loadIssues:async()=>{throw new Error('must not fetch issues')},createIssue:async()=>{throw new Error('must not publish')},mark:async()=>{throw new Error('must not mutate')}});
  assert.deepEqual(results,{processed:0,created:0});
});
