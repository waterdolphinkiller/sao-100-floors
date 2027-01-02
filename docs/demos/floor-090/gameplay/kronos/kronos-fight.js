// 克羅諾斯巨像戰鬥狀態機。事件驅動：每次 step 依時間先後處理跨過的邊界，事件的 at 是精確時刻，結果與 dt 切法無關。
// 不管玩家血量、閃避與格擋；strike 只回報誰站在形狀裡。時間與亂數由呼叫端給。
import { resolveConstants } from './constants.js';
import {
  coast, cycleOf, frozen, gearDeg, gearRate, gridCeil, innerRate, lagDeg, lattice, makeResync, mod, nextTick, offsetOf, release, winding,
} from './clock.js';
import { chasePlan, dist, facing, placeShape, pointInShape, turnToward, walkToward } from './shapes.js';
import { carriedBy, createSwordOps, createSwords, swordsLeft } from './swords.js';
import { validSnapshot } from './snapshot.js';

const VERSION = 1;
const EPS = 1e-9;                               // 同一刻的容許誤差（秒）
const RAD = Math.PI / 180;
const INVULNERABLE = new Set(['INTRO', 'DEATH', 'DEAD']);
const fail = reason => ({ ok: false, reason });
const clone = o => JSON.parse(JSON.stringify(o));
const validPlayers = list => Array.isArray(list) && list.every(p => p && (typeof p.id === 'string' || Number.isFinite(p.id)) && Number.isFinite(p.x) && Number.isFinite(p.z))
  && new Set(list.map(p => p.id)).size === list.length;

/**
 * @param {object} options
 * @param {() => number} options.rng 回傳 [0,1)
 * @param {number} [options.hpScale] 只給驗收用
 * @param {object} [options.constants] 覆寫 constants.js 的數值
 */
export function createKronosFight({ rng, hpScale = 1, constants = {} } = {}) {
  if (typeof rng !== 'function') return fail('bad_rng');
  if (!(Number.isFinite(hpScale) && hpScale > 0)) return fail('bad_hp_scale');
  const C = resolveConstants(constants);
  if (!C) return fail('bad_constants');
  const overrides = JSON.stringify(constants), hpMax = C.HP_MAX * hpScale;

  // 內部狀態：純 JSON，snapshot() 直接輸出。
  const s = {
    v: VERSION, overrides, rngDraws: 0, status: 'idle', t: 0, phase: 1, hp: hpMax, hpMax, pendingP2: false, pendingP3: false,
    players: [], noTargets: false, jamsNeeded: 1,
    boss: { x: 0, z: 0, yaw: 0, state: 'INTRO', since: 0, end: null, targetId: null },
    move: null,                                 // { id, t0, impact, hit, locked, targetId, zones, struck, from, parried, end }
    gear: { seg: frozen(0, 0, 1), n: 0, innerDeg: 0, inSyncAt: 0, slotOpen: false, broken: [] },
    hush: null, hourNext: null, armedHour: null, script: null,
    grid: 0, lastId: null, cycle: null, pick: null, cycleMoves: 0, jamCycle: null, parries: [],
    p3: null, swords: createSwords(C), pulls: [], insert: null, outbox: [],
  };
  const emit = (type, at, data = {}) => { s.outbox.push({ type, at, ...data }); };
  const ops = createSwordOps(s, C, emit);

  // ---- 小工具 ----
  const target = () => s.players.reduce((best, p) => (p.alive && (!best || p.threat > best.threat) ? p : best), null);
  const draw = () => { s.rngDraws++; return rng(); };
  const setGear = seg => { s.gear.seg = seg; s.gear.n = 0; };
  const deg = at => gearDeg(s.gear.seg, at, C);
  function enter(state, at, end = null) {
    const leaving = s.boss.state;
    Object.assign(s.boss, { state, since: at, end });
    if (s.insert && state !== leaving) ops.failInsert('window_closed', at);
  }
  function toIdle(at) {
    enter('IDLE', at);
    s.grid = gridCeil(at + C.GAP_S[s.phase], C.TOOTH_S, offsetOf(s.phase, C));
  }
  function freezeGear(at, until = null) {
    setGear(frozen(at, deg(at), s.phase));
    s.gear.inSyncAt = until === null ? null : makeResync(s.gear.seg.deg0, until, s.phase, C).end;
  }
  function resyncGear(at) {
    const seg = makeResync(deg(at), at, s.phase, C);
    emit('resync_start', at, { lagDeg: lagDeg(s.gear.seg, at, C), until: seg.end });
    setGear(seg);
    s.gear.inSyncAt = seg.end;
  }

  // ---- 招式 ----
  const def = () => C.MOVES[s.move.id];
  const hitAt = (m, i) => m.impact + C.MOVES[m.id].hits[i];
  const shapes = () => def().zones.map(z => placeShape(z.shape, s.boss, def(), C));
  function beginMove(id, at, impact) {
    const M = C.MOVES[id], last = M.hits[M.hits.length - 1];
    s.move = { id, t0: at, impact, hit: 0, locked: false, targetId: target()?.id ?? null, zones: null, struck: [], from: null, parried: false, end: impact + last + M.tail };
    s.parries = [];
    if (s.boss.state === 'IDLE' || s.boss.state === 'ARMED') enter('TELEGRAPH', at);
    if (id === 'full_swing') { s.move.zones = shapes(); s.move.locked = true; }
    emit('telegraph_start', at, { move: id, impactAt: impact, shapes: shapes() });
  }
  function hit(at) {
    const m = s.move, M = def(), first = m.hit === 0, last = m.hit === M.hits.length - 1;
    if (first && M.charge) m.from = { x: s.boss.x, z: s.boss.z };
    const parried = M.parry ? s.players.filter(p => p.alive && pointInShape(p, m.zones[0]) && s.parries.some(q => q.playerId === p.id && q.at >= at - C.PARRY_WINDOW_S - EPS)) : [];
    const hits = M.zones.map((z, i) => ({
      shape: m.zones[i], dmgPct: [...z.dmgPct], kind: z.kind, flags: { ...z.flags },
      inside: s.players.filter(p => p.alive && !parried.includes(p) && !(M.once && m.struck.includes(p.id)) && pointInShape(p, m.zones[i])).map(p => p.id),
    }));
    for (const h of hits) m.struck.push(...h.inside);
    emit('strike', at, { move: m.id, hitIndex: m.hit, hits });
    for (const p of parried) emit('parry_ok', at, { playerId: p.id });
    m.parried = parried.length > 0;
    m.hit++;
    if (s.armedHour !== null) { s.armedHour = null; s.hush = null; }
    if (m.id === 'full_swing') return;
    if (!last) { if (first) enter('ACTIVE', at); return; }
    if (m.id === C.HOUR_MOVE[1] && s.pendingP2) return startP2(at);
    s.script = null;
    const state = m.parried ? 'STAGGER' : M.after;
    enter(state, at, m.end);
    if (state === 'EMBEDDED') emit('embedded_start', at, { until: m.end });
    if (state === 'STAGGER') emit('stagger_start', at, { cause: m.parried ? 'parry' : 'twin_ring', duration: M.tail });
  }
  function endMove(at) {
    if (s.boss.state === 'EMBEDDED') emit('embedded_end', at);
    emit('move_end', at, { move: s.move.id });
    s.lastId = s.move.id;
    s.move = null;
  }

  // ---- 階段轉換 ----
  function startP2(at) {
    emit('transition_start', at, { to: 2 });
    enter('TRANSITION_P2', at);
    s.script = { H: at, i: 0 };
  }
  // P1 → P2 的時刻表，從最後一次正拍落斧起算；第一記半拍落斧的命中由招式自己處理。
  const T2 = [
    [C.T2_RUN_S, at => { freezeGear(at); emit('gear_halt', at); }],
    [C.T2_SLOT_OPEN_S, at => { s.gear.slotOpen = true; emit('slot_open', at); }],
    [C.T2_RUN_S + C.T2_HALT_S, at => {
      s.phase = 2; s.pendingP2 = false; s.cycle = null;
      endMove(at);
      setGear(lattice(at, 2)); s.gear.inSyncAt = at;
      s.hourNext = s.script.H + C.T2_TOTAL_S + C.PERIOD_S;
      emit('gear_reverse', at); emit('phase_change', at, { to: 2 });
    }],
    [C.T2_TOTAL_S - C.HUSH_S, at => arm(s.script.H + C.T2_TOTAL_S, at)],
    [C.T2_TOTAL_S - C.MOVES[C.HOUR_MOVE[2]].windup, at => beginMove(C.HOUR_MOVE[2], at, s.script.H + C.T2_TOTAL_S)],
  ];
  function startP3(at) {
    emit('transition_start', at, { to: 3 });
    s.phase = 3; s.pendingP3 = false; s.cycle = null; s.hourNext = null;
    emit('phase_change', at, { to: 3 });
    freezeGear(at);
    emit('gear_halt', at);
    const arrive = at + Math.hypot(s.boss.x, s.boss.z) / C.RETURN_M_S;
    const windStart = gridCeil(arrive + C.WIND_SETTLE_S, C.PERIOD_S, offsetOf(3, C));
    s.p3 = { windStart, nextWind: windStart, hushAt: null, arriveAt: arrive };
    enter('TRANSITION_P3', at, windStart);
  }
  function startWind(at) {
    enter('WINDING', at, at + C.WIND_S);
    setGear(winding(at, deg(at), 3, C));
    s.gear.inSyncAt = null;
    s.p3.nextWind = at + C.WIND_PERIOD_S;
    s.p3.hushAt = at + C.WIND_S - C.WIND_HUSH_S;
    emit('wind_start', at, { windStart: at });
  }
  const lodged = () => s.swords.filter(w => w.state === 'lodged');
  const snap = list => { for (const w of list) Object.assign(w, { state: 'spent', by: null }); };
  function fullSwing(at) {
    const stuck = lodged();
    snap(stuck);
    if (stuck.length) emit('swords_snapped', at, { count: stuck.length });
    s.hush = null; s.p3.hushAt = null;
    s.move.t0 = at;
    enter('FULL_SWING', at, s.move.end);
    setGear(release(at, 3, C));
    emit('full_swing_release', at);
  }
  function finishInsert(at) {
    const { playerId } = s.insert, p = s.players.find(q => q.id === playerId), reason = ops.insertBlock(p, at);
    if (reason) return ops.failInsert(reason, at);
    s.insert = null;
    const sword = carriedBy(s, playerId);
    if (s.phase === 2) {
      snap([sword]);
      s.jamCycle = cycleOf(at, 2, C);
      emit('insert_ok', at, { playerId, swordId: sword.id, lodged: 0 });
      endMove(at);
      freezeGear(at, at + C.SEIZE_S);
      enter('SEIZED', at, at + C.SEIZE_S);
      emit('seized_start', at, { until: at + C.SEIZE_S });
      return;
    }
    Object.assign(sword, { state: 'lodged', by: null });
    const stuck = lodged();
    emit('insert_ok', at, { playerId, swordId: sword.id, lodged: stuck.length });
    if (stuck.length < s.jamsNeeded) return;
    snap(stuck);
    const teeth = C.BREAK_ORDER.filter(t => !s.gear.broken.includes(t)).slice(0, C.TEETH_PER_BACKLASH);
    s.gear.broken.push(...teeth);
    s.hush = null; s.p3.hushAt = null; s.move = null;
    freezeGear(at, at + C.BACKLASH_S);
    enter('BACKLASH', at, at + C.BACKLASH_S);
    emit('backlash', at, { teeth, until: at + C.BACKLASH_S });
  }
  function die(at) {
    if (s.insert) ops.failInsert('window_closed', at);
    Object.assign(s, { move: null, hush: null, script: null, armedHour: null, hourNext: null, pulls: [], parries: [] });
    if (s.p3) s.p3.hushAt = null;
    emit('death', at);
    const end = gridCeil(at + C.FINALE_MIN_S, C.PERIOD_S);
    setGear(coast(at, deg(at), s.phase, end));
    s.gear.inSyncAt = null;
    enter('DEATH', at, end);
  }

  // ---- 狀態計時到了 ----
  function endState(at) {
    switch (s.boss.state) {
      case 'INTRO':
        s.status = 'fighting';
        setGear(lattice(at, 1)); s.gear.inSyncAt = at;
        emit('gear_start', at);
        return toIdle(at);
      case 'ARMED': return beginMove(C.HOUR_MOVE[s.phase], at, s.armedHour);
      case 'RECOVERY': case 'EMBEDDED': case 'STAGGER': case 'FULL_SWING': endMove(at); return toIdle(at);
      case 'SEIZED':
        emit('seized_end', at);
        if (s.pendingP3) return startP3(at);
        resyncGear(at);
        return toIdle(at);
      case 'BACKLASH': resyncGear(at); return toIdle(at);
      case 'TRANSITION_P3': return startWind(at);
      case 'WINDING': return fullSwing(at);
      case 'DEATH':
        enter('DEAD', at);
        s.status = 'dead';
        setGear(frozen(at, 0, s.phase));
        return emit('finale_align', at);
      default: throw new Error(`state ${s.boss.state} has no timed exit`);
    }
  }
  function endGear(at) {
    const { kind } = s.gear.seg;
    if (kind === 'resync') { setGear(lattice(at, s.phase)); emit('resync_end', at); }
    if (kind === 'release') resyncGear(at);
  }

  // ---- 排程 ----
  function arm(hour, at) {
    s.armedHour = hour;
    s.hush = { reason: 'hour', from: at, until: hour };
    emit('hush_start', at, { reason: 'hour', until: hour });
  }
  /** 整點前 1.5 秒：上得了膛就進 ARMED，否則這個整點空拍。 */
  function checkHour(at) {
    const hour = s.hourNext;
    s.hourNext += C.PERIOD_S;
    if (s.boss.state === 'IDLE' && s.gear.inSyncAt !== null && s.gear.inSyncAt <= at + EPS && target()) {
      arm(hour, at);
      enter('ARMED', at, hour - C.MOVES[C.HOUR_MOVE[s.phase]].windup);
    } else emit('hour_skipped', at, { hour });
  }
  function deadline() {
    if (s.phase === 3) return s.p3.nextWind;
    let hour = s.hourNext;
    while (hour - C.HUSH_S < s.gear.inSyncAt - EPS) hour += C.PERIOD_S;
    return hour - C.HUSH_S;
  }
  /** 半秒格：挑一招排得進截止時刻的一般招。 */
  function tryMove(at) {
    s.grid += C.TOOTH_S;
    if (!target()) return;
    const pool = C.POOL[s.phase], cycle = cycleOf(at, s.phase, C);
    if (cycle !== s.cycle) { s.cycle = cycle; s.cycleMoves = 0; s.pick = draw() < 0.5 ? 0 : 1; }
    const order = s.cycleMoves === 0 ? [pool[s.pick], pool[1 - s.pick]] : pool.filter(id => id !== s.lastId);
    const until = deadline();
    const id = order.find(q => { const M = C.MOVES[q]; return at + M.windup + M.hits[M.hits.length - 1] + M.tail <= until + EPS; });
    if (!id) return;
    s.cycleMoves++;
    beginMove(id, at, at + C.MOVES[id].windup);
  }

  // ---- 玩家輸入 ----
  function damage(amount, at) {
    const { state } = s.boss;
    if (INVULNERABLE.has(state)) return;
    const before = bar();
    s.hp = Math.max(0, s.hp - amount * damageMult());
    for (let b = before; b > bar(); b--) emit('bar_break', at, { bar: b });
    if (s.phase === 1 && !s.pendingP2 && s.hp <= s.hpMax * C.P2_HP) { s.pendingP2 = true; emit('phase_pending', at, { to: 2 }); }
    if (s.phase < 3 && !s.pendingP3 && s.hp <= s.hpMax * C.P3_HP) { s.pendingP3 = true; emit('phase_pending', at, { to: 3 }); }
    if (s.hp <= 0) die(at);
  }
  const bar = () => Math.ceil(s.hp / (s.hpMax / C.HP_BARS));
  const damageMult = () => (INVULNERABLE.has(s.boss.state) ? 0 : s.boss.state === 'SEIZED' ? C.SEIZE_DMG_MULT : s.boss.state === 'BACKLASH' ? C.BACKLASH_DMG_MULT : 1);

  /** 套用一個動作；輸入本身不合法時回傳原因。 */
  function act(a, at) {
    if (s.boss.state === 'DEATH' || s.boss.state === 'DEAD') return null;
    const p = s.players.find(q => q.id === a.playerId), sword = s.swords[a.swordId];
    if (!p) return 'unknown_player';
    if (['pull_start', 'pickup'].includes(a.type) && !sword) return 'bad_sword';
    switch (a.type) {
      case 'damage':
        if (!(Number.isFinite(a.amount) && a.amount >= 0)) return 'bad_amount';
        damage(a.amount, at); return null;
      case 'parry': if (p.alive) s.parries.push({ playerId: p.id, at }); return null;
      case 'pull_start': ops.startPull(p, sword, at); return null;
      case 'pull_cancel': { const pull = s.pulls.find(q => q.playerId === p.id); if (pull) ops.failPull(pull, 'cancelled', at); return null; }
      case 'insert_start': ops.startInsert(p, at); return null;
      case 'insert_cancel': if (s.insert?.playerId === p.id) ops.failInsert('cancelled', at); return null;
      case 'drop_sword': {
        const held = carriedBy(s, p.id);
        if (!held) return 'no_sword';
        if (s.insert?.playerId === p.id) ops.failInsert('cancelled', at);
        ops.drop(held); return null;
      }
      case 'pickup':
        if (!p.alive) return 'dead';
        if (carriedBy(s, p.id)) return 'hands_full';
        if (s.pulls.some(q => q.playerId === p.id)) return 'busy';      // 拔劍途中不能再撿，一人一柄
        if (sword.state !== 'dropped') return 'not_dropped';
        if (dist(p, sword) > C.PICKUP_RANGE + EPS) return 'out_of_range';
        Object.assign(sword, { state: 'carried', by: p.id, x: p.x, z: p.z }); return null;
      default: return 'bad_action';
    }
  }

  // ---- 時間推進 ----
  const tickDue = () => nextTick(s.gear.seg, s.gear.n, C);
  const lockAt = m => (m.locked ? null : m.impact - C.LOCK_S);
  const nextHit = m => (m.hit < C.MOVES[m.id].hits.length ? hitAt(m, m.hit) : null);
  function nextTime(queue) {
    const idle = s.boss.state === 'IDLE', m = s.move;
    const times = [
      queue[0]?.at, tickDue()?.at, s.gear.seg.kind === 'coast' ? null : s.gear.seg.end, s.boss.end, s.insert?.end, ...s.pulls.map(p => p.end),
      s.script && s.script.i < T2.length ? s.script.H + T2[s.script.i][0] : null,
      m && lockAt(m), m && nextHit(m), s.hourNext === null ? null : s.hourNext - C.HUSH_S,
      s.p3?.hushAt, s.p3?.arriveAt, idle && s.phase === 3 ? s.p3.nextWind : null, idle ? s.grid : null,
    ];
    return times.reduce((best, t) => (t !== null && t !== undefined && t < best ? t : best), Infinity);
  }

  /** 連續量：轉向、走位、內輪角度。兩個邊界之間速率固定，所以切幾段結果都一樣。 */
  function advance(to) {
    const from = s.t, dt = Math.max(0, to - from), { boss, move: m } = s;
    s.t = Math.max(from, to);
    if (dt === 0) return;
    const mid = from + dt / 2;
    const heavy = m && boss.state === 'TELEGRAPH' && C.MOVES[m.id].heavy ? 1 + (C.HEAVY_INNER_MULT - 1) * (mid - m.t0) / (m.impact - m.t0) : 1;
    s.gear.innerDeg = mod(s.gear.innerDeg + innerRate(s.gear.seg, mid, heavy, C) * dt, 360);
    const face = (yaw, rate) => { boss.yaw = turnToward(boss.yaw, yaw, rate * RAD * dt); };
    const at = p => (dist(p, boss) > 1e-6 ? Math.atan2(p.x - boss.x, p.z - boss.z) : boss.yaw);
    const tgt = target();
    if (m && !m.locked) {                                             // 前搖：轉向出招時選定的目標
      const aim = s.players.find(p => p.id === m.targetId && p.alive);
      if (aim) { if (C.MOVES[m.id].charge) face(at(aim) + Math.PI, C.GRIND_TURN_DEG_S); else face(at(aim), C.WINDUP_TURN_DEG_S); }
    } else if (m?.from && s.t > m.impact) {                           // 碾撞：倒退衝撞，再轉回身
      const { x0, z0, x1, z1 } = m.zones[0], len = Math.hypot(x1 - x0, z1 - z0), span = def().hits[1];
      const k = len > 0 ? Math.min(1, (s.t - m.impact) * def().charge / span / len) : 0;
      boss.x = x0 + (x1 - x0) * k; boss.z = z0 + (z1 - z0) * k;
      if (boss.state === 'RECOVERY' && tgt) face(at(tgt), C.GRIND_RECOVER_TURN_DEG_S);
    } else if (boss.state === 'IDLE' && tgt) {
      const plan = chasePlan(boss, tgt, C);
      Object.assign(boss, walkToward(boss, plan.stop, C.WALK_M_S * dt));
      face(plan.yaw, C.IDLE_TURN_DEG_S);
    } else if (boss.state === 'TRANSITION_P3') {
      const home = { x: 0, z: 0 };
      if (dist(boss, home) > 1e-6) { face(at(home), C.IDLE_TURN_DEG_S); Object.assign(boss, walkToward(boss, home, C.RETURN_M_S * dt)); }
      else if (tgt) face(at(tgt), C.IDLE_TURN_DEG_S);
    } else if (tgt && !m && (boss.state === 'ARMED' || (boss.state === 'TRANSITION_P2' && s.phase === 2))) face(at(tgt), C.IDLE_TURN_DEG_S);
  }

  /** 處理時刻 now 的所有邊界。順序固定：輸入 → 拔插劍完成 → 招式與狀態 → 齒輪換段 → 整點上膛 → 上發條 → 起手。 */
  function processAt(now, queue, rejected) {
    const due = t => t !== null && t !== undefined && t <= now + EPS;
    const tick = tickDue(), hushBefore = s.hush, seg = s.gear.seg, first = s.outbox.length;
    while (queue.length && due(queue[0].at)) {
      const { a, at } = queue.shift(), reason = act(a, at);
      if (reason) rejected.push({ action: a, reason });
    }
    ops.finishPulls(now, EPS);
    if (s.insert && due(s.insert.end)) finishInsert(s.insert.end);
    if (s.script && s.script.i < T2.length && due(s.script.H + T2[s.script.i][0])) { const [t, run] = T2[s.script.i++]; run(s.script.H + t); }
    if (s.move && due(lockAt(s.move))) { s.move.zones = shapes(); s.move.locked = true; }
    if (s.move && due(nextHit(s.move))) hit(nextHit(s.move));
    if (due(s.p3?.arriveAt)) s.p3.arriveAt = null;                     // 走回中央：只切段，下一段才改成轉向目標
    if (due(s.p3?.hushAt)) {
      const at = s.p3.hushAt, until = at + C.WIND_HUSH_S;
      s.p3.hushAt = null;
      s.hush = { reason: 'wind', from: at, until };
      emit('hush_start', at, { reason: 'wind', until });
      beginMove('full_swing', at, s.boss.end + C.MOVES.full_swing.windup);
    }
    if (due(s.boss.end)) endState(s.boss.end);
    if (s.gear.seg.kind !== 'coast' && due(s.gear.seg.end)) endGear(s.gear.seg.end);
    if (s.boss.state === 'IDLE' && s.phase === 2 && s.pendingP3) startP3(now);
    if (s.hourNext !== null && due(s.hourNext - C.HUSH_S)) checkHour(s.hourNext - C.HUSH_S);
    if (s.boss.state === 'IDLE' && s.phase === 3 && due(s.p3.nextWind)) startWind(s.p3.nextWind);
    if (s.boss.state === 'IDLE' && due(s.grid)) tryMove(s.grid);
    // 過齒聲：屬於這一刻之前的那一段，排在同一刻其他事件的前面
    if (tick && due(tick.at)) {
      if (s.gear.seg === seg) s.gear.n++;
      const quiet = [hushBefore, s.hush].some(h => h && tick.at >= h.from - EPS && tick.at <= h.until + EPS);
      if (!quiet && !s.gear.broken.includes(tick.tooth)) s.outbox.splice(first, 0, { type: seg.kind === 'winding' ? 'ratchet' : 'tick', at: tick.at, tooth: tick.tooth, rate: gearRate(seg, tick.at, C) });
    }
  }

  function setPlayers(list) {
    if (list) s.players = list.map(p => ({ id: p.id, x: p.x, z: p.z, alive: p.alive !== false, threat: Number.isFinite(p.threat) ? p.threat : 0 }));
    ops.follow(s.t);
    const none = !target();
    if (none && !s.noTargets && s.status !== 'dead') emit('no_targets', s.t);
    s.noTargets = none;
    s.boss.targetId = target()?.id ?? null;
  }

  // ---- 對外的唯讀快照 ----
  function view() {
    const { boss, gear, move: m, t } = s, f = facing(boss.yaw), period = C.PERIOD_S;
    const intro = boss.state === 'INTRO', over = boss.state === 'DEATH' || boss.state === 'DEAD', offset = offsetOf(s.phase, C);
    const nextHour = intro ? s.hourNext : s.script ? s.script.H + C.T2_TOTAL_S : gridCeil(t, period, offset);
    const armable = over || s.phase === 3 ? false : s.script !== null || s.armedHour === nextHour
      || (s.hourNext !== null && s.hourNext <= nextHour && (intro || (gear.inSyncAt !== null && gear.inSyncAt <= nextHour - C.HUSH_S + EPS)));
    const heavy = m && boss.state === 'TELEGRAPH' && C.MOVES[m.id].heavy ? 1 + (C.HEAVY_INNER_MULT - 1) * (t - m.t0) / (m.impact - m.t0) : 1;
    return {
      megaT: t, status: s.status, phase: s.phase, hp: s.hp, hpMax: s.hpMax, bar: bar(), damageTakenMult: damageMult(),
      boss: { x: boss.x, z: boss.z, fx: f.fx, fz: f.fz, state: boss.state, stateT: t - boss.since, targetId: boss.targetId, move: m && { id: m.id, t0: m.t0, hitIndex: m.hit } },
      gear: {
        outerDeg: gearDeg(gear.seg, t, C), innerDeg: gear.innerDeg, outerRate: gearRate(gear.seg, t, C), innerRate: innerRate(gear.seg, t, heavy, C),
        mode: gear.seg.kind, inSync: gear.seg.kind === 'lattice', inSyncAt: gear.inSyncAt, lagDeg: intro || over ? 0 : lagDeg(gear.seg, t, C),
        hush: s.hush !== null, slotOpen: gear.slotOpen, lodged: lodged().length, brokenTeeth: [...gear.broken],
      },
      clock: { offset, megaPhase: mod(t, period), nextHour, nextHourArmable: armable },
      telegraph: m && nextHit(m) !== null ? { move: m.id, impactAt: nextHit(m), shapes: m.zones ? clone(m.zones) : shapes() } : null,
      swords: s.swords.map(w => ({ ...w })), swordsLeft: swordsLeft(s.swords),
      p3: s.p3 && { windStart: s.p3.windStart, nextWind: s.p3.nextWind, jamsNeeded: s.jamsNeeded },
    };
  }

  return {
    /** 開戰。players 的人數決定 P3 需要幾柄劍。fight_start 會在第一次 step 的 events 裡。 */
    start({ megaT, players = [] } = {}) {
      if (s.status !== 'idle') return fail('already_started');
      if (!Number.isFinite(megaT)) return fail('bad_time');
      if (!validPlayers(players)) return fail('bad_players');
      const first = gridCeil(megaT + C.INTRO_MIN_S, C.PERIOD_S);
      Object.assign(s, { status: 'intro', t: megaT, jamsNeeded: Math.min(C.JAMS_MAX, Math.max(1, players.length)), hourNext: first + C.PERIOD_S });
      setGear(frozen(megaT, 0, 1));
      Object.assign(s.boss, { state: 'INTRO', since: megaT, end: first });
      emit('fight_start', megaT, { firstBeat: first });
      setPlayers(players);
      return { ok: true, firstBeat: first };
    },
    /** 推進 dt 秒。players 省略時沿用上一次；actions 的 at 落在 (megaT, megaT+dt] 時於該刻生效，省略為這一步的起點。 */
    step(dt, { players, actions = [] } = {}) {
      const bad = s.status === 'idle' ? 'not_started' : !(Number.isFinite(dt) && dt >= 0) ? 'bad_dt'
        : players !== undefined && !validPlayers(players) ? 'bad_players' : !Array.isArray(actions) ? 'bad_actions' : null;
      if (bad) return { ...fail(bad), state: view(), events: [], rejected: [] };
      const t0 = s.t, t1 = t0 + dt, rejected = [];
      const queue = actions.map(a => ({ a: a ?? {}, at: Number.isFinite(a?.at) ? Math.min(t1, Math.max(t0, a.at)) : t0 })).sort((p, q) => p.at - q.at);
      setPlayers(players);
      for (let guard = 0, now; (now = nextTime(queue)) <= t1; guard++) {
        if (guard > 1e5) throw new Error(`kronos: no progress at ${now}`);
        advance(now);
        processAt(now, queue, rejected);
      }
      advance(t1);
      s.boss.targetId = target()?.id ?? null;
      const events = clone(s.outbox);
      s.outbox = [];
      return { ok: true, state: view(), events, rejected };
    },
    state: view,
    /** 純 JSON。rng 的狀態不在裡面：要重現同一場，還原後先把同種子的 rng 空轉 rngDraws 次。 */
    snapshot: () => clone(s),
    restore(data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('bad_snapshot');
      if (data.v !== VERSION) return fail('bad_version');
      if (data.overrides !== overrides || data.hpMax !== hpMax) return fail('constants_mismatch');
      if (!validSnapshot(data, C)) return fail('bad_snapshot');
      const copy = clone(data);
      for (const k of Object.keys(s)) s[k] = copy[k];
      return { ok: true };
    },
  };
}
