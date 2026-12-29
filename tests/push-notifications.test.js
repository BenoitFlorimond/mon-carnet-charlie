import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventId, pushText, validBinding } from '../src/push-model.js';
import { deliverNotifications, pushPayload, validDevice } from '../scripts/catalog-notifications.mjs';
const date='2026-12-29T00:00:00Z',now=Date.parse(date);
const entry={name:'private-request-path',ownerUid:'private-user',audience:'reader',state:'resolved',eventAt:date};
const device={deviceId:'12345678-1234-1234-1234-123456789abc',token:'fake-token-for-unit-test-only',language:'fr',updatedAt:date};
test('queue identifiers are deterministic and scope events to genuine state values',()=>{
  const id='account_'+('a'.repeat(64));
  assert.equal(eventId(id,'pending'),id+'_pending');
  assert.throws(()=>eventId(id,'arbitrary'));
  assert.throws(()=>eventId('bad','resolved'));
});
test('push content is localized, data only, and excludes account or request data',()=>{
  const a=pushPayload(entry,device),b=pushPayload(entry,device);
  assert.deepEqual(a,b);
  assert.equal(a.message.data.body,pushText('resolved','fr'));
  assert.notEqual(pushText('resolved','en'),pushText('resolved','fr'));
  assert.equal(a.message.notification,undefined);
  assert.doesNotMatch(JSON.stringify(a),/private-request-path|private-user/);
  assert.notEqual(pushPayload({...entry,eventAt:'2026-12-29T01:00:00Z'},device).message.data.event,a.message.data.event);
  assert.ok(validBinding({uid:'a',deviceId:device.deviceId}));
  assert.ok(validDevice(device,now));
  assert.ok(!validDevice({...device,updatedAt:'2025-01-01'},now));
});
test('delivery retries failed events and expires old ones without disclosing tokens',async()=>{
  const sent=[],completed=[];
  const old={...entry,name:'old',eventAt:'2026-01-01'};
  const bad={...entry,name:'retry'};
  const result=await deliverNotifications({entries:[entry,old,bad],now,
    loadDevices:async e=>e===bad?[{...device,token:'failed-token-for-unit-test'}]:[device,{...device,updatedAt:'2025-01-01'}],
    send:async payload=>{if(payload.message.token.startsWith('failed'))throw Error('network');sent.push(payload.message.data.event);},
    complete:async e=>completed.push(e.name)
  });
  assert.deepEqual(result,{delivered:2,sent:1,failed:1});
  assert.deepEqual(completed,['private-request-path','old']);
  assert.equal(sent.length,1);
});
test('push queue rules require real request transitions and device ownership',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const rules=read('firestore.rules');
  assert.match(rules,/match \/catalogPushDevices\/\{uid\}\/slots\/\{slot\}/);
  assert.match(rules,/reader\(\) && request.auth.uid == uid && slot in/);
  assert.match(rules,/displayState\(get\(source\).data\) != d.state/);
  assert.match(rules,/d.ownerUid == after.ownerUid/);
  assert.match(rules,/request.query.limit <= 20 && resource.data.pending == true/);
  assert.match(read('.github/workflows/catalog-notifications.yml'),/id-token: write/);
  assert.doesNotMatch(read('.github/workflows/catalog-notifications.yml'),/issues: write/);
  assert.match(read('firebase-messaging-sw.js'),/binding.deviceId!==data.deviceId/);
  assert.match(read('src/push-client.js'),/Notification.requestPermission\(\)/);
});
