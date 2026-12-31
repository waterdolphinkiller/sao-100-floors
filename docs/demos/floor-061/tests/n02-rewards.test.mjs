import assert from 'node:assert/strict';
import test from 'node:test';
import { isUnlocked, memoryAdapter, openSave } from '../../../shared/aincrad-save/save.js';
import { RIPPLEWING_REWARDS as reward, settleRipplewing } from '../n02-rewards.js';

const open = adapter => openSave({ floor: 61, adapter, legacy: null, channel: null, mirror: false });
const player = { attackerId: 'asuna', playerControlled: true };
const ally = { attackerId: 'yuuki', playerControlled: false };

test('a player first clear grants one set of items across two sessions and after refresh', async t => {
  const adapter = memoryAdapter();
  const saves = [open(adapter), open(adapter)];
  t.after(() => saves.forEach(save => save.close()));
  const results = await Promise.all(saves.map(save => settleRipplewing(player, save)));
  assert.equal(results.filter(r => r.firstClear).length, 1);
  assert.equal(results.filter(r => r.lastAttack).length, 1);
  const reopened = open(adapter);
  t.after(() => reopened.close());
  const before = (await reopened.load()).doc;
  assert.deepEqual(await settleRipplewing(player, reopened), { ok: true, firstClear: false, lastAttack: false });
  assert.deepEqual((await reopened.load()).doc, before);
  assert.equal(before.save_meta.rev, 1);
  assert.equal(isUnlocked(before, 62), true);
  assert.deepEqual(before.progression.cleared_bosses, [61]);
  assert.deepEqual(before.reward_claims.f061, [`boss.${reward.boss}`, `boss-la.${reward.boss}`]);
  assert.deepEqual(before.inventory.items.map(i => [i.item_id, i.qty]), [[reward.membrane, 3], [reward.lakelight, 1]]);
  assert.ok(before.inventory.items[1].uid);
});

test('an AI last hit clears the floor without taking away a later player last attack', async t => {
  const save = open(memoryAdapter());
  t.after(() => save.close());
  const first = await settleRipplewing(ally, save);
  assert.equal(first.firstClear, true);
  assert.equal(first.lastAttack, false);
  assert.deepEqual((await save.load()).doc.inventory.items.map(i => i.item_id), [reward.membrane]);
  const after = await settleRipplewing(player, save);
  assert.equal(after.firstClear, false);
  assert.equal(after.lastAttack, true);
  assert.deepEqual((await save.load()).doc.progression.last_attack_bonuses, [reward.lakelight]);
});

test('an old save with a Lakelight keeps the same item and UID', async t => {
  const save = open(memoryAdapter());
  t.after(() => save.close());
  const old = await save.patch(w => w.addItem(reward.lakelight, 1, { category: 'equipment', durability: 27 }));
  assert.equal((await settleRipplewing(player, save)).ok, true);
  const swords = (await save.load()).doc.inventory.items.filter(item => item.item_id === reward.lakelight);
  assert.equal(swords.length, 1);
  assert.equal(swords[0].uid, old.value);
  assert.equal(swords[0].durability, 27);
});
