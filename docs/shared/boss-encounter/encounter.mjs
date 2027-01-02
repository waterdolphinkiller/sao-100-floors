import { barView } from '../status-hud/boss-bar.js';

// 只讀戰鬥端交來的生命值與階段。每格的界線沿用 S36。
export function createBossEncounter({ max, bars, phases }) {
  if (!Number.isFinite(max) || max <= 0 || !Number.isInteger(bars) || bars < 1
      || !Array.isArray(phases) || !phases.length || phases.some(name => typeof name !== 'string')) {
    throw new TypeError('Invalid boss health configuration');
  }
  let state;
  let revision = 0;

  function set(value, { phase = state?.phase ?? 1, reset = false } = {}) {
    if (!Number.isFinite(value) || !Number.isInteger(phase) || phase < 1 || phase > phases.length) {
      throw new TypeError('Invalid encounter state');
    }
    const hp = Math.min(max, Math.max(0, value));
    if (!reset && state?.hp === hp && state.phase === phase) return state;
    const clean = reset || !state || hp > state.hp;
    const { share, left } = barView({ now: hp, max, bars });
    const breakCount = clean ? 0 : Math.max(0, state.left - left);
    state = Object.freeze({
      hp, max, bars, share, left, phase, phaseName: phases[phase - 1],
      phaseCount: phases.length, ratio: hp / max, revision: ++revision,
      previousShare: clean || breakCount ? share : state.share,
      breakCount, reset: clean, phaseChanged: !clean && phase !== state.phase,
      defeated: hp === 0,
    });
    return state;
  }

  return { set, get view() { return state; }, reset: () => set(max, { phase: 1, reset: true }) };
}
