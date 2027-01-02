import assert from 'node:assert/strict';
import test from 'node:test';
import { bossLastAttack, createBossParry, createBossPoise, resolveBodyPush, stepBossMovement } from '../combat.mjs';

test('poise recovers, breaks once and resets its growing threshold between fights', () => {
  const poise = createBossPoise({ limit: 100, growth: 1.2, recovery: 5 });
  poise.add(80);
  poise.recover(2);
  assert.equal(poise.ratio, .7);
  assert.equal(poise.break(), false);
  poise.add(30);
  assert.equal(poise.break(), true);
  assert.equal(poise.break(), false);
  poise.add(100);
  assert.equal(poise.break(), false);
  poise.clear();
  assert.equal(poise.ratio, 0);
  poise.reset();
  poise.add(100);
  assert.equal(poise.break(), true);
});

test('just parry accepts one frontal eligible hit in the half-open window', () => {
  const parry = createBossParry({ window: .125, cooldown: .5 });
  const hit = { who: 'hero', time: 1, parryable: true, facing: true };
  assert.equal(parry.hit(hit), false);
  assert.equal(parry.start('hero', 1), true);
  assert.equal(parry.start('hero', 1.05), false);
  assert.equal(parry.hit({ ...hit, who: 'ally' }), false);
  assert.equal(parry.hit({ ...hit, facing: false }), false);
  assert.equal(parry.hit({ ...hit, parryable: false }), false);
  assert.equal(parry.hit({ ...hit, time: .99 }), false);
  assert.equal(parry.hit(hit), true);
  assert.equal(parry.hit(hit), false);
  assert.equal(parry.start('hero', 1.5), true);
  assert.equal(parry.hit({ ...hit, time: 1.625 }), false);
  parry.cancel();
  assert.equal(parry.hit({ ...hit, time: 1.6 }), false);
});

test('body push is bounded and the coincident center uses facing without NaN', () => {
  const boss = { x: 1, z: 1 };
  assert.deepEqual(resolveBodyPush(boss, boss, .35, 2, 0), { x: 0, z: 6 });
  assert.deepEqual(resolveBodyPush({ x: 20, z: 20 }, boss, .35, 2, 0), { x: 0, z: 0 });
  assert.ok(resolveBodyPush({ x: -1, z: 1 }, boss, .35, 2, 0).x < 0);
});

test('substeps respect wall corners, slide along free axes and cannot tunnel a thin edge', () => {
  const corner = stepBossMovement(.95, .95, 6, 6, 1, (_x, _z, x, z) => x <= 1 && z <= 1);
  assert.deepEqual(corner, [.95, .95]);
  const wall = stepBossMovement(.95, 0, 6, 2, 1, (_x, _z, x) => x <= 1);
  assert.equal(wall[0], .95);
  assert.ok(Math.abs(wall[1] - 2) < 1e-9);
  const edge = stepBossMovement(0, 0, 12, 0, 1, (_x, _z, x) => x <= .9 || x > 1.2);
  assert.ok(edge[0] <= .9);
});

test('only the hit taking positive HP to zero can determine the winner', () => {
  assert.equal(bossLastAttack(99, 1, 'hero', true), null);
  assert.equal(bossLastAttack(0, 0, 'hero', true), null);
  assert.deepEqual(bossLastAttack(3, 0, 'mate', false), { attackerId: 'mate', playerControlled: false });
  assert.deepEqual(bossLastAttack(3, 0, 'hero', true), { attackerId: 'hero', playerControlled: true });
});
