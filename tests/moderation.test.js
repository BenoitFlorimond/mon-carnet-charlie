import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { healthState } from '../src/moderation-view.js';
import { localizedRequestDetails,groupRequestHistory } from '../src/request-view.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('relay health distinguishes disabled, missing, stale, failed and successful runs',()=>{
  const now=10000000;
  assert.equal(healthState({enabled:false},now),'disabled');
  assert.equal(healthState({enabled:true},now),'unknown');
  assert.equal(healthState({enabled:true,lastRunAt:now-31*60000,result:'success'},now),'stale');
  assert.equal(healthState({enabled:true,lastRunAt:now-60000,result:'error'},now),'error');
  assert.equal(healthState({enabled:true,lastRunAt:now-60000,result:'success'},now),'healthy');
});
test('moderator preview uses normalized catalog fields and rejects arbitrary payloads',()=>{
  const rows=localizedRequestDetails({type:'book-title',book:'magic',name:'Titre corrigé'});
  assert.ok(rows.some(([,value])=>value==='Titre corrigé'));
  assert.throws(()=>localizedRequestDetails({type:'book-title',book:'magic',name:'Titre corrigé',email:'private'}));
});
test('moderation rules retain reader creation and isolate approval from delivery',()=>{
  const rules=read('firestore.rules');
  assert.match(rules,/function moderator\(\)[\s\S]*?return reader\(\) && enabled\(\)[\s\S]*?catalogRequestAdmin\/role/);
  assert.match(rules,/match \/catalogRequestAdmin\/role \{[\s\S]*?allow list, write: if false/);
  assert.match(rules,/allow update: if moderator\(\) && moderationEnabled\(\) && resource.data.status == 'pending'[\s\S]*?hasOnly\(\['status','reviewedAt'\]\)[\s\S]*?status in \['approved','rejected'\]/);
  assert.match(rules,/allow update: if relay\(\) && moderationEnabled\(\) && resource.data.status == 'approved'/);
  assert.match(rules,/allow list: if request.query.limit <= 20 && \(moderator\(\)[\s\S]*?resource.data.status in \['approved','sent'\]/);
  assert.match(rules,/request.resource.data.status == 'pending'/);
  assert.match(rules,/match \/users\/\{uid\} \{[\s\S]*?allow get, delete: if owner\(\)/);
});
test('admin UI is hidden by default and server-confirmed; cached shell versions match',()=>{
  const html=read('index.html'), app=read('src/app.js'), sw=read('sw.js');
  assert.match(html,/id="moderationButton"[^>]+hidden/);
  assert.match(app,/client.isCatalogModerator\(\).then/);
  assert.match(app,/moderationButton'\).hidden=!allowed/);
  assert.match(read('src/firebase-client.js'),/getDocFromServer\(roleRef\)/);
  assert.match(sw,/moderation-view\.js\?v=notebook32/);
  assert.match(sw,/firebase-client\.js\?v=notebook32/);
  assert.match(read('.github/workflows/catalog-requests.yml'),/7,17,27,37,47,57/);
  assert.match(read('scripts/catalog-request-relay.mjs'),/moderationEnabled[\s\S]*?stringValue:'approved'/);
});

test('reader history is owner-scoped and paginated without weakening the worker approval gate',()=>{
  const rules=read('firestore.rules'),client=read('src/firebase-client.js'),view=read('src/request-view.js');
  assert.match(rules,/allow list: if request.query.limit <= 20 && \(moderator\(\)[\s\S]*?request.auth != null && resource.data.ownerUid == request.auth.uid[\s\S]*?relay\(\) && moderationEnabled\(\) && resource.data.status in \['approved','sent'\]/);
  assert.match(client,/async catalogRequestHistory\(cursor=null\)[\s\S]*?where\('ownerUid','==',uid\)[\s\S]*?orderBy\('submittedAt','desc'\)[\s\S]*?limit\(20\)[\s\S]*?startAfter\(cursor\)/);
  assert.match(client,/if\(auth.currentUser\?\.uid!==uid\) throw new Error\('account-changed'\)/);
  assert.match(view,/for\(const row of rows\)/);
  assert.match(view,/if\(!after\)historyRows=\[\]/);
  assert.match(view,/session.requestUser\(\)\?\.uid===uid/);
  assert.match(read('src/app.js'),/if \(\$\('requestDialog'\).open\) \$\('requestDialog'\).close\(\)/);
});
test('successful approval displays feedback and switches to the approved queue',()=>{
  const view=read('src/moderation-view.js');
  assert.match(view,/await client.reviewCatalogRequest\(row.id,decision\);[\s\S]*?filter.value=decision;await load\(\)/);
  assert.match(view,/Demande validée !/);
  assert.match(view,/Publier via GitHub Actions/);
});

test('lifecycle metadata is isolated from approval and original request fields',()=>{
  const rules=read('firestore.rules');
  assert.match(rules,/allow update: if relay\(\) && moderationEnabled\(\) && resource.data.status == 'sent'[\s\S]*?hasOnly\(\['issueState','issueStateUpdatedAt'\]\)[\s\S]*?issueStateUpdatedAt == request.time/);
  assert.match(read('.github/workflows/catalog-requests.yml'),/issues:\s+types: \[closed, reopened, labeled, unlabeled, assigned, unassigned, edited\]/);
});
test('reader status remains compatible with historic sent documents and never confuses closure with resolution',async()=>{
  const {requestDisplayState,requestStatusText}=await import('../src/request-view.js');
  assert.equal(requestDisplayState({status:'sent'}),'planned');
  assert.equal(requestDisplayState({status:'sent',issueState:'resolved'}),'resolved');
  assert.equal(requestDisplayState({status:'pending',issueState:'resolved'}),'pending');
  assert.notEqual(requestStatusText({status:'sent',issueState:'closed-unconfirmed'}),requestStatusText({status:'sent',issueState:'resolved'}));
});

test('request history places recent submissions first, distinguishes terminal states and handles reopening',()=>{
  const rows=[{id:'a',status:'pending',submittedAt:10},{id:'b',status:'sent',issueState:'resolved',submittedAt:30},
    {id:'c',status:'rejected',submittedAt:20},{id:'d',status:'approved',submittedAt:50},
    {id:'b',status:'sent',issueState:'in-progress',submittedAt:30},{id:'e',status:'sent',issueState:'closed-unconfirmed',submittedAt:40}];
  const grouped=groupRequestHistory(rows);
  assert.deepEqual(grouped.active.map(r=>r.id),['d','b','a']);
  assert.deepEqual(grouped.completed.map(r=>r.id),['e','c']);
});

test('push health grants the moderator read and only the enabled relay write on one document',()=>{
  const rules=read('firestore.rules');
  assert.match(rules,/match \/catalogRequestHealth\/push \{[\s\S]*?allow get: if moderator\(\);[\s\S]*?allow list, delete: if false;[\s\S]*?allow create, update: if relay\(\) && pushEnabled\(\)/);
});
test('queue telemetry has bounded counts and never leaks device or reader data',async()=>{
  const {queueSummary}=await import('../scripts/catalog-notifications.mjs');
  assert.deepEqual(queueSummary(null),{queued:-1,queueCapped:false,oldestAt:null});
  assert.deepEqual(queueSummary([]),{queued:0,queueCapped:false,oldestAt:null});
  assert.deepEqual(queueSummary(Array.from({length:20},(_,i)=>({eventAt:new Date(i*1000).toISOString(),token:'private'}))),{queued:20,queueCapped:true,oldestAt:'1970-01-01T00:00:00.000Z'});
});
