import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clone, emptyCollection, hasGuestProgress, mergeCollections, mergeGuest, serializeCollection, parseCollection } from '../src/sync-model.js';

test('independent edits on two devices are merged', () => {
  const base = emptyCollection(), a = clone(base), b = clone(base);
  a.magic.pages[0].items[0].found=1;
  b.magic.pages[0].items[1].found=1;
  b.original.pages[0].items[0].found=1;
  const result=mergeCollections(base,a,b);
  assert.equal(result.magic.pages[0].items[0].found,1);
  assert.equal(result.magic.pages[0].items[1].found,1);
  assert.equal(result.original.pages[0].items[0].found,1);
});

test('unchecking and deleting propagate without restoring stale records', () => {
  const base=emptyCollection(); base.magic.pages[0].items[0].found=1;
  const a=clone(base), b=clone(base);
  a.magic.pages[0].items[0].found=0;
  a.magic.pages[0].items.splice(1,1);
  b.magic.pages[1].items[0].found=1;
  const result=mergeCollections(base,a,b);
  assert.equal(result.magic.pages[0].items[0].found,0);
  assert.equal(result.magic.pages[0].items.length,base.magic.pages[0].items.length-1);
  assert.equal(result.magic.pages[1].items[0].found,1);
});

test('guest migration matches independent UUIDs without duplicating catalog', () => {
  const guest=emptyCollection(), server=emptyCollection();
  assert.equal(hasGuestProgress(guest),false);
  guest.magic.pages[0].items[0].found=1;
  server.magic.pages[0].items[1].found=1;
  assert.equal(hasGuestProgress(guest),true);
  const merged=mergeGuest(server,guest);
  assert.equal(merged.magic.pages.length,server.magic.pages.length);
  assert.equal(merged.magic.pages[0].items.length,server.magic.pages[0].items.length);
  assert.equal(merged.magic.pages[0].items[0].found,1);
  assert.equal(merged.magic.pages[0].items[1].found,1);
});

test('cloud serialization validates and preserves progress', () => {
  const data=emptyCollection();
  assert.deepEqual(parseCollection(serializeCollection(data)),data);
  assert.throws(()=>parseCollection('{"magic":{}}'));
});
