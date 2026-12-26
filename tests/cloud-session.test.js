import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCloudSession } from '../src/cloud-session.js';
import { clone, emptyCollection, mergeCollections, mergeGuest } from '../src/sync-model.js';

test('account cache is isolated and offline edits sync after reconnect', async () => {
  const values = new Map(), storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key,value) => values.set(key,value),
    removeItem: key => values.delete(key),
  };
  const servers = new Map();
  let authListener, watcher, display, status;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const oldWindow = globalThis.window;
  const oldConfirm = globalThis.confirm;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});
  globalThis.window = new EventTarget();
  globalThis.confirm = () => true;
  const guest = emptyCollection();
  guest.magic.pages[0].items[0].found = 1;
  let guestCopy = clone(guest);
  const client = {
    onUser: callback => {authListener=callback;},
    watch: (uid, callback) => {watcher=callback; callback(servers.get(uid) ?? null); return () => {};},
    synchronize: async (uid,base,local,imported,edited) => {
      const current = servers.get(uid);
      let next = current ? (base ? mergeCollections(base,local,current) : edited ? mergeGuest(current,local) : current) : clone(local);
      if (imported) next=mergeGuest(next,imported);
      servers.set(uid,clone(next));
      return clone(next);
    },
  };
  const session=createCloudSession({client,storage,getGuest:()=>clone(guestCopy),onCollection:value=>{display=value;},onStatus:value=>{status=value;},onUser:()=>{},canApply:()=>true});
  try {
    authListener({uid:'a'});
    await session.sync();
    assert.equal(servers.get('a').magic.pages[0].items[0].found,1);
    globalThis.navigator.onLine=false;
    display.magic.pages[0].items[1].found=1;
    session.save(display);
    await session.sync();
    assert.equal(servers.get('a').magic.pages[0].items[1].found,0);
    assert.match(status,/Hors ligne/);
    authListener(null);
    assert.equal(display,null);
    guestCopy=emptyCollection();
    authListener({uid:'b'});
    assert.equal(display.magic.pages[0].items[0].found,0);
    authListener({uid:'a'});
    assert.equal(display.magic.pages[0].items[1].found,1);
    globalThis.navigator.onLine=true;
    await session.sync();
    assert.equal(servers.get('a').magic.pages[0].items[1].found,1);
    assert.equal(guest.magic.pages[0].items[1].found,0);
  } finally {
    session.stop();
    Object.defineProperty(globalThis,'navigator',oldNavigator);
    globalThis.window=oldWindow;
    globalThis.confirm=oldConfirm;
  }
});
