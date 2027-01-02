// 零度調音室：巨擺心跳在夾層留下三個餘音，在對的時刻敲對三根柱把它們抵掉，房間安靜 4 秒就解開。
// 純邏輯，不含畫面與聲音。時間 megaT（秒）由呼叫端給；輸入錯誤回傳 { ok:false, reason }，不丟錯。
// 依據 floors/floor-090/proposals/quest-npc-puzzle.md §3（提案，層主未定案）。

const VERSION = 1, TYPE = 'tuning-room', EPS = 1e-9;
const fail = reason => ({ ok: false, reason });
const clone = o => JSON.parse(JSON.stringify(o));

export const DEFAULTS = Object.freeze({
  periodS: 12,                                   // 等於 FLOOR_META.pendulumPeriodS
  pulseDelayS: 0.08,                             // 心跳傳到夾層的延遲
  halfLifeS: 2.0,
  partials: Object.freeze([[38, 8], [76, 4], [114, 2]].map(([hz, amp]) => Object.freeze({ hz, amp }))),
  pillars: Object.freeze([19, 38, 57, 76, 114, 152]),
  strikeAmp: 1,
  tolS: 0.25,
  quietHoldS: 4.0,
  wearPerMiss: 1,
  hintAfter: 3,                                  // 0 表示不開放提示
});

function validOptions(o) {
  const num = (v, min) => Number.isFinite(v) && v >= min;
  return Object.keys(o).every(k => k in DEFAULTS)
    && ['periodS', 'halfLifeS', 'strikeAmp', 'quietHoldS'].every(k => num(o[k], EPS))
    && ['pulseDelayS', 'tolS', 'wearPerMiss', 'hintAfter'].every(k => num(o[k], 0))
    && Array.isArray(o.pillars) && o.pillars.length > 0 && o.pillars.every(hz => num(hz, EPS))
    && Array.isArray(o.partials) && o.partials.length > 0 && o.partials.every(p => p && o.pillars.includes(p.hz) && num(p.amp, o.strikeAmp))
    && new Set(o.partials.map(p => p.hz)).size === o.partials.length;   // 同頻率出現兩次，第二個永遠抵不掉
}

/** carry.fails：換頁後沿用先前的失敗次數，提示門檻接著算。 */
export function createTuningRoom(options = {}, carry = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) return fail('bad_options');
  const O = { ...DEFAULTS, ...options };
  if (!validOptions(O)) return fail('bad_options');
  const fails = carry && typeof carry === 'object' ? (carry.fails === undefined ? 0 : carry.fails) : null;
  if (!Number.isInteger(fails) || fails < 0) return fail('bad_fails');

  /** 該柱對的時刻：餘音衰減到與一下敲擊等強。不在餘音裡的柱回傳 null。 */
  const tauStar = hz => { const p = O.partials.find(q => q.hz === hz); return p ? O.halfLifeS * Math.log2(p.amp / O.strikeAmp) : null; };
  const cycleAt = t => Math.floor((t - O.pulseDelayS + EPS) / O.periodS);
  const pulseAt = cycle => cycle * O.periodS + O.pulseDelayS;
  const tauAt = t => Math.max(0, t - pulseAt(cycleAt(t)));
  const decay = (amp, from, to) => amp * 2 ** (-(to - from) / O.halfLifeS);

  // amp 帶正負號：敲擊與餘音反相，過頭就變負；對外只給絕對值。each = { hz, amp, at, cancelled }
  const s = { lastT: null, cycleIndex: null, partials: [], foreign: [], struck: [], spoiled: false, quietSince: null, fails, status: 'playing', pending: [] };
  const emit = (type, at, data = {}) => s.pending.push({ type, at, cycleIndex: s.cycleIndex, ...data });
  function openCycle(index) {
    Object.assign(s, { cycleIndex: index, foreign: [], struck: [], spoiled: false, quietSince: null });
    s.partials = O.partials.map(p => ({ hz: p.hz, amp: p.amp, at: pulseAt(index), cancelled: false }));
  }
  openCycle(0);

  /** 推進到 t：依先後處理「安靜滿 4 秒」與「下一聲心跳」。一次跨過好幾個週期時直接到最新的那一個，只發它的 pulse。 */
  function advance(t) {
    if (s.lastT === null) {                                          // 第一次呼叫：從目前這個週期接著玩，剛好在起點才發 pulse
      openCycle(cycleAt(t));
      if (Math.abs(t - pulseAt(s.cycleIndex)) < EPS) emit('pulse', pulseAt(s.cycleIndex));
    }
    s.lastT = t;
    if (s.status !== 'playing') return;
    if (s.quietSince !== null) {
      const quiet = s.quietSince + O.quietHoldS;
      if (quiet < pulseAt(s.cycleIndex + 1) && quiet <= t + EPS) { s.status = 'solved'; emit('solved', quiet); return; }
    }
    const latest = cycleAt(t);
    if (latest > s.cycleIndex) { openCycle(latest); emit('pulse', pulseAt(latest)); }
  }
  function spoil(at, reason) {
    s.quietSince = null;
    if (s.spoiled) return;
    s.spoiled = true;
    s.fails++;
    emit('cycle_spoiled', at, { reason });
  }

  const room = {
    type: TYPE,
    opts: Object.freeze({ ...O }),
    /** 每幀呼叫一次。回傳上次呼叫之後的事件：pulse、quiet_start、cycle_spoiled、solved。時間倒退或不是數字時不動作。 */
    update(megaT) {
      if (Number.isFinite(megaT) && (s.lastT === null || megaT >= s.lastT)) advance(megaT);
      const out = s.pending;
      s.pending = [];
      return out;
    },
    /** 敲一下。tool：'weapon' 失手耗損武器；'km_hammer' 不耗損。 */
    strike(hz, megaT, opts = {}) {
      if (!opts || typeof opts !== 'object' || Array.isArray(opts)) return fail('bad_tool');
      const { tool = 'weapon' } = opts;
      if (!Number.isFinite(megaT)) return fail('bad_time');
      if (s.lastT !== null && megaT < s.lastT) return fail('time_reversed');
      if (!O.pillars.includes(hz)) return fail('bad_pillar');
      if (tool !== 'weapon' && tool !== 'km_hammer') return fail('bad_tool');
      if (s.status === 'playing') advance(megaT);
      if (s.status !== 'playing') return fail('finished');

      const best = tauStar(hz), errorS = best === null ? null : tauAt(megaT) - best;
      const result = s.quietSince !== null ? 'broke_silence' : best === null ? 'foreign' : s.struck.includes(hz) ? 'repeat'
        : Math.abs(errorS) <= O.tolS + EPS ? 'matched' : errorS < 0 ? 'early' : 'late';
      const matched = result === 'matched';
      // 殘餘強度：抵掉歸零，其餘是反相疊加後的剩餘
      const list = best === null ? s.foreign : s.partials;
      let tone = list.find(p => p.hz === hz);
      if (!tone) { tone = { hz, amp: 0, at: megaT, cancelled: false }; list.push(tone); }
      tone.amp = matched ? 0 : decay(tone.amp, tone.at, megaT) - O.strikeAmp;
      tone.at = megaT;
      tone.cancelled = matched;
      if (!s.struck.includes(hz)) s.struck.push(hz);

      if (!matched) spoil(megaT, result);
      const counted = matched && !s.spoiled;
      if (counted && s.partials.every(p => p.cancelled)) { s.quietSince = megaT; emit('quiet_start', megaT, { until: megaT + O.quietHoldS }); }
      return {
        ok: true, result, counted, errorS,
        frost: matched ? 0 : result === 'early' || result === 'late' ? Math.min(3, Math.ceil(Math.abs(errorS) / 2.0 - EPS)) : 3,
        wear: matched || tool === 'km_hammer' ? 0 : O.wearPerMiss,
      };
    },
    /** 銅錘的震感：只看柱與時刻，不算敲擊。 */
    feel(hz, megaT) {
      const best = tauStar(hz);
      if (best === null || !Number.isFinite(megaT)) return 'none';
      return Math.abs(tauAt(megaT) - best) <= O.tolS + EPS ? 'double' : 'single';
    },
    canHint: () => O.hintAfter > 0 && s.fails >= O.hintAfter && s.status === 'playing',
    hint() {
      if (!room.canHint()) return fail('hint_locked');
      return { ok: true, order: O.partials.map(p => p.hz).sort((a, b) => tauStar(a) - tauStar(b)), halfLifeS: O.halfLifeS };
    },
    get state() {
      const now = s.lastT ?? pulseAt(s.cycleIndex), level = p => Math.abs(decay(p.amp, p.at, Math.max(now, p.at)));
      return {
        cycleIndex: s.cycleIndex, tau: tauAt(now), partials: s.partials.map(p => ({ hz: p.hz, amp: level(p), cancelled: p.cancelled })),
        foreign: s.foreign.map(p => ({ hz: p.hz, amp: level(p) })), struck: [...s.struck], spoiled: s.spoiled, quietSince: s.quietSince, fails: s.fails, status: s.status,
      };
    },
    result: () => ({ done: s.status === 'solved', status: s.status, fails: s.fails, skipped: false }),
    toJSON: () => ({ v: VERSION, type: TYPE, opts: clone(O), state: clone(s) }),
    /** 給 loadTuningRoom 用。 */
    load(state) {
      if (!validState(state, O)) return fail('bad_state');
      Object.assign(s, clone(state));
      return { ok: true };
    },
  };
  return room;
}

function validState(d, O) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
  const num = Number.isFinite, orNull = v => v === null || num(v);
  const tone = p => p && num(p.hz) && num(p.amp) && num(p.at) && typeof p.cancelled === 'boolean';
  return orNull(d.lastT) && orNull(d.quietSince) && Number.isInteger(d.cycleIndex) && Number.isInteger(d.fails) && d.fails >= 0
    && typeof d.spoiled === 'boolean' && ['playing', 'solved'].includes(d.status)
    && Array.isArray(d.partials) && d.partials.length === O.partials.length && d.partials.every((p, i) => tone(p) && p.hz === O.partials[i].hz)
    && Array.isArray(d.foreign) && d.foreign.every(tone) && Array.isArray(d.struck) && d.struck.every(hz => O.pillars.includes(hz))
    && Array.isArray(d.pending) && d.pending.every(e => e && typeof e.type === 'string' && num(e.at));
}

/** 讀檔。版本、型別、設定或內容不符回傳 { ok:false, reason }，不丟錯。 */
export function loadTuningRoom(data) {
  if (!data || typeof data !== 'object' || data.v !== VERSION) return fail('bad_version');
  if (data.type !== TYPE) return fail('bad_type');
  const room = createTuningRoom(data.opts);
  if (room.ok === false) return room;
  const r = room.load(data.state);
  return r.ok ? room : r;
}
