import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { healthState } from '../src/moderation-view.js';
import { localizedRequestDetails } from '../src/request-view.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('relay health distinguishes disabled, missing, stale, failed and successful runs',()=>{
  const now=10000000;
  assert.equal(healthState({enabled:false},now),'disabled');
  assert.equal(healthState({enabled:true},now),'stale');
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
  assert.match(rules,/allow list: if request.query.limit <= 20 && \(moderator\(\)[\s\S]*?resource.data.status == 'approved'/);
  assert.match(rules,/request.resource.data.status == 'pending'/);
  assert.match(rules,/match \/users\/\{uid\} \{[\s\S]*?allow get, delete: if owner\(\)/);
});
test('admin UI is hidden by default and server-confirmed; cached shell versions match',()=>{
  const html=read('index.html'), app=read('src/app.js'), sw=read('sw.js');
  assert.match(html,/id="moderationButton"[^>]+hidden/);
  assert.match(app,/client.isCatalogModerator\(\).then/);
  assert.match(app,/moderationButton'\).hidden=!allowed/);
  assert.match(read('src/firebase-client.js'),/getDocFromServer\(roleRef\)/);
  assert.match(sw,/moderation-view\.js\?v=1/);
  assert.match(sw,/firebase-client\.js\?v=notebook22/);
  assert.match(read('.github/workflows/catalog-requests.yml'),/7,17,27,37,47,57/);
  assert.match(read('scripts/catalog-request-relay.mjs'),/moderationEnabled[\s\S]*?stringValue:'approved'/);
});
