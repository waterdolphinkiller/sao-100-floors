// node --test "docs/demos/floor-090/tests/*.test.mjs"
// 時鐘與齒輪：規格 §2.12 C1–C9。斷言用的數字直接取自規格，不從實作反推。
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../gameplay/kronos/constants.js';
import { gearDeg, latticeDeg, makeResync, nextTick } from '../gameplay/kronos/clock.js';
import { createDriver } from '../gameplay/kronos/timeline.mjs';

const near = (a, b, eps = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} !~ ${b}`);
const circ = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
const of = (d, type, more = {}) => d.events.filter(e => e.type === type && Object.entries(more).every(([k, v]) => e[k] === v));
const HP = 21_500_000;

/** 開戰時刻 0 → H0 = 12；第一次落斧 24；P2 轉場錨點 H = 24，第一記半拍 30。 */
const phase2 = (opts = {}) => {
  const d = createDriver(opts);
  d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
  return d;
};

test('C1：P1 每個巨擺心跳都落斧，當下零點齒在正上方', () => {
  const d = createDriver();
  for (let beat = 24; beat <= 72; beat += 12) {
    d.run(beat);
    const s = of(d, 'strike', { move: 'hour_drop' }).at(-1);
    near(s.at, beat);
    assert.ok(circ(d.state.gear.outerDeg, 0) < 1e-6, `outerDeg ${d.state.gear.outerDeg}`);
  }
  assert.equal(of(d, 'strike', { move: 'hour_drop' }).length, 5);
  near(of(d, 'gear_start')[0].at, 12);
});

test('C2：格線上相鄰 tick 0.5 秒；安靜期內沒有 tick', () => {
  const d = createDriver();
  d.run(60);
  const hours = [24, 36, 48, 60];
  const ticks = of(d, 'tick').map(e => e.at);
  assert.equal(ticks.length, 48 * 2 - 4 * 4);            // 12–60 秒每 0.5 秒一齒，每個整點少 3 齒加整點那一下
  for (const h of hours) assert.equal(ticks.filter(t => t >= h - 1.5 - 1e-6 && t < h + 1e-6).length, 0, `h=${h}`);
  for (let i = 1; i < ticks.length; i++) {
    const gap = ticks[i] - ticks[i - 1];
    const crossesHour = hours.some(h => ticks[i - 1] < h && ticks[i] > h);
    near(gap, crossesHour ? 2.5 : 0.5);          // h-2.0 → h+0.5
  }
});

test('C3：不同 dt 切法的事件序列相同（含三個階段、卡齒、反噬、死亡）', () => {
  const script = dt => {
    const d = createDriver({ dt, party: 1 });
    d.giveSword('tank', 0);
    d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
    d.run(30); d.placeBehind('tank');
    d.at(30.1, { type: 'insert_start', playerId: 'tank' });
    d.run(36);
    d.giveSword('tank', 1);
    d.at(47.3, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
    const start = Math.round(d.until(e => e.type === 'wind_start', 90).at);
    d.run(start + 1); d.placeBehind('tank');
    d.at(start + 1.37, { type: 'insert_start', playerId: 'tank' });
    d.at(start + 40.21, { type: 'damage', playerId: 'tank', amount: HP });
    d.run(start + 65);
    return d;
  };
  const runs = [0.05, 1 / 60, 0.0073].map(script);
  const types = new Set(runs[0].events.map(e => e.type));
  for (const need of ['seized_start', 'resync_end', 'backlash', 'finale_align']) assert.ok(types.has(need), need);
  for (const r of runs.slice(1)) {
    assert.deepEqual(r.events.map(e => e.type), runs[0].events.map(e => e.type));
    r.events.forEach((e, i) => near(e.at, runs[0].events[i].at, 1e-6, e.type));
  }
});

test('C4：外輪不瞬移（每步 ≤ 720·dt），涵蓋所有換段', () => {
  const d = phase2({ dt: 1 / 60 });
  const modes = new Set();
  let prev = null, inner = null, prevT = 0;
  d.onStep = s => {
    modes.add(s.gear.mode);
    if (prev !== null) assert.ok(circ(s.gear.outerDeg, prev) <= 720 * (s.megaT - prevT) + 1e-6, `t=${s.megaT} ${prev}→${s.gear.outerDeg} ${s.gear.mode}`);
    if (inner !== null) assert.ok(circ(s.gear.innerDeg, inner) <= 1080 * (s.megaT - prevT) + 1e-6, `內輪 t=${s.megaT}`);
    if (['lattice', 'release'].includes(s.gear.mode)) assert.ok(s.gear.innerRate * s.gear.outerRate <= 0, '平常與放開時兩輪反向');
    inner = s.gear.innerDeg; prev = s.gear.outerDeg; prevT = s.megaT;
  };
  d.giveSword('mule', 0);
  d.run(30); d.placeBehind('mule');
  d.at(30.1, { type: 'insert_start', playerId: 'mule' });
  d.run(47);
  d.at(47.3, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  d.run(110);
  d.at(110.2, { type: 'damage', playerId: 'tank', amount: HP });
  d.run(135);
  assert.deepEqual([...modes].sort(), ['coast', 'frozen', 'lattice', 'release', 'resync', 'winding']);
  assert.equal(d.state.status, 'dead');
});

test('C5：P2 轉場時刻與角度', () => {
  const d = phase2();
  const H = 24;
  d.run(H);
  near(of(d, 'transition_start', { to: 2 })[0].at, H);
  d.run(H + 2.5); near(d.state.gear.outerDeg, 75);
  assert.equal(of(d, 'tick').filter(e => e.at > H + 1e-6 && e.at <= H + 2.5 + 1e-6).length, 5);
  d.run(H + 3.5); near(d.state.gear.outerDeg, 75);
  near(of(d, 'gear_halt')[0].at, H + 2.5);
  near(of(d, 'slot_open')[0].at, H + 3.0);
  near(of(d, 'gear_reverse')[0].at, H + 3.5);
  near(of(d, 'phase_change', { to: 2 })[0].at, H + 3.5);
  d.run(H + 6);
  near(of(d, 'hush_start').find(e => e.at > H + 1e-6).at, H + 4.5);
  near(of(d, 'telegraph_start', { move: 'half_drop' })[0].at, H + 5.05);
  near(of(d, 'strike', { move: 'half_drop' })[0].at, H + 6.0);
  assert.ok(circ(d.state.gear.outerDeg, 0) < 1e-6);
  d.run(H + 60);
  const drops = of(d, 'strike', { move: 'half_drop' });
  assert.equal(drops.length, 5);
  for (const s of drops) near(s.at % 12, 6);
  assert.equal(of(d, 'strike', { move: 'hour_drop' }).filter(e => e.at > H + 1).length, 0);
});

test('C6：停擺後落後 120 度，追拍 4.0 秒，擒縱聲每 0.25 秒', () => {
  const d = phase2({ dt: 1 / 60 });
  d.giveSword('mule', 0);
  d.run(30); d.placeBehind('mule');
  d.at(30.1, { type: 'insert_start', playerId: 'mule' });
  d.run(30.9);
  near(of(d, 'seized_start')[0].at, 30.9);
  d.run(34.9);
  near(of(d, 'seized_end')[0].at, 34.9);
  near(d.state.gear.lagDeg, 120);
  let last = Infinity;
  d.onStep = s => { if (s.megaT < 38.9 - 1e-6) { assert.ok(s.gear.lagDeg < last, `${s.megaT}`); assert.equal(s.gear.inSync, false); last = s.gear.lagDeg; } };
  d.run(38.95);
  near(of(d, 'resync_start')[0].at, 34.9);
  near(of(d, 'resync_end')[0].at, 38.9);
  assert.equal(d.state.gear.inSync, true);
  const ticks = of(d, 'tick').map(e => e.at).filter(t => t > 34.9 && t < 38.9 + 1e-6);
  assert.equal(ticks.length, 16);                 // 4.0 秒 ÷ 0.25 秒
  for (let i = 1; i < ticks.length; i++) near(ticks[i] - ticks[i - 1], 0.25);
});

for (const [deg0, enterP3, start] of [[0, 42, 54], [200, 35 + 1 / 3, 42]]) {
  test(`C7：上發條 deg0=${deg0}，總轉角 −(1440+deg0)，棘爪聲由疏到密`, () => {
    const d = phase2({ dt: 1 / 60 });
    d.run(30.5);
    d.setAll({ alive: false });                 // 沒有目標，巨像停在 IDLE，好讓急停落在指定角度
    d.at(enterP3, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
    d.run(start);
    near(of(d, 'wind_start')[0].at, start);
    near(of(d, 'wind_start')[0].windStart, start);
    assert.ok(circ(d.state.gear.outerDeg, deg0) < 1e-6, `${d.state.gear.outerDeg}`);
    let total = 0, prev = d.state.gear.outerDeg;
    d.onStep = s => { total += ((s.gear.outerDeg - prev + 540) % 360) - 180; prev = s.gear.outerDeg; };
    d.run(start + 12);
    // run() 會多走 2e-9 秒，此刻外輪已以 720 度／秒放開，所以容許 720 × 2e-9 ≈ 1.5e-6 度
    near(total, -(1440 + deg0), 5e-6);
    assert.ok(circ(d.state.gear.outerDeg, 0) < 5e-6);
    const r = of(d, 'ratchet').map(e => e.at);
    assert.ok(r.length > 60);
    for (let i = 2; i < r.length; i++) assert.ok(r[i] - r[i - 1] < r[i - 1] - r[i - 2], `ratchet ${i}`);
    assert.equal(r.filter(t => t >= start + 10.2 - 1e-6).length, 0);
    near(of(d, 'hush_start', { reason: 'wind' })[0].at, start + 10.2);
    assert.equal(of(d, 'tick').filter(e => e.at > start - 1e-6 && e.at < start + 12 + 1e-6).length, 0);
  });
}

test('C8：終局對齊巨擺心跳，零點齒停在正上方', () => {
  for (const deathAt of [26.13, 37.9, 51.0]) {
    const d = createDriver();
    d.at(deathAt, { type: 'damage', playerId: 'tank', amount: HP * 2 });
    const f = d.until(e => e.type === 'finale_align', deathAt + 20);
    near(of(d, 'death')[0].at, deathAt);
    const wait = f.at - deathAt;
    assert.ok(wait >= 6 - 1e-6 && wait < 18, `${wait}`);
    near(f.at / 12, Math.round(f.at / 12));
    assert.ok(circ(d.state.gear.outerDeg, 0) < 1e-6);
    near(d.state.gear.outerRate, 0);
    assert.equal(d.state.status, 'dead');
    const n = d.events.length;
    d.run(d.state.megaT + 30);
    assert.equal(d.events.length, n, 'DEAD 之後不再有事件');
  }
});

test('C9：落後超過 240 度時原地等格線繞過來', () => {
  // 單元：用 latticeDeg 造出 lag = 300
  const t0 = 100, L = latticeDeg(2, t0, DEFAULTS);
  const seg = makeResync((L + 300) % 360, t0, 2, DEFAULTS);
  near(seg.end, t0 + (360 - 300) / 30);
  near(gearDeg(seg, seg.end, DEFAULTS), latticeDeg(2, seg.end, DEFAULTS));
  assert.equal(nextTick(seg, 0, DEFAULTS), null);
  near(makeResync((L + 240) % 360, t0, 2, DEFAULTS).end, t0 + 8);      // 恰好 240 走追拍
  // 整合：從 0 度上發條，獨行者在 windStart+4.0 反噬 → 停在 40 度；6 秒後格線在 60 度，落後 340 度
  const d = phase2({ party: 1 });
  d.giveSword('tank', 0);
  d.run(31);
  d.setAll({ alive: false });
  d.at(42, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  d.run(54);
  d.setAll({ alive: true });
  assert.equal(d.state.boss.state, 'WINDING');
  d.pickUpOwn('tank', 0);                        // 死亡時劍掉在原地，撿回來
  d.placeBehind('tank');
  d.at(57.2, { type: 'insert_start', playerId: 'tank' });
  d.run(58);
  near(of(d, 'backlash')[0].at, 58);
  near(d.state.gear.outerDeg, 40);
  d.run(64);
  near(d.state.gear.lagDeg, 340);
  d.run(70);
  near(of(d, 'resync_start').at(-1).at, 64);
  near(of(d, 'resync_end').at(-1).at, 64 + 20 / 30);
});
