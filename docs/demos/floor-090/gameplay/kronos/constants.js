// 克羅諾斯巨像戰鬥的全部可調數值。依據 floors/floor-090/proposals/boss-kronos-mechanics.md（r2，提案，層主未定案）。
// 單位：秒、公尺、度。createKronosFight({ constants }) 可覆寫任何一項；巢狀物件只需給要改的欄位。

// 週期
export const PERIOD_S = 12;                    // 等於 FLOOR_META.pendulumPeriodS
export const TOOTH_S = 0.5;
export const OUTER_TEETH = 24;
export const INNER_TEETH = 16;

// 血量
export const HP_MAX = 21_500_000;
export const HP_BARS = 10;
export const P2_HP = 0.6;
export const P3_HP = 0.3;

// 轉速（度／秒）
export const OUTER_DEG_S = 30;
export const INNER_DEG_S = 45;
export const RESYNC_MULT = 2;
export const RESYNC_WAIT_LAG_DEG = 240;        // 落後超過這個角度就原地等格線繞過來
export const HEAVY_INNER_MULT = 3;             // 重擊前搖期間內輪由 1 倍線性加到 3 倍

// 整點
export const HUSH_S = 1.5;
export const MIN_WINDUP_S = 0.95;              // 高危招式前搖紅線；覆寫招式時低於此值會被拒絕

// 卡齒
export const PULL_S = 1.0;
export const PULL_RANGE = 2.0;
export const PULL_DRIFT = 0.5;
export const PICKUP_RANGE = 2.0;
export const INSERT_S = 0.8;
export const INSERT_RANGE = 2.5;               // 從咬合點量起
export const MESH_BACK_OFFSET = 1.2;
export const SEIZE_S = 4.0;
export const SEIZE_DMG_MULT = 1.3;

// P1 → P2 轉場（從最後一次正拍落斧起算）
export const T2_RUN_S = 2.5;
export const T2_HALT_S = 1.0;
export const T2_SLOT_OPEN_S = 3.0;
export const T2_TOTAL_S = 6.0;

// P3
export const WIND_S = 12;
export const WIND_PERIOD_S = 24;
export const WIND_HUSH_S = 1.8;
export const WIND_SETTLE_S = 1.0;              // 走回中央後至少停這麼久才上發條
export const WIND_DEG_S = 60;                  // 上發條起始轉速
export const WIND_ACCEL = 10;                  // 度／秒²：12 秒 60 → 180，恰 4 圈
export const WIND_INNER_DEG_S = 90;
export const WIND_INNER_ACCEL = 15;
export const RELEASE_S = 3.0;
export const RELEASE_DEG_S = 720;              // 3 秒內減到 0，恰 3 圈
export const RELEASE_INNER_DEG_S = -1080;
export const BACKLASH_S = 6.0;
export const BACKLASH_DMG_MULT = 1.3;
export const TEETH_PER_BACKLASH = 3;
export const JAMS_MAX = 3;

// 開場與終局
export const INTRO_MIN_S = 3.0;
export const FINALE_MIN_S = 6.0;

// 移動
export const IDLE_TURN_DEG_S = 120;
export const WALK_M_S = 3.5;
export const KEEP_DISTANCE_M = 4.0;
export const ARENA_RADIUS_M = 30;
export const WINDUP_TURN_DEG_S = 60;
export const LOCK_S = 0.40;
export const RETURN_M_S = 6.0;
// 齒背碾撞要轉身背對目標：60°/s 在鎖定前的 0.85 秒只轉得了 51°，所以這一招另給轉速（180° / 0.85 s 進位）。
export const GRIND_TURN_DEG_S = 212;
export const GRIND_RECOVER_TURN_DEG_S = 150;   // 收招 1.20 秒轉回 180°

export const PARRY_WINDOW_S = 0.15;
export const GAP_S = { 1: 1.0, 2: 0, 3: 0 };

// 劍環：64 格中標為刻度劍的 24 格；座標公式與 world/outskirts-and-boss.js 的 cairnSwords 相同
export const SWORD_RING_SLOTS = 64;
export const SWORD_RING_RADIUS = 34;
export const SWORD_RING_STAGGER = 1.8;
export const SWORD_SLOTS = [3, 6, 8, 11, 13, 16, 18, 21, 23, 26, 28, 31, 33, 36, 38, 41, 43, 46, 48, 51, 53, 56, 58, 61];
export const BREAK_ORDER = [12, 11, 13, 10, 14, 9, 15, 8, 16, 7, 17, 6, 18, 5, 19, 4, 20, 3, 21, 2, 22, 1, 23];

/**
 * 招式表。windup 前搖；hits 各段命中時刻（從第一段起算）；tail 最後一段之後的收尾，after 是收尾狀態。
 * 全長＝windup + hits 最後一項 + tail。full_swing 的時間從上發條結束起算，前搖是上發條最後 1.80 秒。
 * once：同一人一次出招只算一次。heavy：前搖期間內輪加速。
 */
export const MOVES = {
  hour_drop: { windup: 1.50, hits: [0], tail: 1.25, after: 'EMBEDDED',
    zones: [{ shape: { type: 'rect', start: 1, length: 9, width: 3 }, dmgPct: [30, 38], kind: 'slash_blunt', flags: { shieldHeavy: true } }] },
  half_drop: { windup: 0.95, hits: [0], tail: 1.00, after: 'EMBEDDED',
    zones: [{ shape: { type: 'rect', start: 1, length: 9, width: 3 }, dmgPct: [36, 46], kind: 'slash_blunt', flags: { shieldHeavy: true } }] },
  pendulum_sweep: { windup: 1.40, hits: [0], tail: 1.00, after: 'RECOVERY', heavy: true, parry: true,
    zones: [{ shape: { type: 'sector', r: 7, deg: 200 }, dmgPct: [24, 32], kind: 'slash', flags: { parryable: true } }] },
  gear_back_grind: { windup: 1.25, hits: [0, 0.8], tail: 1.20, after: 'RECOVERY', heavy: true, once: true, charge: 10,
    zones: [{ shape: { type: 'capsule', r: 1.7 }, dmgPct: [20, 28], kind: 'blunt', flags: { weaponWearX2: true } }] },
  twin_ring_grind: { windup: 1.35, hits: [0, 0.5, 1.0, 1.5, 2.0, 2.5], tail: 1.35, after: 'STAGGER', heavy: true,
    zones: [{ shape: { type: 'circle', r: 5 }, dmgPct: [16, 22], kind: 'slash', flags: {} }] },
  pendulum_return: { windup: 1.50, hits: [0, 1.0], tail: 1.40, after: 'RECOVERY', heavy: true, once: true,
    zones: [{ shape: { type: 'sector', r: 7, deg: 270 }, dmgPct: [42, 52], kind: 'slash', flags: {} }] },
  full_swing: { windup: 0.50, hits: [0, 1.0], tail: 1.00, after: 'FULL_SWING',
    zones: [
      { shape: { type: 'circle', r: 7 }, dmgPct: [58, 74], kind: 'slash', flags: { knockbackM: 6 } },
      { shape: { type: 'ring', r0: 7, r1: 12 }, dmgPct: [8, 12], kind: 'debris', flags: { shieldable: true } },
    ] },
};
export const HOUR_MOVE = { 1: 'hour_drop', 2: 'half_drop' };
export const POOL = {
  1: ['pendulum_sweep', 'gear_back_grind'],
  2: ['twin_ring_grind', 'pendulum_return'],
  3: ['twin_ring_grind', 'pendulum_return'],
};

const deepFreeze = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };
export const DEFAULTS = deepFreeze({
  PERIOD_S, TOOTH_S, OUTER_TEETH, INNER_TEETH, HP_MAX, HP_BARS, P2_HP, P3_HP, OUTER_DEG_S, INNER_DEG_S, RESYNC_MULT,
  RESYNC_WAIT_LAG_DEG, HEAVY_INNER_MULT, HUSH_S, MIN_WINDUP_S, PULL_S, PULL_RANGE, PULL_DRIFT, PICKUP_RANGE, INSERT_S,
  INSERT_RANGE, MESH_BACK_OFFSET, SEIZE_S, SEIZE_DMG_MULT, T2_RUN_S, T2_HALT_S, T2_SLOT_OPEN_S, T2_TOTAL_S, WIND_S,
  WIND_PERIOD_S, WIND_HUSH_S, WIND_SETTLE_S, WIND_DEG_S, WIND_ACCEL, WIND_INNER_DEG_S, WIND_INNER_ACCEL, RELEASE_S,
  RELEASE_DEG_S, RELEASE_INNER_DEG_S, BACKLASH_S, BACKLASH_DMG_MULT, TEETH_PER_BACKLASH, JAMS_MAX, INTRO_MIN_S,
  FINALE_MIN_S, IDLE_TURN_DEG_S, WALK_M_S, KEEP_DISTANCE_M, ARENA_RADIUS_M, WINDUP_TURN_DEG_S, LOCK_S, RETURN_M_S,
  GRIND_TURN_DEG_S, GRIND_RECOVER_TURN_DEG_S, PARRY_WINDOW_S, GAP_S, SWORD_RING_SLOTS, SWORD_RING_RADIUS,
  SWORD_RING_STAGGER, SWORD_SLOTS, BREAK_ORDER, MOVES, HOUR_MOVE, POOL,
});

const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (!(k in base) || typeof v !== typeof base[k] || Array.isArray(v) !== Array.isArray(base[k])) return null;
    if (typeof v === 'number' && !Number.isFinite(v)) return null;
    if (plain(base[k]) && !plain(v)) return null;                  // null 不當成「沒有覆寫」
    out[k] = plain(base[k]) ? merge(base[k], v) : v;
    if (out[k] === null) return null;
  }
  return out;
}
/** 套用覆寫並檢查彼此相依的數值；不合法回傳 null。 */
export function resolveConstants(over = {}) {
  if (!plain(over)) return null;
  const C = merge(DEFAULTS, over);
  if (!C) return null;
  const turn = (v, n) => Math.abs(v / n - Math.round(v / n)) < 1e-9;
  const positive = ['PERIOD_S', 'TOOTH_S', 'OUTER_TEETH', 'OUTER_DEG_S', 'HP_MAX', 'HP_BARS', 'WIND_S', 'WIND_ACCEL', 'RELEASE_S', 'RETURN_M_S', 'SWORD_RING_SLOTS'];
  if (!positive.every(k => C[k] > 0)) return null;                                             // 除數與推進時間的量
  const ok = C.OUTER_DEG_S * C.PERIOD_S === 360 && C.TOOTH_S * C.OUTER_TEETH === C.PERIOD_S     // 一圈一週期
    && turn(C.WIND_DEG_S * C.WIND_S + C.WIND_ACCEL * C.WIND_S ** 2 / 2, 360)                   // 上發條、放開都是整圈
    && turn(C.RELEASE_DEG_S * C.RELEASE_S / 2, 360)
    && turn(C.WIND_S, C.PERIOD_S) && turn(C.WIND_PERIOD_S, C.PERIOD_S)
    && C.RESYNC_MULT > 1 && C.WIND_PERIOD_S > C.WIND_S                                         // 1 倍速永遠追不上格線
    && C.SEIZE_S >= 0 && C.BACKLASH_S >= 0 && C.WIND_HUSH_S >= 0 && C.WIND_HUSH_S <= C.WIND_S
    && C.BREAK_ORDER.every(t => Number.isInteger(t) && t >= 1 && t < C.OUTER_TEETH)            // 零點齒不會斷
    && C.BACKLASH_S <= C.WIND_PERIOD_S - C.WIND_S                                              // 反噬不會壓到下一次上發條
    && C.T2_TOTAL_S === C.PERIOD_S / 2 && C.T2_RUN_S * 2 + C.T2_HALT_S === C.T2_TOTAL_S        // 走幾齒退幾齒
    && Object.entries(C.MOVES).every(([id, m]) => id === 'full_swing' || m.windup >= C.MIN_WINDUP_S)
    && C.MOVES.full_swing.windup + C.WIND_HUSH_S >= C.MIN_WINDUP_S
    && Object.values(C.HOUR_MOVE).every(id => C.MOVES[id]?.windup <= C.HUSH_S)
    && Object.values(C.POOL).every(p => p.length === 2 && p.every(id => C.MOVES[id]));
  return ok ? C : null;
}
