// node --test "docs/demos/floor-090/tests/*.test.mjs"
// 排程：規格 §2.12 S1–S7，加上規格外的驗證 (a) 固定種子的長時間隨機模擬。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDriver, mulberry32 } from '../gameplay/kronos/timeline.mjs';
import { createKronosFight } from '../gameplay/kronos/index.js';

const near = (a, b, eps = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} !~ ${b}`);
const HP = 21_500_000;
const GENERAL = ['pendulum_sweep', 'gear_back_grind', 'twin_ring_grind', 'pendulum_return'];
const HOURLY = ['hour_drop', 'half_drop'];
// 規格 §2.4 表列前搖與全長
const WINDUP = { hour_drop: 1.5, half_drop: 0.95, pendulum_sweep: 1.4, gear_back_grind: 1.25, twin_ring_grind: 1.35, pendulum_return: 1.5 };
const TOTAL = { hour_drop: 2.75, half_drop: 1.95, pendulum_sweep: 2.4, gear_back_grind: 3.25, twin_ring_grind: 5.2, pendulum_return: 3.9 };

/** 把事件整理成招式區間：{ move, start, impacts:[], end }。 */
function movesOf(events) {
  const out = [];
  for (const e of events) {
    if (e.type === 'telegraph_start') out.push({ move: e.move, start: e.at, impacts: [], end: null });
    if (e.type === 'strike') out.at(-1).impacts.push(e.at);
    if (e.type === 'move_end') { assert.equal(out.at(-1).move, e.move); out.at(-1).end = e.at; }
  }
  return out;
}
/** 無干擾跑完三個階段。 */
function fullRun(rng, dt = 0.05) {
  const d = createDriver({ rng, dt });
  d.run(80);                                                            // P1：落斧 24、36、48、60、72
  d.at(80, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });    // P2 轉場錨點 84，半拍 90、102…
  d.run(145);
  d.at(145, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  d.run(260);
  assert.equal(d.state.phase, 3);
  return d;
}

for (const [name, rng] of [['0', () => 0], ['0.99', () => 0.99]]) {
  test(`S1–S5：無干擾排程（rng 固定 ${name}）`, () => {
    const { events } = fullRun(rng);
    const moves = movesOf(events);
    const anchors = events.filter(e => (e.type === 'strike' && HOURLY.includes(e.move)) || e.type === 'wind_start');
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (i > 0 && moves[i - 1].end !== null) assert.ok(m.start >= moves[i - 1].end - 1e-6, `S1 ${m.move}@${m.start}`);
      if (m.move === 'full_swing') {
        const hush = events.filter(e => e.type === 'hush_start' && e.reason === 'wind' && e.at <= m.start + 1e-6).at(-1);
        if (m.impacts.length) near(m.impacts[0] - hush.at, 2.30);
        continue;
      }
      if (m.end === null) continue;                                      // 模擬結束時還沒打完
      near(m.impacts[0] - m.start, WINDUP[m.move], 1e-6, `S4 ${m.move}`);
      assert.ok(m.impacts[0] - m.start >= 0.95 - 1e-6);
      if (!(m.move === 'hour_drop' && events.some(e => e.type === 'transition_start' && Math.abs(e.at - m.impacts[0]) < 1e-6))) near(m.end - m.start, TOTAL[m.move], 1e-6, m.move);
      if (GENERAL.includes(m.move)) {
        near(m.start * 2, Math.round(m.start * 2), 1e-6, 'S5');
        const next = anchors.find(a => a.at > m.start);
        if (next) assert.ok(m.end <= next.at - (next.type === 'wind_start' ? 0 : 1.5) + 1e-6, `S2 ${m.move} ${m.end} > ${next.at}`);
      }
    }
    // S3：相鄰兩次落斧之間恰 2 招；全擺之後到下一次上發條之間恰 2 招
    const between = (a, b) => moves.filter(m => GENERAL.includes(m.move) && m.start > a && m.start < b).length;
    const drops = events.filter(e => e.type === 'strike' && HOURLY.includes(e.move));
    let pairs = 0;
    for (let i = 1; i < drops.length; i++) {
      if (Math.abs(drops[i].at - drops[i - 1].at - 12) > 1e-6) continue;  // 轉場那一段只隔 6 秒
      assert.equal(between(drops[i - 1].at, drops[i].at), 2, `drop ${drops[i - 1].at}`);
      pairs++;
    }
    assert.ok(pairs >= 8);
    const winds = events.filter(e => e.type === 'wind_start');
    assert.ok(winds.length >= 3);
    for (let i = 1; i < winds.length; i++) {
      near(winds[i].at - winds[i - 1].at, 24);
      assert.equal(between(winds[i - 1].at + 12, winds[i].at), 2);
    }
  });
}

test('排程表：各階段起手時刻與規格 §2.5 核算表相同', () => {
  const rel = (d, from, to) => movesOf(d.events).filter(m => GENERAL.includes(m.move) && m.start > from && m.start < to).map(m => [m.start - from, m.end - from]);
  const check = (got, want) => want.forEach(([s, e], i) => { near(got[i][0], s); near(got[i][1], e); });
  const a = fullRun(() => 0), b = fullRun(() => 0.99);
  check(rel(a, 24, 36), [[2.5, 4.9], [6.0, 9.25]]);      // 橫掃 → 碾撞
  check(rel(b, 24, 36), [[2.5, 5.75], [7.0, 9.4]]);      // 碾撞 → 橫掃
  check(rel(a, 102, 114), [[1.0, 6.2], [6.5, 10.4]]);    // 絞刃 → 回盪
  check(rel(b, 102, 114), [[1.0, 4.9], [5.0, 10.2]]);    // 回盪 → 絞刃
  const w = a.events.filter(e => e.type === 'full_swing_release')[0].at;
  check(rel(a, w, w + 12), [[2.5, 7.7], [8.0, 11.9]]);
  const v = b.events.filter(e => e.type === 'full_swing_release')[0].at;
  check(rel(b, v, v + 12), [[2.5, 6.4], [6.5, 11.7]]);
});

test('S6：卡在落斧嵌地，下一斧照來；卡在絞刃硬直，下一斧空拍、再下一斧恢復', () => {
  const jamAt = start => {
    const d = createDriver();
    d.giveSword('mule', 0);
    d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });   // 半拍 30、42、54
    d.run(start); d.placeBehind('mule');
    d.at(start + 1e-4, { type: 'insert_start', playerId: 'mule' });
    d.run(start + 1);
    assert.equal(d.events.filter(e => e.type === 'seized_start').length, 1);
    d.set('mule', { x: 28, z: 0 });
    d.run(70);
    return { drops: d.events.filter(e => e.type === 'strike' && e.move === 'half_drop').map(e => Math.round(e.at * 1e6) / 1e6), skipped: d.events.filter(e => e.type === 'hour_skipped').map(e => e.hour) };
  };
  for (const s of [30.0, 30.1, 30.19]) assert.deepEqual(jamAt(s), { drops: [30, 42, 54, 66], skipped: [] });
  for (const s of [34.9, 35.2, 35.39]) assert.deepEqual(jamAt(s), { drops: [30, 54, 66], skipped: [42] });   // rng 0：絞刃 31.0 起，硬直 34.85–36.2
});

test('S7：彈反成功與否，擺斧橫掃的收招時刻相同', () => {
  const run = parry => {
    const d = createDriver();
    d.set('tank', { x: 0, z: 4 });
    // rng 0：H0=12，P1 第一招橫掃在 13.0 起手，14.4 命中
    if (parry) d.at(parry, { type: 'parry', playerId: 'tank' });
    d.run(20);
    return d.events;
  };
  const find = (ev, t, m) => ev.find(e => e.type === t && e.move === m);
  const none = run(null), ok = run(14.3), early = run(14.2);
  near(find(none, 'strike', 'pendulum_sweep').at, 14.4);
  assert.deepEqual(find(none, 'strike', 'pendulum_sweep').hits[0].inside, ['tank']);
  assert.deepEqual(find(ok, 'strike', 'pendulum_sweep').hits[0].inside, []);
  assert.deepEqual(find(early, 'strike', 'pendulum_sweep').hits[0].inside, ['tank']);
  assert.equal(ok.filter(e => e.type === 'parry_ok').length, 1);
  assert.equal(early.filter(e => e.type === 'parry_ok').length, 0);
  const st = ok.find(e => e.type === 'stagger_start');
  assert.equal(st.cause, 'parry'); near(st.duration, 1.0);
  for (const ev of [ok, early]) near(find(ev, 'move_end', 'pendulum_sweep').at, find(none, 'move_end', 'pendulum_sweep').at);
});

test('邊界：沒有活著的玩家時不起一般招、整點不上膛，no_targets 只發一次；有人回來就恢復', () => {
  const d = createDriver();
  d.run(25.5);
  d.setAll({ alive: false });
  d.run(50);
  const after = d.events.filter(e => e.at > 25.5);
  assert.equal(after.filter(e => e.type === 'no_targets').length, 1);
  assert.equal(after.filter(e => ['telegraph_start', 'strike', 'hush_start'].includes(e.type)).length, 0);
  assert.deepEqual(after.filter(e => e.type === 'hour_skipped').map(e => e.hour), [36, 48]);
  d.setAll({ alive: true });
  d.run(61);
  assert.ok(d.events.some(e => e.type === 'strike' && e.move === 'hour_drop' && Math.abs(e.at - 60) < 1e-6));
});

test('邊界：目標在前搖中死亡，招式照最後朝向打完', () => {
  const d = createDriver();
  d.run(13.2);                                      // 橫掃 13.0 起手
  const { fx, fz } = d.state.boss;
  d.set('tank', { alive: false, x: 20, z: 0 });
  d.run(16);
  const s = d.events.find(e => e.type === 'strike');
  near(s.at, 14.4); near(s.hits[0].shape.fx, fx); near(s.hits[0].shape.fz, fz);
  assert.deepEqual(s.hits[0].inside, []);
});

test('邊界：錯誤輸入回傳原因、不丟錯，時間不前進', () => {
  assert.equal(createKronosFight({}).reason, 'bad_rng');
  assert.equal(createKronosFight({ rng: () => 0, hpScale: 0 }).reason, 'bad_hp_scale');
  assert.equal(createKronosFight({ rng: () => 0, constants: { NOPE: 1 } }).reason, 'bad_constants');
  assert.equal(createKronosFight({ rng: () => 0, constants: { MOVES: { half_drop: { windup: 0.5 } } } }).reason, 'bad_constants');   // 前搖紅線 0.95
  // 會變成除以零、無窮迴圈或弄斷零點齒的覆寫，建立時就要擋下
  for (const constants of [
    { RESYNC_MULT: 1 }, { RESYNC_MULT: 0.5 }, { WIND_S: 0 }, { WIND_ACCEL: 0 }, { RELEASE_S: 0 }, { RETURN_M_S: 0 }, { HP_MAX: 0 }, { HP_BARS: 0 },
    { SWORD_RING_SLOTS: 0 }, { WIND_HUSH_S: 13 }, { SEIZE_S: -1 }, { BREAK_ORDER: [0] }, { BREAK_ORDER: [1.5] }, { BREAK_ORDER: [24] },
    { MOVES: null }, { MOVES: { half_drop: null } }, { GAP_S: null }, { BREAK_ORDER: null },
  ]) assert.deepEqual(createKronosFight({ rng: () => 0, constants }), { ok: false, reason: 'bad_constants' }, JSON.stringify(constants));
  assert.equal(createKronosFight({ rng: () => 0, constants: { RESYNC_MULT: 3, SEIZE_S: 3.0, MOVES: { half_drop: { tail: 1.2 } } } }).ok, undefined, '合法的覆寫照常建立');
  const f = createKronosFight({ rng: () => 0 });
  assert.equal(f.step(0.05, {}).reason, 'not_started');
  assert.equal(f.start({ megaT: NaN, players: [] }).reason, 'bad_time');
  assert.equal(f.start({ megaT: 0, players: [{ id: 'a', x: 'no' }] }).reason, 'bad_players');
  assert.equal(f.start({ megaT: 0, players: [{ id: 'a', x: 0, z: 5, alive: true, threat: 1 }] }).ok, true);
  assert.equal(f.start({ megaT: 0, players: [] }).reason, 'already_started');
  for (const dt of [-1, NaN, Infinity]) assert.equal(f.step(dt).reason, 'bad_dt');
  assert.equal(f.step(0.05, { players: 'x' }).reason, 'bad_players');
  assert.equal(f.snapshot().t, 0);
  const r = f.step(0.05, { actions: [{ type: 'fly', playerId: 'a' }, { type: 'damage', playerId: 'a', amount: -3 }, { type: 'pickup', playerId: 'ghost', swordId: 0 }] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.rejected.map(x => x.reason), ['bad_action', 'bad_amount', 'unknown_player']);
  for (const amount of [NaN, Infinity]) assert.deepEqual(f.step(0, { actions: [{ type: 'damage', playerId: 'a', amount }] }).rejected.map(x => x.reason), ['bad_amount']);
  // 沒有玩家也能開戰，只是巨像不出招
  const empty = createDriver({ party: 0 }); empty.run(40);
  assert.equal(empty.events.filter(e => ['telegraph_start', 'strike'].includes(e.type)).length, 0);
  assert.equal(empty.events.filter(e => e.type === 'no_targets').length, 1);
});

test('restore：欄位缺漏、不可為 null 或型別不符回 bad_snapshot，不丟錯也不動到現況', () => {
  const d = createDriver(); d.run(20);
  const good = d.fight.snapshot(), before = JSON.stringify(good);
  const nullable = ['move', 'hush', 'hourNext', 'armedHour', 'script', 'lastId', 'cycle', 'pick', 'jamCycle', 'p3', 'insert'];
  const bad = Object.keys(good).filter(k => !nullable.includes(k) && !['v', 'overrides', 'hpMax'].includes(k)).map(k => ({ ...good, [k]: null }));
  assert.equal(bad.length, 18);
  for (const k of nullable) bad.push({ ...good, [k]: [] });
  const { boss, ...missing } = good;
  bad.push(missing, { ...good, swords: good.swords.slice(1) }, { ...good, swords: good.swords.map(() => null) }, { ...good, pulls: [null] }, { ...good, gear: {} }, { ...good, move: 5 });
  for (const data of bad) {
    assert.deepEqual(d.fight.restore(data), { ok: false, reason: 'bad_snapshot' });
    assert.equal(JSON.stringify(d.fight.snapshot()), before);
  }
  assert.deepEqual(d.fight.restore(good), { ok: true });
  assert.deepEqual(createDriver().fight.restore(good), { ok: true }, '另一場也能還原');
});

test('restore：整場每個階段的快照都收；少掉任何一層的任何欄位都回 bad_snapshot', () => {
  const HP = 21_500_000, kinds = new Set(), states = new Set(), full = new Set();
  const paths = (o, at = []) => Object.entries(o).flatMap(([k, v]) => [[...at, k], ...(v && typeof v === 'object' ? paths(v, [...at, k]) : [])]);
  const d = createDriver({ party: 2, rng: mulberry32(7) });
  const probe = createDriver().fight, current = JSON.stringify(probe.snapshot());
  const seen = new Set();
  let checked = 0;
  const look = () => {
    const snap = d.fight.snapshot(), key = [snap.boss.state, snap.gear.seg.kind, snap.move?.id, snap.move?.locked, snap.insert !== null, snap.pulls.length > 0].join();
    for (const k of ['move', 'hush', 'script', 'p3', 'insert']) if (snap[k]) full.add(k);
    kinds.add(snap.gear.seg.kind); states.add(snap.boss.state);
    if (snap.pulls.length) full.add('pulls');
    if (seen.has(key)) return;
    seen.add(key);
    assert.deepEqual(createDriver().fight.restore(snap), { ok: true }, key);
    for (const path of paths(snap)) {
      if (['v', 'overrides', 'hpMax', 'outbox'].includes(path[0])) continue;
      const bad = structuredClone(snap), last = path.at(-1), owner = path.slice(0, -1).reduce((o, k) => o[k], bad);
      if (Array.isArray(owner)) continue;                              // 清單少一筆不算少欄位
      delete owner[last];
      assert.deepEqual(probe.restore(bad), { ok: false, reason: 'bad_snapshot' }, `${key}: ${path.join('.')}`);
      checked++;
    }
    assert.equal(JSON.stringify(probe.snapshot()), current, '被退回時不動到現況');
  };
  d.onStep = look;
  d.giveSword('mule', 0);
  d.at(13, { type: 'damage', playerId: 'tank', amount: HP * 0.41 });
  d.run(30); d.placeBehind('mule'); d.at(30.1, { type: 'insert_start', playerId: 'mule' });
  d.at(50, { type: 'damage', playerId: 'tank', amount: HP * 0.3 });
  d.run(110);
  d.act({ type: 'damage', playerId: 'tank', amount: HP }); d.run(140);
  assert.deepEqual([...kinds].sort(), ['coast', 'frozen', 'lattice', 'release', 'resync', 'winding']);
  assert.deepEqual([...full].sort(), ['hush', 'insert', 'move', 'p3', 'pulls', 'script']);
  for (const s of ['INTRO', 'TRANSITION_P2', 'SEIZED', 'TRANSITION_P3', 'WINDING', 'FULL_SWING', 'DEATH', 'DEAD']) assert.ok(states.has(s), s);
  assert.ok(checked > 1000, `${checked}`);
});

test('restore：值互相矛盾、讀了才會當掉的快照也退回', () => {
  const d = createDriver(); d.run(13.2);
  const snap = d.fight.snapshot();
  assert.ok(snap.move, '取樣時手上要有招式');
  const cases = {
    move: m => { m.move = null; }, 'move.id': m => { m.move.id = 'toString'; }, 'seg.kind': m => { m.gear.seg.kind = 'nope'; },
    'boss.state': m => { m.boss.state = 'NAP'; }, 'untimed state with end': m => { m.boss.end = m.t + 1; }, 'end already past': m => { Object.assign(m.boss, { state: 'RECOVERY', end: m.t - 1 }); }, 'phase 3 without p3': m => { m.phase = 3; }, 'P3 state in P1': m => { m.boss.state = 'WINDING'; },
    'locked without zones': m => { m.move.locked = true; m.move.zones = null; }, 'pull of no sword': m => { m.pulls = [{ playerId: 'mule', swordId: 99, x: 0, z: 0, end: 20 }]; },
    'same player twice': m => { m.players.push(m.players[0]); }, 'cycle without pick': m => { m.cycle = 1; m.pick = null; },
  };
  for (const [name, spoil] of Object.entries(cases)) {
    const bad = structuredClone(snap); spoil(bad);
    assert.deepEqual(d.fight.restore(bad), { ok: false, reason: 'bad_snapshot' }, name);
  }
});

test('P3 走回中央：轉場期間玩家不動時，第一次 wind_start 的朝向與步長無關', () => {
  for (const [x, z] of [[9, 3], [-8, -6], [0, -12], [3, 0]]) {
    const yaws = [0.01, 1 / 60, 0.5, 2, 11].map(dt => {
      const d = createDriver({ party: 1 }); d.set('tank', { x, z });
      d.at(13, { type: 'damage', playerId: 'tank', amount: 21_500_000 * 0.41 });
      d.at(41.9, { type: 'damage', playerId: 'tank', amount: 21_500_000 * 0.3 });
      d.run(43);
      assert.equal(d.state.boss.state, 'TRANSITION_P3');
      const { nextWind: wind } = d.state.p3;
      while (d.state.megaT < wind) d.step(Math.min(dt, wind - d.state.megaT));
      assert.equal(d.events.filter(e => e.type === 'wind_start').length, 1);
      const { boss } = d.state;
      assert.ok(Math.hypot(boss.x, boss.z) < 1e-6);
      assert.ok(Math.hypot(boss.fx - x / Math.hypot(x, z), boss.fz - z / Math.hypot(x, z)) < 1e-6, `dt ${dt} 沒有面向玩家 (${x}, ${z})`);
      return boss;
    });
    for (const b of yaws) assert.ok(Math.hypot(b.fx - yaws[0].fx, b.fz - yaws[0].fz) < 1e-6);
  }
});

// ---------------------------------------------------------------------------
// (a) 隨機模擬：固定種子、多種人數、隨機輸入；同一份輸入用三種 dt 切法各跑一次。
// 玩家位置每 0.1 秒（輸入格）更新一次，三種切法都把輸入格切得更細，所以輸入相同。
// ---------------------------------------------------------------------------
const TICK = 0.1;
function randomFight({ seed, party, slicer, dps }) {
  const input = mulberry32(seed), cut = mulberry32(seed + 999);
  const fight = createKronosFight({ rng: mulberry32(seed + 1), hpScale: 1 });
  const players = Array.from({ length: party }, (_, i) => ({ id: `p${i}`, x: input() * 20 - 10, z: input() * 20 - 10, alive: true, threat: input() * 10 }));
  assert.equal(fight.start({ megaT: 3.7, players }).ok, true);
  const events = [];
  let state = fight.step(0, {}).state, lastHp = state.hp, tick = 0;
  const pick = a => a[Math.floor(input() * a.length)];
  while (state.status !== 'dead') {
    assert.ok(tick * TICK < 1500, `seed ${seed}：1500 秒內沒有結束`);
    const t0 = state.megaT, actions = [];
    const at = () => t0 + (0.05 + input() * 0.9) * TICK;
    for (const p of players) {
      const r = input();
      if (r < 0.02) p.alive = !p.alive || party === 1;
      else if (r < 0.10) { const s = pick(state.swords); p.x = s.x; p.z = s.z; actions.push({ type: 'pull_start', playerId: p.id, swordId: s.id }); }
      else if (r < 0.30 && state.swords.some(s => s.by === p.id)) {
        p.x = state.boss.x - state.boss.fx * 2; p.z = state.boss.z - state.boss.fz * 2;
        actions.push({ type: 'insert_start', playerId: p.id, at: at() });
      } else if (r < 0.32) actions.push({ type: 'drop_sword', playerId: p.id, at: at() });
      else if (r < 0.36) { const s = state.swords.find(q => q.state === 'dropped'); if (s) { p.x = s.x; p.z = s.z; actions.push({ type: 'pickup', playerId: p.id, swordId: s.id }); } }
      else if (r < 0.40) actions.push({ type: 'parry', playerId: p.id, at: at() });
      else if (r < 0.41) actions.push({ type: 'insert_cancel', playerId: p.id, at: at() });
      else if (r < 0.60) p.x = Math.max(-46, Math.min(46, p.x + (input() - 0.5) * 2));
      if (input() < 0.5) actions.push({ type: 'damage', playerId: p.id, amount: dps * TICK * 2 * input() * 2 / party, at: at() });
    }
    const end = (Math.floor(tick) + 1) * TICK + 3.7;
    // 切法
    const cuts = slicer(cut).map(k => t0 + (end - t0) * k);
    for (const c of [...cuts, end]) {
      const from = state.megaT;
      const now = actions.filter(a => (a.at === undefined ? from === t0 : a.at > from && a.at <= c));
      const r = fight.step(c - from, { players, actions: now });
      assert.equal(r.ok, true);
      state = r.state; events.push(...r.events);
      assert.ok(state.hp <= lastHp && state.hp >= 0, '血量單調不增'); lastHp = state.hp;
      const count = {};
      for (const s of state.swords) count[s.state] = (count[s.state] ?? 0) + 1;
      assert.equal(state.swords.length, 24);
      assert.equal(Object.values(count).reduce((a, b) => a + b, 0), 24);
      assert.equal(state.swordsLeft, (count.ring ?? 0) + (count.carried ?? 0) + (count.dropped ?? 0));
      assert.ok(Math.hypot(state.boss.x, state.boss.z) <= 30 + 1e-6);
    }
    tick++;
  }
  return { events, state };
}
const SLICERS = { whole: () => [], thirds: () => [1 / 3, 2 / 3], random: cut => Array.from({ length: 1 + Math.floor(cut() * 5) }, () => 0.02 + cut() * 0.96).sort((a, b) => a - b) };

test('(a) 隨機模擬不變量：前搖、整點不重疊、劍守恆、必定結束、與 dt 無關', () => {
  const seen = new Set();
  for (const [seed, party] of [[1, 1], [2, 2], [3, 3], [4, 8], [5, 48], [6, 1], [7, 3], [8, 8]]) {
    const runs = Object.values(SLICERS).map(slicer => randomFight({ seed, party, slicer, dps: HP / 420 }));
    const { events } = runs[0];
    for (const e of events) seen.add(e.type === 'insert_fail' ? `insert_fail:${e.reason}` : e.type);
    for (const r of runs.slice(1)) {
      assert.equal(r.events.length, events.length, `seed ${seed} 事件數`);
      r.events.forEach((e, i) => { assert.equal(e.type, events[i].type, `seed ${seed} #${i}`); near(e.at, events[i].at, 1e-6); });
      assert.deepEqual(r.events.filter(e => e.type === 'strike').map(e => e.hits.map(h => h.inside)), events.filter(e => e.type === 'strike').map(e => e.hits.map(h => h.inside)));
      near(r.state.hp, runs[0].state.hp);
    }
    // 事件時間不倒退
    for (let i = 1; i < events.length; i++) assert.ok(events[i].at >= events[i - 1].at - 1e-6, `${events[i - 1].type}@${events[i - 1].at} → ${events[i].type}@${events[i].at}`);
    // 前搖 ≥ 0.95；一般招不壓到已上膛的整點
    let tele = null; const spans = [];
    for (const e of events) {
      if (e.type === 'telegraph_start') tele = e;
      if (e.type === 'strike' && e.hitIndex === 0) assert.ok(e.at - tele.at >= 0.95 - 1e-6 && e.move === tele.move);
      if (e.type === 'move_end' && GENERAL.includes(e.move)) spans.push([tele.at, e.at]);
    }
    const armed = events.filter(e => e.type === 'hush_start' && e.reason === 'hour');
    assert.ok(armed.length > 3);
    for (const h of armed) for (const [a, b] of spans) assert.ok(b <= h.at + 1e-6 || a >= h.until - 1e-6, `一般招 ${a}–${b} 壓到整點 ${h.until}`);
    // spent 的劍不再出現：插劍成功的 swordId 不重複
    const used = events.filter(e => e.type === 'insert_ok').map(e => e.swordId);
    assert.equal(new Set(used).size, used.length);
    assert.deepEqual(events.filter(e => e.type === 'phase_change').map(e => e.to), [2, 3]);
    assert.equal(events.at(-1).type, 'finale_align');
  }
  // 隨機輸入真的走到了主要分支，不是空跑
  for (const need of ['seized_start', 'hour_skipped', 'backlash', 'swords_snapped', 'full_swing_release', 'parry_ok', 'pull_fail', 'insert_fail:slot_closed', 'insert_fail:not_jammable', 'insert_fail:busy']) assert.ok(seen.has(need), `沒有走到 ${need}`);
});
