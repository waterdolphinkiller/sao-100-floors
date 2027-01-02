// node --test "docs/demos/floor-090/tests/*.test.mjs"
// 形狀：規格 §2.12 G1–G3。
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeShape, pointInShape, turnToward } from '../gameplay/kronos/shapes.js';
import { DEFAULTS } from '../gameplay/kronos/constants.js';
import { createDriver } from '../gameplay/kronos/timeline.mjs';

const HP = 21_500_000;
const rad = d => d * Math.PI / 180;
/** 朝南 (0,1) 時，從正前方往東轉 deg 度、距離 r 的點。 */
const polar = (r, deg) => ({ x: r * Math.sin(rad(deg)), z: r * Math.cos(rad(deg)) });
const inside = (shape, p) => pointInShape(p, shape);

test('G1：矩形、扇形、圓、環、膠囊的邊界內外', () => {
  const rect = { type: 'rect', x: 0, z: 0, fx: 0, fz: 1, start: 1, length: 9, width: 3 };
  for (const [x, z, want] of [[0, 1.01, true], [0, 0.99, false], [0, 9.99, true], [0, 10.01, false], [1.49, 5, true], [1.51, 5, false], [-1.49, 5, true], [0, -5, false]]) assert.equal(inside(rect, { x, z }), want, `rect ${x},${z}`);
  const east = { ...rect, fx: 1, fz: 0 };
  assert.equal(inside(east, { x: 9, z: 1.4 }), true);
  assert.equal(inside(east, { x: 0, z: 5 }), false);
  for (const [deg, half] of [[200, 100], [270, 135]]) {
    const sector = { type: 'sector', x: 0, z: 0, fx: 0, fz: 1, r: 7, deg };
    for (const s of [1, -1]) {
      assert.equal(inside(sector, polar(5, s * (half - 1))), true, `sector ${deg} in`);
      assert.equal(inside(sector, polar(5, s * (half + 1))), false, `sector ${deg} out`);
    }
    assert.equal(inside(sector, polar(6.99, 0)), true);
    assert.equal(inside(sector, polar(7.01, 0)), false);
    assert.equal(inside(sector, { x: 0, z: 0 }), true);
  }
  const circle = { type: 'circle', x: 2, z: 0, r: 5 };
  assert.equal(inside(circle, { x: 6.99, z: 0 }), true);
  assert.equal(inside(circle, { x: 7.01, z: 0 }), false);
  const ring = { type: 'ring', x: 0, z: 0, r0: 7, r1: 12 };
  for (const [r, want] of [[6.99, false], [7.01, true], [11.99, true], [12.01, false]]) assert.equal(inside(ring, polar(r, 40)), want, `ring ${r}`);
  // 圓與環的交界只算一邊，同一圈不會吃兩份
  assert.notEqual(inside({ type: 'circle', x: 0, z: 0, r: 7 }, polar(7, 0)), inside(ring, polar(7, 0)));
  const capsule = { type: 'capsule', x0: 0, z0: 0, x1: 0, z1: -10, r: 1.7 };
  for (const [x, z, want] of [[1.69, -5, true], [1.71, -5, false], [0, 1.69, true], [0, 1.71, false], [0, -11.69, true], [0, -11.71, false], [1.5, -11.5, false]]) assert.equal(inside(capsule, { x, z }), want, `capsule ${x},${z}`);
});

test('G2：巨像不出半徑 30 m；碾撞位移 ≤ 10 m、背對目標、0.8 秒走完', () => {
  const d = createDriver({ rng: () => 0.99, dt: 1 / 60 });      // P1 第一招固定碾撞
  let start = null; const moved = [];
  d.onStep = s => {
    assert.ok(Math.hypot(s.boss.x, s.boss.z) <= 30 + 1e-6, `${s.boss.x},${s.boss.z}`);
    if (s.boss.move?.id === 'gear_back_grind') {
      start ??= { x: s.boss.x, z: s.boss.z };
      moved.push(Math.hypot(s.boss.x - start.x, s.boss.z - start.z));
    } else start = null;
  };
  d.set('tank', { x: 0, z: 44 });                                // 站到劍環外，把巨像引到場邊
  d.run(48);
  d.set('tank', { x: 40, z: 10 });
  d.run(96);
  assert.ok(Math.max(...moved) <= 10 + 1e-6 && Math.max(...moved) > 9.9, `${Math.max(...moved)}`);
  // 碾撞的走道朝向目標：站在正前方 4 m 的人會被撞到
  const e = createDriver({ rng: () => 0.99 });
  e.run(17);
  const hits = e.events.filter(v => v.type === 'strike' && v.move === 'gear_back_grind');
  assert.equal(hits.length, 2);
  assert.ok(Math.abs(hits[1].at - hits[0].at - 0.8) < 1e-6);
  assert.deepEqual(hits.map(h => h.hits[0].inside), [['tank'], []], '同一人只算一次');
  assert.equal(hits[0].hits[0].flags.weaponWearX2, true);
  // 同一場重跑，停在第一段命中、第二段命中、收招途中各看一次
  const f = createDriver({ rng: () => 0.99 }), tank = f.players[0];
  const at = t => { f.run(t); return { ...f.state.boss }; };
  const from = at(hits[0].at), to = at(hits[1].at), rest = at(hits[1].at + 0.5);
  const gone = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(from.fx * (tank.x - from.x) + from.fz * (tank.z - from.z) < 0, '背對目標');
  assert.ok(Math.abs(gone(from, to) - 10) < 1e-6, `0.8 秒走完 10 m：${gone(from, to)}`);
  assert.ok(gone(to, rest) < 1e-6, '收招時不再移動');
  // 背向場邊時，走道裁到半徑 30 m
  const move = DEFAULTS.MOVES.gear_back_grind, lane = yaw => { const c = placeShape(move.zones[0].shape, { x: 0, z: 25, yaw }, move, DEFAULTS); return Math.hypot(c.x1 - c.x0, c.z1 - c.z0); };
  assert.ok(Math.abs(lane(Math.PI) - 5) < 1e-9 && Math.abs(lane(0) - 10) < 1e-9);
});

test('轉向跨過 ±180 度時走近的那一邊', () => {
  const step = rad(5), deg = v => ((v / Math.PI * 180) % 360 + 360) % 360;
  assert.ok(Math.abs(deg(turnToward(rad(170), rad(-170), step)) - 175) < 1e-9);
  assert.ok(Math.abs(deg(turnToward(rad(-170), rad(170), step)) - 185) < 1e-9);
  assert.equal(turnToward(rad(178), rad(-179), step), rad(-179));
});

test('G3：咬合點判定（距離從咬合點量起）', () => {
  const tryAt = place => {
    const d = createDriver();
    d.giveSword('mule', 0);
    d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
    d.run(30);                                                    // 半拍落斧剛嵌地
    const b = d.state.boss, p = place(b);
    d.set('mule', p);
    d.act({ type: 'insert_start', playerId: 'mule' });
    d.run(30.9);
    const f = d.events.find(e => e.type === 'insert_fail');
    return d.events.some(e => e.type === 'insert_ok') ? 'ok' : f.reason;
  };
  const along = k => b => ({ x: b.x - b.fx * k, z: b.z - b.fz * k });
  assert.equal(tryAt(along(2.0)), 'ok');                          // 巨像正後方 2.0 m
  assert.equal(tryAt(along(1.2 + 2.0)), 'ok');                    // 咬合點後方 2.0 m
  assert.equal(tryAt(along(1.2 + 3.0)), 'out_of_range');          // 咬合點後方 3.0 m
  assert.equal(tryAt(along(-1.0)), 'out_of_range');               // 正前方：離咬合點 2.2 m，但在巨像前側
  assert.equal(tryAt(b => ({ x: b.x - b.fx * 1.2 + b.fz * 2.4, z: b.z - b.fz * 1.2 - b.fx * 2.4 })), 'ok');
});
