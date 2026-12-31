import test from 'node:test';
import assert from 'node:assert/strict';
import { isUnlocked, memoryAdapter, openSave } from '../../shared/aincrad-save/save.js';
import { FALCHION, settleBossClear } from './boss-settlement.js';

test('two arena sessions acknowledge only one new Falchion; reopening progress yields an empty receipt', async t => {
  const adapter = memoryAdapter();
  const open = () => {
    const store = openSave({ floor: 15, adapter, channel: null, mirror: false, legacy: null });
    t.after(() => store.close());
    return store;
  };
  const finish = store => store.patch(w => settleBossClear(w, { hp: 980, hpMax: 1200 }));
  const settles = await Promise.all([finish(open()), finish(open())]);
  assert.ok(settles.every(result => result.ok));
  assert.equal(settles.filter(result => result.value.rewardGranted).length, 1);
  assert.equal(settles.filter(result => result.value.unlockedFloor === 16).length, 1);
  const replay = await finish(open());
  assert.deepEqual(replay.value, { rewardGranted: false, unlockedFloor: null });
  assert.equal(isUnlocked(replay.doc, 16), true);
  assert.equal(replay.doc.inventory.items.filter(item => item.item_id === FALCHION).reduce((n, item) => n + item.qty, 0), 1);
  assert.deepEqual(replay.doc.progression.last_attack_bonuses, [FALCHION]);
});
