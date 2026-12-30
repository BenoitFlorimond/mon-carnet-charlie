import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isTestRequest,newTestRequestId,TEST_REQUEST_TYPE } from '../src/catalog-test.js';
import { normalizeRequest } from '../src/request-model.js';
import { testIssueFor,issueFor,processBatch,issueLifecycle } from '../scripts/catalog-request-relay.mjs';
import { groupRequestHistory,requestStatusText,localizedRequestDetails } from '../src/request-view.js';
import { observeNotifications,emptyNotifications } from '../src/notification-model.js';
const synthetic={type:TEST_REQUEST_TYPE};
const record=(suffix)=>({name:'catalogRequests/moderator_'+suffix.repeat(64),status:'approved',request:synthetic});
const real={type:'book-title',book:'magic',name:'A different title'};
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('synthetic payload is fixed, excluded from guided catalog changes, and has unique owned IDs',()=>{
  assert.equal(isTestRequest(synthetic),true);
  assert.equal(isTestRequest({...synthetic,name:'A title'}),false);
  assert.throws(()=>normalizeRequest(synthetic));
  const a=newTestRequestId('moderator'),b=newTestRequestId('moderator');
  assert.match(a,/^moderator_[a-f0-9]{64}$/);assert.notEqual(a,b);
});
test('same synthetic request can be repeated while retry of the same record is deduplicated',async()=>{
  const a=record('a'),b=record('b'),old=testIssueFor(a),created=[],marked=[];
  assert.notEqual(old.marker,testIssueFor(b).marker);
  assert.doesNotMatch(old.body,/moderator_[a-f0-9]|ownerUid|email/);
  assert.match(old.body,/TEST ONLY — do not implement a catalog change/);
  assert.throws(()=>testIssueFor({...a,request:{...synthetic,book:'magic'}}));
  const result=await processBatch({loadQueue:async()=>[a,b,b],loadIssues:async()=>[{number:1,body:old.body}],
    createIssue:async issue=>{created.push(issue);return 2;},mark:async(_,state,n)=>marked.push([state,n])});
  assert.deepEqual(result,{processed:3,created:1});
  assert.equal(created[0].test,true);assert.deepEqual(marked,[['sent',1],['sent',2],['sent',2]]);
});
test('test cap does not consume normal daily quota or prevent a real request in the same batch',async()=>{
  const now=new Date('2026-01-02T10:00:00Z'),old=testIssueFor(record('a'));
  const known=Array.from({length:10},(_,i)=>({number:i+1,body:old.body,created_at:now.toISOString()}));
  const created=[];
  const result=await processBatch({loadQueue:async()=>[record('b'),{status:'approved',request:real}],loadIssues:async()=>known,
    createIssue:async issue=>{created.push(issue);return 11;},mark:async()=>{},now});
  assert.equal(result.created,1);assert.equal(created[0].marker,issueFor(real).marker);
});
test('test closure and notifications are explicitly distinct from catalog correction',()=>{
  const issue={user:{login:'github-actions[bot]'},body:testIssueFor(record('a')).body,state:'closed',state_reason:'completed',labels:['test']};
  assert.equal(issueLifecycle(issue),'resolved');
  assert.equal(issueLifecycle({...issue,body:issueFor(real).body}),'closed-unconfirmed');
  const row={id:'a',request:synthetic,status:'sent',issueState:'resolved',submittedAt:1,changedAt:2};
  assert.match(requestStatusText(row),/Test/);
  assert.match(localizedRequestDetails(synthetic)[0][0],/test/i);
  assert.deepEqual(groupRequestHistory([row,{id:'b',request:real,status:'pending',submittedAt:2}]).tests,[row]);
  assert.equal(observeNotifications(emptyNotifications(),[row],[]).events[0].test,true);
});
test('Firestore rule grants only fixed synthetic creation to existing moderator; reader limits unchanged',()=>{
  const rules=read('firestore.rules');
  const block=rules.slice(rules.indexOf('// Moderator-only synthetic requests'),rules.indexOf('allow update: if moderator() && moderationEnabled() && resource.data.status'));
  assert.match(block,/allow create: if moderator\(\) && moderationEnabled\(\) && ownedId\(id\)/);
  assert.match(block,/ownerUid == request.auth.uid/);
  assert.match(block,/exactFields\(request.resource.data.request,\['type'\]\)/);
  assert.match(block,/request.resource.data.request.type == 'pipeline-test'/);
  assert.match(rules,/duration.value\(30,'m'\)/);
  assert.match(read('scripts/catalog-request-relay.mjs'),/issue.test\?\['enhancement','test'\]/);
  assert.match(read('src/moderation-view.js'),/testPanel.hidden=true/);
  assert.match(read('sw.js'),/catalog-test.js\?v=notebook32/);
});
