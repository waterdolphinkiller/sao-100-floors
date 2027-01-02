// 巨像的時鐘：整點格線與外輪角度。外輪是分段函數，每段都是時間的一次或二次式，段與段在邊界連續。
// 角度：零點齒在正上方為 0，從背後看順時針為正，範圍 [0, 360)。時間一律是巨擺時鐘 megaT（秒）。

const EPS = 1e-6;
export const mod = (a, n) => ((a % n) + n) % n;
/** 整點格線的偏移：P1 咬去程（心跳），P2、P3 咬回程（心跳後半個週期）。 */
export const offsetOf = (phase, C) => (phase === 1 ? 0 : C.PERIOD_S / 2);
/** 第一個 ≥ t 且落在 offset + n·period 上的時刻。 */
export const gridCeil = (t, period, offset = 0) => Math.ceil((t - offset) / period - EPS) * period + offset;
/** 目前所在格線週期的編號，用來判斷「同一週期」。 */
export const cycleOf = (t, phase, C) => Math.floor((t - offsetOf(phase, C)) / C.PERIOD_S + EPS);

/** 齒輪「該在」的角度。 */
export function latticeDeg(phase, t, C) {
  const turned = C.OUTER_DEG_S * mod(t - offsetOf(phase, C), C.PERIOD_S);
  return mod(phase === 1 ? turned : 360 - turned, 360);
}
const direction = phase => (phase === 1 ? 1 : -1);

// ---- 分段 ----
export const lattice = (t0, phase) => ({ kind: 'lattice', t0, phase, end: null });
export const frozen = (t0, deg0, phase) => ({ kind: 'frozen', t0, deg0, phase, end: null });
/** 上發條：恰好 4 圈再補上 deg0，結束時回到 0。 */
export function winding(t0, deg0, phase, C) {
  const whole = C.WIND_DEG_S * C.WIND_S + C.WIND_ACCEL * C.WIND_S ** 2 / 2;
  return { kind: 'winding', t0, deg0, phase, k: 1 + deg0 / whole, end: t0 + C.WIND_S };
}
export const release = (t0, phase, C) => ({ kind: 'release', t0, deg0: 0, phase, end: t0 + C.RELEASE_S });
/** 終局：從 deg0 往前轉到 0 再多一圈，在對齊的心跳 end 停下。 */
export function coast(t0, deg0, phase, end) {
  const total = mod(360 - deg0, 360) + 360;
  return { kind: 'coast', t0, deg0, phase, w0: 2 * total / (end - t0), end };
}
/** 追拍：落後不多就 2 倍速追，落後太多就原地等格線繞過來。 */
export function makeResync(deg0, t0, phase, C) {
  const lag = mod(direction(phase) * (latticeDeg(phase, t0, C) - deg0), 360);
  const wait = lag > C.RESYNC_WAIT_LAG_DEG + EPS;
  const end = t0 + (wait ? (360 - lag) / C.OUTER_DEG_S : lag / (C.OUTER_DEG_S * (C.RESYNC_MULT - 1)));
  return { kind: 'resync', t0, deg0, phase, wait, end };
}

/** 外輪角度。 */
export function gearDeg(seg, t, C) {
  const u = t - seg.t0;
  switch (seg.kind) {
    case 'lattice': return latticeDeg(seg.phase, t, C);
    case 'frozen': return seg.deg0;
    case 'resync': return mod(seg.deg0 + gearRate(seg, t, C) * u, 360);
    case 'winding': return mod(seg.deg0 - seg.k * (C.WIND_DEG_S * u + C.WIND_ACCEL * u * u / 2), 360);
    case 'release': return mod(C.RELEASE_DEG_S * u - C.RELEASE_DEG_S / (2 * C.RELEASE_S) * u * u, 360);
    case 'coast': return mod(seg.deg0 + seg.w0 * u - seg.w0 / (2 * (seg.end - seg.t0)) * u * u, 360);
    default: throw new Error(`unknown gear segment ${seg.kind}`);
  }
}
/** 外輪轉速（度／秒，含方向）。 */
export function gearRate(seg, t, C) {
  const u = t - seg.t0;
  switch (seg.kind) {
    case 'lattice': return direction(seg.phase) * C.OUTER_DEG_S;
    case 'frozen': return 0;
    case 'resync': return seg.wait ? 0 : direction(seg.phase) * C.OUTER_DEG_S * C.RESYNC_MULT;
    case 'winding': return -seg.k * (C.WIND_DEG_S + C.WIND_ACCEL * u);
    case 'release': return C.RELEASE_DEG_S * (1 - u / C.RELEASE_S);
    case 'coast': return seg.w0 * (1 - u / (seg.end - seg.t0));
    default: throw new Error(`unknown gear segment ${seg.kind}`);
  }
}
/** 內輪轉速（只供顯示）。heavy 是重擊前搖倍率。 */
export function innerRate(seg, t, heavy, C) {
  const u = t - seg.t0;
  switch (seg.kind) {
    case 'lattice': return -direction(seg.phase) * C.INNER_DEG_S * heavy;
    case 'resync': return seg.wait ? 0 : -direction(seg.phase) * C.INNER_DEG_S * C.RESYNC_MULT * heavy;
    case 'winding': return seg.k * (C.WIND_INNER_DEG_S + C.WIND_INNER_ACCEL * u);
    case 'release': return C.RELEASE_INNER_DEG_S * (1 - u / C.RELEASE_S);
    case 'coast': return -gearRate(seg, t, C) * C.INNER_DEG_S / C.OUTER_DEG_S;
    default: return 0;
  }
}
/** 朝行進方向落後格線幾度。 */
export function lagDeg(seg, t, C) {
  if (seg.kind === 'lattice') return 0;
  const lag = mod(direction(seg.phase) * (latticeDeg(seg.phase, t, C) - gearDeg(seg, t, C)), 360);
  return lag > 360 - EPS ? 0 : lag;
}

/**
 * 該段第 n 次（從 0 起）過齒的精確時刻與齒號；不發聲的段回傳 null。起點本身不算過齒，終點算。
 * 用反函數求，不逐幀比較。
 */
export function nextTick(seg, n, C) {
  const step = 360 / C.OUTER_TEETH;
  const toothAt = deg => mod(Math.round(deg / step), C.OUTER_TEETH);
  if (seg.kind === 'lattice') {
    const offset = offsetOf(seg.phase, C);
    const at = offset + (Math.floor((seg.t0 - offset) / C.TOOTH_S + EPS) + 1 + n) * C.TOOTH_S;
    return { at, tooth: toothAt(latticeDeg(seg.phase, at, C)) };
  }
  if (seg.kind !== 'winding' && (seg.kind !== 'resync' || seg.wait)) return null;
  const dir = seg.kind === 'winding' ? -1 : direction(seg.phase);
  const part = mod(seg.deg0, step);                                  // 已越過上一齒幾度
  const onTooth = part < EPS || part > step - EPS;
  const travel = (onTooth ? step : dir > 0 ? step - part : part) + n * step;
  const w = C.WIND_DEG_S / C.WIND_ACCEL;
  const u = seg.kind === 'winding'
    ? -w + Math.sqrt(w * w + 2 * travel / (seg.k * C.WIND_ACCEL))
    : travel / (C.OUTER_DEG_S * C.RESYNC_MULT);
  if (seg.t0 + u > seg.end + EPS) return null;
  return { at: seg.t0 + u, tooth: toothAt(seg.deg0 + dir * travel) };
}
