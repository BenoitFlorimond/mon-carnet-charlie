import test from 'node:test';
import assert from 'node:assert/strict';
import { isSpreadComplete, rewardSummary, earnedReward } from '../src/rewards.js?v=notebook28';

const spread = (found, goal=1) => ({items:[{found, goal}]});
const state = (...pages) => ({pages});
test('stars count only fully completed nonempty spreads, including multi-count targets', () => {
  assert.equal(isSpreadComplete({items:[]}), false);
  assert.equal(isSpreadComplete(spread(1,2)), false);
  assert.equal(isSpreadComplete(spread(2,2)), true);
  assert.deepEqual(rewardSummary(state(spread(2,2), spread(0), {items:[]})),
    {stars:1,total:3,halfway:2,medal:false,trophy:false});
});
test('a halfway medal and final trophy are derived accurately, with no reward for an empty book', () => {
  assert.deepEqual(rewardSummary(state()), {stars:0,total:0,halfway:0,medal:false,trophy:false});
  assert.equal(rewardSummary(state(spread(1),{items:[]})).trophy,false);
  const halfway = rewardSummary(state(spread(1),spread(1),spread(0)));
  assert.equal(halfway.medal,true);
  assert.equal(halfway.trophy,false);
  const all = rewardSummary(state(spread(1),spread(1),spread(1)));
  assert.equal(all.trophy,true);
  assert.equal(rewardSummary(state(spread(0),spread(0),spread(0))).medal,false);
});
test('celebration selects the highest new milestone and never repeats without a completed spread transition', () => {
  const get = (...found) => rewardSummary(state(...found.map(n=>spread(n))));
  assert.equal(earnedReward(get(0,0,0,0),get(1,0,0,0),false,true),'star');
  assert.equal(earnedReward(get(1,0,0,0),get(1,1,0,0),false,true),'medal');
  assert.equal(earnedReward(get(1,1,0,0),get(1,1,1,0),false,true),'star');
  assert.equal(earnedReward(get(1,1,1,0),get(1,1,1,1),false,true),'trophy');
  assert.equal(earnedReward(get(0),get(1),false,true),'trophy');
  assert.equal(earnedReward(get(1),get(1),true,true),null);
  assert.equal(earnedReward(get(1),get(0),true,false),null);
  assert.equal(earnedReward(get(0),get(0),false,false),null);
});

test('spread and medal celebrations remain compact; trophy opens a dismissible fireworks finale', async () => {
  const { celebrateReward, clearCelebration } = await import('../src/celebration-view.js?v=notebook25');
  const nodes = new Map();
  function node() {
    return {children:[],style:{setProperty(){}},setAttribute(name,value){this[name]=value;},
      append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},
      open:false,showModal(){this.open=true;},close(){this.open=false;this.onclose?.();},focus(){}};
  }
  const originalDocument = globalThis.document;
  const originalMatchMedia = globalThis.matchMedia;
  globalThis.document = {
    createElement: node,
    getElementById(id) { if (!nodes.has(id)) nodes.set(id,node()); return nodes.get(id); }
  };
  try {
    globalThis.matchMedia = () => ({matches:false});
    celebrateReward('trophy',{stars:12,total:12});
    assert.equal(nodes.get('trophyCelebration').open,true);
    assert.equal(nodes.get('celebration').hidden,true);
    assert.match(nodes.get('finaleProgress').textContent,/12 \/ 12/);
    const bursts = nodes.get('fireworks').children.filter(piece=>piece.className==='firework-burst');
    assert.equal(bursts.length,8);
    assert.ok(bursts.every(burst=>burst.children.length===16));
    nodes.get('finaleContinue').onclick();
    assert.equal(nodes.get('trophyCelebration').open,false);
    assert.equal(nodes.get('fireworks').children.length,0);
    celebrateReward('medal',{stars:6,total:12});
    assert.equal(nodes.get('celebration').hidden,false);
    assert.equal(nodes.get('celebrationConfetti').children.length,26);
    assert.match(nodes.get('celebrationAnnouncement').textContent,/6 \/ 12/);
    globalThis.matchMedia = () => ({matches:true});
    celebrateReward('star',{stars:1,total:12});
    assert.equal(nodes.get('celebrationConfetti').children.length,0);
    assert.equal(nodes.get('celebration').hidden,false);
    celebrateReward('trophy',{stars:12,total:12});
    assert.equal(nodes.get('trophyCelebration').open,true);
    assert.equal(nodes.get('fireworks').children.length,0);
    assert.match(nodes.get('finaleTitle').textContent,/Livre terminé/);
  } finally {
    clearCelebration();
    assert.equal(nodes.get('celebration').hidden,true);
    assert.equal(nodes.get('trophyCelebration').open,false);
    globalThis.document = originalDocument;
    globalThis.matchMedia = originalMatchMedia;
  }
});
