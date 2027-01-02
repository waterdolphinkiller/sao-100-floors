// node --test "docs/demos/floor-090/tests/*.test.mjs"
// 劍環、卡齒、上發條：規格 §2.12 W1–W10 與 §2.11 相關邊界。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDriver } from '../gameplay/kronos/timeline.mjs';
import { DEFAULTS as C } from '../gameplay/kronos/constants.js';

const HP = 21_500_000;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);
const of = (d, type) => d.events.filter(e => e.type === type);
const last = (d, type) => of(d, type).at(-1);
const sword = (d, id) => d.state.swords.find(s => s.id === id);

/** P2：H = 24 轉場，第一記半拍 30；mule（與更多拔劍手）先各拿一柄。 */
function p2({ party = 2, carriers = ['mule'], ...opts } = {}) {
  const d = createDriver({ party, ...opts });
  carriers.forEach((id, i) => d.giveSword(id, i));
  assert.ok(d.state.megaT < 13);
  d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
  return d;
}
/** P3：半拍嵌地 43.0 結束後進 P3，走回中央，windStart = 54。 */
function p3(opts) {
  const d = p2(opts);
  d.at(41.9, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  d.run(54);
  assert.equal(d.state.boss.state, 'WINDING');
  assert.equal(d.state.p3.windStart, 54);
  return d;
}

test('劍環：24 柄，格號、角度、半徑與實機同一條公式', () => {
  const slots = [3, 6, 8, 11, 13, 16, 18, 21, 23, 26, 28, 31, 33, 36, 38, 41, 43, 46, 48, 51, 53, 56, 58, 61];
  const { swords } = createDriver().state;
  assert.deepEqual(swords.map(s => s.slot), slots);
  for (const s of swords) {
    const ang = s.slot / 64 * Math.PI * 2, r = 34 + ((s.slot % 3) - 1) * 1.8;
    near(s.angleDeg, s.slot * 5.625); near(s.x, Math.sin(ang) * r); near(s.z, Math.cos(ang) * r);
    assert.ok(Math.cos(ang) <= 0.96, '避開南門缺口');
  }
});

test('W1：任何時刻劍總數 24；spent 不會變回別的狀態', () => {
  const d = p3({ party: 3, carriers: ['mule', 'mule2'] });
  const spent = new Set();
  d.onStep = s => {
    assert.equal(s.swords.length, 24);
    for (const w of s.swords) {
      assert.ok(['ring', 'carried', 'dropped', 'lodged', 'spent'].includes(w.state));
      if (spent.has(w.id)) assert.equal(w.state, 'spent');
      if (w.state === 'spent') spent.add(w.id);
    }
  };
  for (const id of ['mule', 'mule2']) { d.placeBehind(id); d.act({ type: 'insert_start', playerId: id }); d.run(d.state.megaT + 0.85); }
  assert.equal(d.state.gear.lodged, 2);
  assert.deepEqual(of(d, 'insert_ok').map(e => e.lodged), [1, 2]);
  assert.equal(d.state.swordsLeft, 22);
  d.run(80);
  assert.equal(spent.size, 2);
});

test('W2：slot_closed、transition、not_jammable 都不消耗劍', () => {
  const d = p2();
  const tryInsert = () => { d.placeBehind('mule'); d.act({ type: 'insert_start', playerId: 'mule' }); const id = d.state.swords.find(s => s.by === 'mule').id; assert.equal(sword(d, id).state, 'carried'); return last(d, 'insert_fail').reason; };
  d.run(12.5); assert.equal(tryInsert(), 'slot_closed');
  d.run(24.5); assert.equal(tryInsert(), 'transition');
  d.run(27.2); assert.equal(d.state.gear.slotOpen, true); assert.equal(tryInsert(), 'transition');
  d.run(29.5); assert.equal(tryInsert(), 'transition');
  d.run(31.5); assert.equal(tryInsert(), 'not_jammable');                   // P2 前搖中
  d.at(41.9, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  d.run(44); assert.equal(d.state.boss.state, 'TRANSITION_P3'); assert.equal(tryInsert(), 'transition');
  d.run(66.2); assert.equal(d.state.boss.state, 'FULL_SWING'); assert.equal(tryInsert(), 'not_jammable');
  d.run(69); assert.equal(tryInsert(), 'not_jammable');
  assert.equal(d.state.swordsLeft, 24);
});

test('插劍失敗的其他原因：no_sword、busy、dead、out_of_range、取消', () => {
  const d = p2({ party: 3 });
  d.run(30);
  d.placeBehind('mule'); d.placeBehind('mule2');
  d.act({ type: 'insert_start', playerId: 'mule2' }); assert.equal(last(d, 'insert_fail').reason, 'no_sword');
  const e = p2({ party: 3, carriers: ['mule', 'mule2'] });
  e.run(30); e.placeBehind('mule'); e.placeBehind('mule2');
  e.act({ type: 'insert_start', playerId: 'mule' }); e.act({ type: 'insert_start', playerId: 'mule2' });
  assert.equal(last(e, 'insert_fail').reason, 'busy');
  e.act({ type: 'insert_cancel', playerId: 'mule' }); assert.equal(last(e, 'insert_fail').reason, 'cancelled');
  e.act({ type: 'insert_start', playerId: 'mule2' }); e.run(30.1);
  e.set('mule2', { x: 25, z: 25 }); e.run(30.15);
  assert.equal(last(e, 'insert_fail').reason, 'out_of_range');
  e.set('mule', { alive: false }); e.act({ type: 'insert_start', playerId: 'mule' });
  assert.equal(last(e, 'insert_fail').reason, 'dead');
  assert.equal(of(e, 'insert_ok').length, 0);
  assert.equal(e.state.swordsLeft, 24);
});

test('W3：P2 同一週期第二次回 cycle_limit，跨到下一週期可以再卡', () => {
  const d = p2({ party: 3, carriers: ['mule', 'mule2'] });
  d.run(30); d.placeBehind('mule'); d.act({ type: 'insert_start', playerId: 'mule' });
  d.run(39);                                       // 停擺 30.8–34.8；絞刃 35.0–40.2，硬直 38.85 起
  assert.equal(d.state.boss.state, 'STAGGER');
  d.placeBehind('mule2'); d.act({ type: 'insert_start', playerId: 'mule2' });
  assert.equal(last(d, 'insert_fail').reason, 'cycle_limit');
  assert.equal(d.state.swords.find(s => s.by === 'mule2').state, 'carried');
  d.run(42); assert.equal(d.state.boss.state, 'EMBEDDED');
  d.placeBehind('mule2'); d.act({ type: 'insert_start', playerId: 'mule2' });
  d.run(43);
  assert.equal(of(d, 'seized_start').length, 2);
  assert.equal(d.state.swordsLeft, 22);
});

test('W4：跨出窗口回 window_closed；恰好在最後一刻完成則成功', () => {
  for (const [start, ok] of [[30.2, true], [30.21, false], [30.3, false]]) {
    const d = p2();
    d.run(30); d.placeBehind('mule');
    d.at(start, { type: 'insert_start', playerId: 'mule' });
    d.run(31.5);
    if (ok) { near(of(d, 'insert_ok')[0].at, 31.0); assert.equal(of(d, 'insert_fail').length, 0); }
    else {
      assert.equal(of(d, 'insert_ok').length, 0);
      assert.equal(last(d, 'insert_fail').reason, 'window_closed'); near(last(d, 'insert_fail').at, 31.0);
      assert.equal(d.state.swords.find(s => s.by === 'mule').state, 'carried');
    }
  }
});

test('W5：插滿當下反噬、斷 3 齒且不含零點齒；未插滿則劍斷、全擺照常', () => {
  const full = p3({ party: 2, carriers: ['tank', 'mule'] });
  for (const id of ['tank', 'mule']) { full.placeBehind(id); full.act({ type: 'insert_start', playerId: id }); full.run(full.state.megaT + 0.85); }
  assert.equal(of(full, 'backlash').length, 1);
  near(of(full, 'backlash')[0].at, of(full, 'insert_ok')[1].at);
  assert.deepEqual(of(full, 'backlash')[0].teeth, [12, 11, 13]);
  assert.deepEqual(full.state.gear.brokenTeeth, [12, 11, 13]);
  assert.equal(full.state.boss.state, 'BACKLASH');
  assert.equal(full.state.damageTakenMult, 1.3);
  assert.equal(full.state.gear.outerRate, 0);
  const end = of(full, 'backlash')[0].at + 6.0;
  full.run(end - 0.01); assert.equal(full.state.boss.state, 'BACKLASH');
  full.run(end + 0.01); assert.notEqual(full.state.boss.state, 'BACKLASH');
  full.run(77);
  assert.equal(of(full, 'full_swing_release').length, 0);
  const part = p3({ party: 2 });
  part.placeBehind('mule'); part.act({ type: 'insert_start', playerId: 'mule' });
  part.run(77);
  assert.equal(of(part, 'backlash').length, 0);
  assert.equal(of(part, 'swords_snapped')[0].count, 1);
  near(of(part, 'swords_snapped')[0].at, 66); near(of(part, 'full_swing_release')[0].at, 66);
  assert.equal(part.state.swords.filter(s => s.state === 'spent').length, 1);
  const hits = of(part, 'strike').filter(e => e.move === 'full_swing');
  assert.deepEqual(hits.map(h => Math.round((h.at - 66) * 1e6) / 1e6), [0.5, 1.5]);
  assert.deepEqual(hits[0].hits.map(h => [h.shape.type, h.dmgPct]), [['circle', [58, 74]], ['ring', [8, 12]]]);
});

test('W6：jamsNeeded 依開戰人數', () => {
  for (const [n, want] of [[1, 1], [2, 2], [3, 3], [8, 3], [48, 3]]) {
    const d = createDriver({ party: n });
    d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
    d.at(41.9, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
    d.run(54);
    assert.equal(d.state.p3.jamsNeeded, want, `${n} 人`);
  }
});

/** 獨行者每次上發條都反噬 count 次。 */
function soloBacklash(count) {
  const d = p3({ party: 1, carriers: ['tank'] });
  let wind = 54, next = 1;
  for (let i = 0; i < count; i++) {
    d.run(wind + 1); d.placeBehind('tank'); d.act({ type: 'insert_start', playerId: 'tank' });
    d.run(wind + 2);
    assert.equal(of(d, 'backlash').length, i + 1);
    if (next < 24) d.giveSword('tank', next++);
    wind += 24;
  }
  return { d, wind };
}

test('W7／W8：24 次反噬用光劍、斷到只剩零點齒，之後上發條仍照常全擺', () => {
  const { d, wind } = soloBacklash(24);
  assert.equal(d.state.gear.brokenTeeth.length, 23);
  assert.ok(!d.state.gear.brokenTeeth.includes(0));
  assert.equal(d.state.swordsLeft, 0);
  assert.deepEqual(of(d, 'backlash').map(e => e.teeth.length), [3, 3, 3, 3, 3, 3, 3, 2, ...Array(16).fill(0)]);
  const s = d.state.swords[0]; d.set('tank', { x: s.x, z: s.z });
  d.act({ type: 'pull_start', playerId: 'tank', swordId: s.id });
  assert.equal(last(d, 'pull_fail').reason, 'not_in_ring');
  const from = d.state.megaT;
  d.run(wind + 48);
  assert.equal(of(d, 'full_swing_release').filter(e => e.at > from).length, 2);
  // 缺齒不發聲：只剩零點齒會響
  for (const type of ['tick', 'ratchet']) {
    const heard = of(d, type).filter(e => e.at > from);
    assert.ok(heard.length > 0 && heard.every(e => e.tooth === 0), `${type} ${heard.map(e => e.tooth)}`);
  }
});

test('W8：連續 8 次反噬後缺 23 齒；缺齒不發 tick', () => {
  const { d } = soloBacklash(8);
  assert.equal(d.state.gear.brokenTeeth.length, 23);
  const e = soloBacklash(1).d;
  const from = e.state.megaT;
  e.run(from + 30);
  const teeth = new Set(e.events.filter(v => ['tick', 'ratchet'].includes(v.type) && v.at > from).map(v => v.tooth));
  for (const t of [11, 12, 13]) assert.ok(!teeth.has(t));
  for (const t of [10, 14]) assert.ok(teeth.has(t));
});

test('W9：持劍者死亡，劍掉在原地，別人撿起來完成插劍', () => {
  const d = p2({ party: 3 });
  const id = d.state.swords.find(s => s.by === 'mule').id;
  d.run(28); d.set('mule', { x: 12, z: -9 }); d.run(28.1);
  d.set('mule', { alive: false }); d.run(28.2);
  assert.equal(sword(d, id).state, 'dropped'); near(sword(d, id).x, 12); near(sword(d, id).z, -9);
  d.set('mule2', { x: 15, z: -9 }); d.act({ type: 'pickup', playerId: 'mule2', swordId: id });
  assert.equal(sword(d, id).state, 'dropped', '3.0 m 太遠');
  d.set('mule2', { x: 13.9, z: -9 }); d.act({ type: 'pickup', playerId: 'mule2', swordId: id });
  assert.equal(sword(d, id).by, 'mule2');
  d.run(30); d.placeBehind('mule2'); d.act({ type: 'insert_start', playerId: 'mule2' });
  d.run(31);
  assert.equal(of(d, 'insert_ok')[0].swordId, id);
  assert.equal(of(d, 'insert_ok')[0].playerId, 'mule2');
  // 主動放下
  const e = p2(); e.set('mule', { x: 5, z: 5 }); e.act({ type: 'drop_sword', playerId: 'mule' });
  assert.equal(e.state.swords.filter(s => s.state === 'dropped').length, 1);
  assert.equal(e.state.swordsLeft, 24);
});

test('W10：拔劍中位移 0.6 m 取消、0.4 m 不取消；1.0 秒完成；一人一柄', () => {
  const pull = move => {
    const d = createDriver();
    const s = d.state.swords[4], r = Math.hypot(s.x, s.z), t = [-s.z / r, s.x / r];
    d.set('mule', { x: s.x, z: s.z });
    d.act({ type: 'pull_start', playerId: 'mule', swordId: s.id });
    d.run(0.5); d.set('mule', { x: s.x + t[0] * move, z: s.z + t[1] * move });
    d.run(1.2);
    return d;
  };
  const ok = pull(0.4), bad = pull(0.6);
  near(of(ok, 'pull_ok')[0].at, 1.0);
  assert.equal(of(bad, 'pull_ok').length, 0);
  assert.equal(of(bad, 'pull_fail')[0].reason, 'moved');
  assert.equal(bad.state.swords[4].state, 'ring');
  const other = ok.state.swords[5];
  ok.set('mule', { x: other.x, z: other.z });
  ok.act({ type: 'pull_start', playerId: 'mule', swordId: other.id });
  assert.equal(last(ok, 'pull_fail').reason, 'hands_full');
  const far = createDriver();
  far.act({ type: 'pull_start', playerId: 'tank', swordId: 0 });
  assert.equal(last(far, 'pull_fail').reason, 'out_of_range');
  const cancel = createDriver(), c = cancel.state.swords[0];
  cancel.set('mule', { x: c.x, z: c.z }); cancel.act({ type: 'pull_start', playerId: 'mule', swordId: c.id });
  cancel.run(0.5); cancel.act({ type: 'pull_cancel', playerId: 'mule' });
  assert.equal(last(cancel, 'pull_fail').reason, 'cancelled');
});

test('一人一柄：拔劍途中撿劍被退回 busy，拔完只有一柄', () => {
  for (const wait of [0, 0.5, 1.0]) {                             // 同一步、途中、恰好拔完那一刻
    const d = createDriver();
    d.giveSword('mule', 0);
    const s = d.state.swords[4], t0 = d.state.megaT;
    d.set('mule', { x: s.x, z: s.z }); d.step(0); d.act({ type: 'drop_sword', playerId: 'mule' });
    assert.equal(sword(d, 0).state, 'dropped');
    d.set('tank', { x: s.x, z: s.z });
    const act = [{ type: 'pull_start', playerId: 'tank', swordId: 4, at: t0 }, { type: 'pickup', playerId: 'tank', swordId: 0, at: t0 + wait }];
    const r = d.step(1.2, act);
    assert.deepEqual(r.rejected.map(x => x.reason), ['busy'], `wait ${wait}`);
    assert.deepEqual(d.state.swords.filter(w => w.by === 'tank').map(w => w.id), [4]);
    assert.equal(sword(d, 0).state, 'dropped');
    d.act({ type: 'drop_sword', playerId: 'tank' });
    assert.deepEqual(d.act({ type: 'pickup', playerId: 'tank', swordId: 0 }).rejected, [], '放下之後就能撿');
    assert.equal(sword(d, 0).by, 'tank');
  }
});

test('§2.10 核算：獨行者衝刺 10.2 m/s，12 秒內最多插 2 柄（巨像在中央的第一次上發條）', () => {
  const speed = 10.2;                                            // 場景端 player-controller.js 的衝刺速度
  const ring = C.SWORD_RING_RADIUS - C.SWORD_RING_STAGGER;       // 最靠內的一圈，對玩家最有利
  near(Math.min(...createDriver().state.swords.map(s => Math.hypot(s.x, s.z))), ring);
  const leg = (ring - C.PULL_RANGE - (C.MESH_BACK_OFFSET + C.INSERT_RANGE)) / speed;   // 單趟
  const second = C.INSERT_S + leg + C.PULL_S + leg + C.INSERT_S; // 手上先帶一柄
  const third = second + leg + C.PULL_S + leg + C.INSERT_S;
  assert.ok(second <= C.WIND_S && third > C.WIND_S, `${second} ${third}`);
});
