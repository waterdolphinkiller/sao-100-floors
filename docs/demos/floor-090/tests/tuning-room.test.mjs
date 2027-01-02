// node --test "docs/demos/floor-090/tests/*.test.mjs"
// 零度調音室：規格 §3.3 T1–T12。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTuningRoom, loadTuningRoom } from '../gameplay/tuning-room/index.js';
import { mulberry32 } from '../gameplay/kronos/timeline.mjs';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);
const DELAY = 0.08;                                              // 心跳傳到夾層的延遲
const PILLARS = [19, 38, 57, 76, 114, 152];
const SOLUTION = [[114, 2.0], [76, 4.0], [38, 6.0]];
/** 第 cycle 個週期、心跳後 tau 秒的 megaT。 */
const T = (tau, cycle = 0) => cycle * 12 + DELAY + tau;
/** 從週期開頭起，照 [hz, tau] 敲完再等到週期結束；回傳事件。 */
function play(room, hits, cycle = 0) {
  const events = room.update(T(0, cycle));
  const results = [...hits].sort((a, b) => a[1] - b[1]).map(([hz, tau]) => { const r = room.strike(hz, T(tau, cycle)); events.push(...room.update(T(tau, cycle))); return r; });
  events.push(...room.update(T(11.99, cycle)));
  return { events, results };
}
const types = events => events.map(e => e.type);

test('T1：114@2.0、76@4.0、38@6.0（各容許 0.25 秒）解開；安靜 4.0 秒後 solved', () => {
  for (const off of [[0, 0, 0], [0.25, 0.25, 0.25], [-0.25, -0.25, -0.25], [0.2, -0.13, 0.25]]) {
    const room = createTuningRoom();
    const { events, results } = play(room, SOLUTION.map(([hz, t], i) => [hz, t + off[i]]));
    assert.deepEqual(results.map(r => [r.ok, r.result, r.counted, r.frost, r.wear]), Array(3).fill([true, 'matched', true, 0, 0]));
    results.forEach((r, i) => near(r.errorS, off[i]));
    const quiet = events.find(e => e.type === 'quiet_start'), solved = events.find(e => e.type === 'solved');
    near(quiet.at, T(6 + off[2])); near(solved.at, quiet.at + 4.0);
    assert.ok(solved.at - DELAY <= 10.25 + 1e-9, '早於下一聲心跳');
    assert.deepEqual(room.result(), { done: true, status: 'solved', fails: 0, skipped: false });
  }
});

/** 規格的判準，與實作無關：恰三下、三根餘音柱各一下、各在容許區間內。 */
const shouldSolve = hits => hits.length === 3 && SOLUTION.every(([hz, t]) => hits.some(([h, tau]) => h === hz && Math.abs(tau - t) <= 0.25 + 1e-9));
test('T2：解只有一組（5,000 組隨機序列＋三柱 0.25 秒格點窮舉）', () => {
  const rng = mulberry32(90);
  let solved = 0;
  for (let i = 0; i < 5000; i++) {
    // 每五組有一組從正解附近取樣，否則隨機幾乎碰不到解，測不出「該解開卻沒解開」
    const hits = i % 5 === 0
      ? [...SOLUTION.map(([hz, t]) => [hz, t + (rng() - 0.5) * 0.8]), ...(rng() < 0.3 ? [[PILLARS[Math.floor(rng() * 6)], rng() * 11.9]] : [])]
      : Array.from({ length: 1 + Math.floor(rng() * 5) }, () => [PILLARS[Math.floor(rng() * 6)], rng() * 11.9]);
    const late = hits.length === 4 && shouldSolve(hits.slice(0, 3)) && hits[3][1] > Math.max(...hits.slice(0, 3).map(h => h[1])) + 4;   // 已經解開才敲的第四下
    const room = createTuningRoom(); play(room, hits);
    assert.equal(room.result().done, shouldSolve(hits) || late, JSON.stringify(hits));
    solved += room.result().done;
  }
  assert.ok(solved > 100, `${solved}`);
  let combos = 0;
  for (let a = 0; a < 48; a++) for (let b = 0; b < 48; b++) for (let c = 0; c < 48; c++) {
    const hits = [[114, a / 4], [76, b / 4], [38, c / 4]];
    const room = createTuningRoom(), order = [...hits].sort((p, q) => p[1] - q[1]);
    room.update(T(0));
    for (const [hz, tau] of order) room.strike(hz, T(tau));
    room.update(T(11.99));
    if (room.result().done) combos++;
    assert.equal(room.result().done, shouldSolve(hits), JSON.stringify(hits));
  }
  assert.equal(combos, 27);                                       // 每根 3 個格點（−0.25、0、+0.25）
});

test('T3：三個餘音在對的時刻強度恰為 1', () => {
  const room = createTuningRoom();
  room.update(T(0));
  assert.deepEqual(room.state.partials.map(p => [p.hz, p.amp]), [[38, 8], [76, 4], [114, 2]]);
  for (const [hz, t] of SOLUTION) { room.update(T(t)); near(room.state.partials.find(p => p.hz === hz).amp, 1, 1e-12); }
});

test('T4：亂敲 10 個週期後，下一個週期照正解仍能解開', () => {
  const rng = mulberry32(4), room = createTuningRoom();
  for (let c = 0; c < 10; c++) play(room, Array.from({ length: 6 }, () => [PILLARS[Math.floor(rng() * 6)], rng() * 11.9]), c);
  assert.equal(room.result().fails, 10);
  play(room, SOLUTION, 10);
  assert.equal(room.result().status, 'solved');
});

test('T5：每週期最多記一次失敗；沒敲的週期不記', () => {
  const room = createTuningRoom();
  const { events } = play(room, [[19, 1], [57, 2], [19, 3], [114, 8]]);
  assert.equal(room.state.fails, 1);
  assert.equal(types(events).filter(t => t === 'cycle_spoiled').length, 1);
  play(room, [], 1); play(room, [], 2);
  assert.equal(room.state.fails, 1);
  assert.equal(room.state.spoiled, false, '下一聲心跳重新開始');
  play(room, [[152, 0.5]], 3);
  assert.equal(room.state.fails, 2);
});

test('T6：38 Hz 的容許區間包含 P2 整點（心跳後第 6.0 秒）', () => {
  for (const megaT of [6.0, 6.08, 18.0]) {
    const room = createTuningRoom(); room.update(0.08);
    const r = room.strike(38, megaT);
    assert.equal(r.result, 'matched'); near(r.errorS, megaT % 12 - 6.08);
  }
});

test('T7：安靜期內再敲 → broke_silence，這個週期不解開', () => {
  for (const hz of PILLARS) {
    const room = createTuningRoom(), { events, results } = play(room, [...SOLUTION, [hz, 9.0]]);
    assert.equal(results[3].result, 'broke_silence'); assert.equal(results[3].frost, 3); assert.equal(results[3].wear, 1); assert.equal(results[3].counted, false);
    assert.equal(room.result().done, false); assert.equal(room.state.fails, 1); assert.equal(room.state.quietSince, null);
    assert.ok(!types(events).includes('solved'));
  }
});

test('T8：解開後 strike 回 finished，update 不再發事件', () => {
  const room = createTuningRoom(); play(room, SOLUTION);
  assert.deepEqual(room.strike(38, T(11.995)), { ok: false, reason: 'finished' });
  assert.deepEqual(room.update(T(50)), []);
  assert.equal(room.state.status, 'solved');
  // 還沒呼叫 update 就敲：時間已過 4 秒安靜，仍算解開，solved 事件不會遺失
  const lazy = createTuningRoom(); lazy.update(T(0)); for (const [hz, t] of SOLUTION) lazy.strike(hz, T(t));
  assert.equal(lazy.strike(19, T(10.5)).reason, 'finished');
  assert.deepEqual(types(lazy.update(T(10.6))), ['quiet_start', 'solved']);
});

test('T9：update 間隔不同，事件序列相同', () => {
  const run = h => {
    const room = createTuningRoom(), events = [], hits = [[19, 1.0, 0], [114, 2.1, 1], [76, 4.0, 1], [114, 2.0, 2], [76, 4.1, 2], [38, 5.9, 2]].map(([hz, t, c]) => [hz, T(t, c)]);
    for (let i = 0; i * h <= 40; i++) {
      while (hits.length && hits[0][1] <= i * h) room.strike(...hits.shift());
      events.push(...room.update(i * h));
    }
    return events;
  };
  const a = run(0.016), b = run(0.5);
  assert.deepEqual(types(a), ['pulse', 'cycle_spoiled', 'pulse', 'pulse', 'quiet_start', 'solved']);
  assert.deepEqual(types(b), types(a));
  a.forEach((e, i) => near(b[i].at, e.at));
  near(a[0].at, 0.08); near(a[2].at, 12.08);
});

test('T10：存讀檔後續玩結果相同；壞資料回 ok:false', () => {
  for (const cut of [1, 2, 3]) {
    const a = createTuningRoom({ hintAfter: 1 }); play(a, [[19, 1]]);
    a.update(T(0, 1)); for (const [hz, t] of SOLUTION.slice(0, cut)) a.strike(hz, T(t, 1));
    const b = loadTuningRoom(JSON.parse(JSON.stringify(a.toJSON())));
    assert.notEqual(b.ok, false); assert.deepEqual(b.state, a.state); assert.equal(b.canHint(), true);
    const finish = room => { const out = SOLUTION.slice(cut).map(([hz, t]) => room.strike(hz, T(t, 1))); return [out, room.update(T(11, 1)), room.state]; };
    assert.deepEqual(finish(b), finish(a));
    assert.equal(b.result().done, true);
  }
  const good = createTuningRoom().toJSON();
  assert.equal(good.v, 1);
  for (const bad of [null, 5, 'x', [], {}, { ...good, v: 2 }, { ...good, type: 'lockpick' }, { ...good, state: null }, { ...good, state: { ...good.state, fails: 'a' } }, { ...good, state: { ...good.state, status: 'won' } }, { ...good, state: { ...good.state, partials: [] } }, { ...good, opts: { tolS: -1 } }]) assert.equal(loadTuningRoom(bad).ok, false, JSON.stringify(bad));
});

test('T11：feel 只在對的柱、對的時刻回 double；銅錘不耗損', () => {
  const room = createTuningRoom(); room.update(T(0));
  for (const hz of PILLARS) for (let tau = 0; tau < 12; tau += 0.1) {
    const sol = SOLUTION.find(s => s[0] === hz);
    if (sol && Math.abs(Math.abs(tau - sol[1]) - 0.25) < 1e-6) continue;
    assert.equal(room.feel(hz, T(tau)), !sol ? 'none' : Math.abs(tau - sol[1]) < 0.25 ? 'double' : 'single', `${hz}@${tau}`);
  }
  assert.deepEqual(room.state.struck, [], 'feel 不算敲');
  for (const [hz, tau] of [[19, 0.5], [114, 1], [114, 2], [38, 11]]) assert.equal(room.strike(hz, T(tau), { tool: 'km_hammer' }).wear, 0);
});

test('T12：錯誤輸入不丟錯', () => {
  const room = createTuningRoom(); room.update(5);
  assert.deepEqual(room.strike(40, 5), { ok: false, reason: 'bad_pillar' });
  assert.deepEqual(room.strike(38, 4.9), { ok: false, reason: 'time_reversed' });
  assert.deepEqual(room.strike(38, NaN), { ok: false, reason: 'bad_time' });
  assert.deepEqual(room.strike(38, 5, { tool: 'spoon' }), { ok: false, reason: 'bad_tool' });
  assert.deepEqual(room.update(1), []);
  assert.deepEqual(room.update(undefined), []);
  assert.deepEqual(room.state.struck, []);
  assert.equal(createTuningRoom({ tolS: 'x' }).reason, 'bad_options');
  assert.equal(createTuningRoom({ nope: 1 }).reason, 'bad_options');
  assert.deepEqual(createTuningRoom({ partials: [{ hz: 38, amp: 8 }, { hz: 38, amp: 4 }] }), { ok: false, reason: 'bad_options' });   // 重複頻率無解
  for (const opts of [null, 'weapon', 5, []]) assert.deepEqual(room.strike(38, 6.08, opts), { ok: false, reason: 'bad_tool' });
  assert.deepEqual(room.state.struck, []);
});

test('離開夾層再回來：只發最新一聲 pulse；安靜期內大跳躍仍算解開；極大的時刻不卡住', () => {
  const room = createTuningRoom(); room.update(T(0)); room.strike(38, T(6)); room.strike(19, T(7));
  const back = room.update(T(3, 1000));
  assert.deepEqual(back.map(e => [e.type, e.cycleIndex]), [['cycle_spoiled', 0], ['pulse', 1000]]); near(back[1].at, T(0, 1000), 1e-6);
  assert.deepEqual([room.state.cycleIndex, room.state.spoiled, room.state.partials.some(p => p.cancelled), room.state.struck.length], [1000, false, false, 0]);
  const quiet = createTuningRoom(); quiet.update(T(0)); for (const [hz, t] of SOLUTION) quiet.strike(hz, T(t));
  assert.deepEqual(types(quiet.update(T(0, 500))), ['quiet_start', 'solved']);
  const far = createTuningRoom(); far.update(1); assert.deepEqual(types(far.update(1e16)), ['pulse']);
  assert.deepEqual(types(createTuningRoom().update(1e17)).filter(t => t !== 'pulse'), []);
});

test('從週期中段進夾層：不補發 pulse，照剩下的時間接著玩', () => {
  const mid = createTuningRoom();
  assert.deepEqual(mid.update(3.08), []); near(mid.state.tau, 3.0);
  assert.equal(mid.strike(76, T(4)).counted, true);
  const before = createTuningRoom();                              // 0.05 還在上一個週期，0.08 才是第一聲
  assert.deepEqual(before.update(0.05), []); assert.equal(before.state.cycleIndex, -1);
  assert.deepEqual(types(before.update(0.08)), ['pulse']);
});

test('broke_silence 作廢後，下一個週期從頭開始、照正解能解開', () => {
  const room = createTuningRoom(), { events } = play(room, [...SOLUTION, [114, 9.99]]);
  assert.equal(events.find(e => e.type === 'cycle_spoiled').reason, 'broke_silence');
  room.update(T(0, 1));
  assert.deepEqual(room.state.partials.map(p => p.cancelled), [false, false, false]);
  play(room, SOLUTION, 1);
  assert.equal(room.result().status, 'solved');
  const late = createTuningRoom(); play(late, SOLUTION.slice(0, 3)); assert.equal(late.strike(114, T(11.995)).reason, 'finished');
  const edge = createTuningRoom(); edge.update(T(0)); for (const [hz, t] of SOLUTION) edge.strike(hz, T(t));
  assert.equal(edge.strike(114, T(10.0)).reason, 'finished', '恰好滿 4 秒就解開');
});

test('回饋：早晚、落霜、foreign、repeat；殘餘強度照半衰期衰減', () => {
  const room = createTuningRoom(); room.update(T(0));
  const early = room.strike(38, T(2.0));                          // 早 4.0 秒 → 2 陣霜；殘餘 |4 − 1| = 3
  assert.deepEqual([early.result, early.frost, early.wear, early.counted], ['early', 2, 1, false]); near(early.errorS, -4.0);
  near(room.state.partials[0].amp, 3);
  room.update(T(4.0)); near(room.state.partials[0].amp, 1.5);
  assert.deepEqual([room.strike(38, T(6.0)).result, room.state.struck.length], ['repeat', 1]);
  const matched = room.strike(76, T(6.5));                        // 晚 2.5 秒
  assert.deepEqual([matched.result, matched.frost], ['late', 2]);
  const foreign = room.strike(57, T(7));
  assert.deepEqual([foreign.result, foreign.errorS, foreign.frost], ['foreign', null, 3]);
  assert.deepEqual(room.state.foreign.map(f => f.hz), [57]); near(room.state.foreign[0].amp, 1);
  room.update(T(9)); near(room.state.foreign[0].amp, 0.5);
  // 作廢之後敲對仍回報 matched，但不算數
  const again = createTuningRoom(); again.update(T(0)); again.strike(19, T(0.5));
  const r = again.strike(114, T(2.0)); assert.deepEqual([r.result, r.counted, r.frost], ['matched', false, 0]);
});

test('換頁：用 result() 的失敗次數建新房間，從新頁的時刻正常敲，提示門檻接著算', () => {
  const old = createTuningRoom();
  for (const c of [50, 51]) { old.update(T(0, c)); old.strike(19, T(1, c)); }
  assert.ok(old.result().fails === 2 && !old.canHint());
  const { fails } = JSON.parse(JSON.stringify(old.result()));
  assert.equal(loadTuningRoom(JSON.parse(JSON.stringify(old.toJSON()))).strike(114, T(2)).reason, 'time_reversed', '整份讀回會卡在舊時刻');
  const fresh = createTuningRoom({}, { fails });
  assert.equal(fresh.result().fails, 2);
  assert.equal(fresh.strike(19, T(1)).ok, true);
  assert.ok(fresh.result().fails === 3 && fresh.canHint());
  assert.equal(play(fresh, SOLUTION, 1).events.at(-1).type, 'solved');
  for (const bad of [-1, 1.5, '2', null, NaN]) assert.deepEqual(createTuningRoom({}, { fails: bad }), { ok: false, reason: 'bad_fails' });
  assert.deepEqual(createTuningRoom({}, null), { ok: false, reason: 'bad_fails' });
});

test('提示：失敗滿 hintAfter 個週期才開放', () => {
  const room = createTuningRoom({ hintAfter: 3 });
  for (let c = 0; c < 3; c++) { assert.equal(room.canHint(), false); assert.equal(room.hint().ok, false); play(room, [[19, 1]], c); }
  assert.equal(room.canHint(), true);
  const h = room.hint(); assert.deepEqual([h.order, h.halfLifeS], [[114, 76, 38], 2.0]);
});
