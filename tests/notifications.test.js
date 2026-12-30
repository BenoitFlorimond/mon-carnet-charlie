import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyNotifications,observeNotifications,unreadCount,markNotificationsRead,markNotificationRead,dismissNotification,readNotifications,saveNotifications,observableState } from '../src/notification-model.js?v=notebook32';
const row=(id,status,at,issueState)=>({id,status,changedAt:at,issueState,request:{book:'magic'}});
test('existing reader status is read, new moderation requests always unread',()=>{
  const value=observeNotifications(emptyNotifications(),[row('1','sent',100,'resolved')],[row('2','pending',101)]);
  assert.equal(value.events.length,2);
  assert.equal(unreadCount(value),1);
  assert.equal(value.events[0].audience,'moderator');
  assert.equal(value.events[1].state,'resolved');
});
test('progression, deduplication and reopening create correct notifications',()=>{
  let model=observeNotifications(emptyNotifications(),[row('1','pending',1)],[]);
  model=observeNotifications(model,[row('1','approved',2)],[]);
  model=observeNotifications(model,[row('1','sent',3)],[]);
  model=observeNotifications(model,[row('1','sent',4,'planned')],[]);
  model=observeNotifications(model,[row('1','sent',5,'in-progress')],[]);
  model=observeNotifications(model,[row('1','sent',6,'resolved')],[]);
  assert.deepEqual(model.events.map(e=>e.state),['resolved','in-progress','planned','approved']);
  assert.equal(unreadCount(model),4);
  model=markNotificationsRead(model);
  assert.equal(unreadCount(model),0);
  model=observeNotifications(model,[row('1','sent',7,'in-progress')],[]);
  assert.equal(unreadCount(model),1);
  assert.equal(model.events[0].state,'in-progress');
  assert.equal(observableState(row('1','sent',8,'unknown')),'planned');
});
test('read state is persistent and isolated by account on the device',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const model=observeNotifications(emptyNotifications(),[],[row('2','pending',101)]);
  saveNotifications(storage,'a',markNotificationsRead(model));
  assert.equal(unreadCount(readNotifications(storage,'a')),0);
  assert.equal(readNotifications(storage,'a').events.length,1);
  assert.deepEqual(readNotifications(storage,'b'),emptyNotifications());
});

test('individual read and dismissal survive reload without suppressing a later transition',()=>{
  let model=observeNotifications(emptyNotifications(),[row('1','pending',1)],[]);
  model=observeNotifications(model,[row('1','approved',2)],[row('2','pending',3)]);
  const id=model.events.find(e=>e.audience==='reader').id;
  model=markNotificationRead(model,id);
  assert.equal(unreadCount(model),1);
  model=dismissNotification(model,id);
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  saveNotifications(storage,'a',model);
  model=observeNotifications(readNotifications(storage,'a'),[row('1','approved',2)],[row('2','pending',3)]);
  assert.equal(model.events.length,1);
  model=observeNotifications(model,[row('1','sent',4,'planned')],[row('2','pending',3)]);
  assert.equal(model.events.length,2);
  assert.equal(unreadCount(model),2);
});
