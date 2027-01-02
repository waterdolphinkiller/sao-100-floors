import assert from 'node:assert/strict';
import test from 'node:test';
import { memoryAdapter, openSave, isUnlocked } from '../../aincrad-save/save.js';
import { createBossEncounter } from '../encounter.mjs';
import { settleBossVictory } from '../settlement.mjs';

test('seven bars use the S36 boundary and show an empty track when defeated', () => {
  const boss = createBossEncounter({ max: 420000, bars: 7, phases: ['A', 'B', 'C'] });
  assert.equal(boss.reset().left, 7);
  assert.equal(boss.set(360001).left, 7);
  const change = boss.set(360000);
  assert.equal(change.left, 6);
  assert.equal(change.share, 1);
  assert.equal(change.breakCount, 1);
  const end = boss.set(0);
  assert.equal(end.share, 0);
  assert.equal(end.left, 0);
  assert.equal(end.defeated, true);
  assert.equal(boss.set(0).revision, end.revision);
  assert.equal(boss.reset().defeated, false);
});

test('a phase uses the combat-supplied value even at full HP and does not look like damage', () => {
  const boss = createBossEncounter({ max: 100, bars: 3, phases: ['A', 'B', 'C'] });
  boss.reset();
  const view = boss.set(100, { phase: 2 });
  assert.equal(view.phaseChanged, true);
  assert.equal(view.phaseName, 'B');
  assert.equal(view.breakCount, 0);
  assert.equal(boss.set(99).phase, 2);
  assert.equal(boss.set(100).reset, true);
  assert.equal(boss.reset().phase, 1);
});

const setup = (adapter = memoryAdapter()) => openSave({ floor: 61, adapter, legacy: null, channel: null, mirror: false });
const defeated = { bossId: 'f061-ripplewing', defeated: true, winner: 'player' };

test('two sessions can only grant a clear once; refreshed save has one reward and one unlock', async t => {
  const adapter = memoryAdapter();
  const a = setup(adapter), b = setup(adapter);
  t.after(() => { a.close(); b.close(); });
  const award = (w, actor) => {
    assert.equal(actor, 'player');
    w.addCol(7);
  };
  const writes = await Promise.all([a, b].map(save => settleBossVictory(save, { ...defeated, award })));
  assert.deepEqual(writes.map(r => r.firstClear).sort(), [false, true]);
  const restored = setup(adapter);
  t.after(() => restored.close());
  const { doc } = await restored.load();
  assert.equal(doc.player.col, 7);
  assert.equal(doc.save_meta.rev, 1);
  assert.equal(isUnlocked(doc, 62), true);
  assert.deepEqual(doc.progression.cleared_bosses, [61]);
  assert.deepEqual(doc.reward_claims.f061, ['boss.f061-ripplewing']);
});

test('the clear and reward both roll back after a failed grant, and the same result can be retried', async t => {
  const save = setup();
  t.after(() => save.close());
  await save.patch(w => w.addCol(2));
  const before = (await save.load()).doc;
  const failed = await settleBossVictory(save, {
    ...defeated, award(w) { w.addCol(7); throw new Error('award fault'); },
  });
  assert.equal(failed.ok, false);
  assert.deepEqual((await save.load()).doc, before);
  const refused = await settleBossVictory(save, { ...defeated, award: () => false });
  assert.deepEqual(refused, { ok: false, reason: 'boss-reward-grant-refused' });
  assert.deepEqual((await save.load()).doc, before);
  assert.equal((await settleBossVictory(save, { ...defeated, award: w => w.addCol(7) })).firstClear, true);
  assert.equal((await save.load()).doc.player.col, 9);
});

test('viewing a boss or leaving a fight does not open a save transaction', async () => {
  const result = await settleBossVictory({ patch() { assert.fail('unexpected write'); } }, {
    ...defeated, defeated: false, award() {},
  });
  assert.equal(result.ok, false);
});

test('a failed last-attack grant rolls back the clear, unlock and first reward as well', async t => {
  const save = setup();
  t.after(() => save.close());
  await save.patch(w => w.addCol(2));
  const before = (await save.load()).doc;
  const input = {
    ...defeated, winner: { attackerId: 'hero', playerControlled: true }, award: w => w.addCol(7),
  };
  const rejected = await settleBossVictory(save, { ...input, awardLastAttack: () => false });
  assert.equal(rejected.ok, false);
  assert.deepEqual((await save.load()).doc, before);
  const accepted = await settleBossVictory(save, { ...input, awardLastAttack: w => w.addCol(11) });
  assert.equal(accepted.firstClear, true);
  assert.equal(accepted.lastAttack, true);
  assert.equal((await save.load()).doc.player.col, 20);
});
