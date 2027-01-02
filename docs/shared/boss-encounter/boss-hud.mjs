const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const labels = {
  zh: { hp: '生命值', phase: '階段', last: '最後一條', end: '已擊破', alert: '注意　招式改變' },
  en: { hp: 'Health', phase: 'Phase', last: 'Final bar', end: 'Defeated', alert: 'New attack pattern' },
};
const visualPct = ratio => ratio > 0 ? Math.max(1, Math.round(ratio * 100)) : 0;
const SWIFT = 'cubic-bezier(.2,.7,.2,1)';
// 固定的亂數表，每次碎法略有不同但不用每次重算。
const scatter = Array.from({ length: 40 }, (_, i) => {
  const roll = n => (Math.sin((i + 1) * n) * 43758.5453) % 1;
  return { x: Math.abs(roll(12.9898)), y: Math.abs(roll(78.233)), drift: roll(37.719), lift: Math.abs(roll(4.581)), turn: roll(93.989) };
});

/** 第幾條血剩多少。第 0 條在最上面，最先打完。 */
export const barShares = ({ bars, left, share }) => Array.from({ length: bars }, (_, i) => {
  const current = bars - left;
  return i < current ? 0 : i === current ? share : 1;
});

// 掛在既有 Boss 標題區。畫面只讀取快照，沒有戰鬥／發獎的寫入權。
// alert: false 讓樓層自己顯示換階段的提示。prefilled 是場景演出已經填好的條數，登場時不再從零注滿。
export function mountBossHud(parent, { name, locale = 'zh', alert = true, prefilled = 0 }) {
  const doc = parent.ownerDocument;
  const wording = labels[locale] ?? labels.zh;
  const browser = doc.defaultView;
  const slow = browser?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const quiet = () => Boolean(slow?.matches || doc.body?.classList.contains('still'));
  const root = doc.createElement('section');
  root.className = 'n02-boss';
  root.setAttribute('aria-label', name);
  root.innerHTML = `<i class="n02-edge" aria-hidden="true"></i><i class="n02-edge" aria-hidden="true"></i>
  <div class="n02-heading">
    <div class="n02-title"><strong data-boss-name></strong><span data-boss-phase></span></div>
    <div class="n02-reading"><span data-boss-cue></span><span data-boss-health></span><strong data-boss-count></strong></div>
  </div>
  <div class="n02-stack" role="progressbar" aria-valuemin="0" aria-valuemax="100"></div>
  <div class="n02-alert" aria-hidden="true"></div>
  <span class="n02-live" role="status"></span>`;
  const find = selector => root.querySelector(selector);
  const [title, phase, health, count, cue, stack, warning, live, heading] = [
    '[data-boss-name]', '[data-boss-phase]', '[data-boss-health]', '[data-boss-count]', '[data-boss-cue]',
    '.n02-stack', '.n02-alert', '.n02-live', '.n02-heading',
  ].map(find);
  const edges = [...root.querySelectorAll('.n02-edge')];
  // 血條收起來時碎片還要飄完，所以碎片掛在外層。
  const burst = doc.createElement('div');
  burst.className = 'n02-burst';
  burst.setAttribute('aria-hidden', 'true');
  title.textContent = name;
  warning.textContent = wording.alert;
  stack.setAttribute('aria-label', name + ' ' + wording.hp);
  root.hidden = true;
  parent.append(root, burst);

  let revision = 0;
  let rows = [];
  let shares = [];
  let shown = false;
  let last = null;
  let leaving = null;
  const running = new Set();

  function play(element, frames, options) {
    if (!element?.animate) return null;
    const motion = element.animate(frames, { easing: SWIFT, fill: 'backwards', ...options });
    running.add(motion);
    const done = () => running.delete(motion);
    motion.finished.then(done, done);
    return motion;
  }

  function clearMotion() {
    for (const motion of [...running]) motion.cancel();
    running.clear();
    burst.replaceChildren();
    leaving = null;
  }

  function syncMotion() {
    if (!quiet()) return;
    const was = leaving;
    clearMotion();
    if (was) conceal();
  }
  slow?.addEventListener('change', syncMotion);
  const observer = browser?.MutationObserver && new browser.MutationObserver(syncMotion);
  if (doc.body) observer?.observe(doc.body, { attributes: true, attributeFilter: ['class'] });

  // 把一塊區域碎成多邊形。rise 是往上飄，否則往下掉。
  function shatter(area, { pieces, rise = false }) {
    const box = burst.getBoundingClientRect();
    const from = area.getBoundingClientRect();
    if (!from.width) return [];
    burst.style.setProperty('--n02-shard', browser.getComputedStyle(root).getPropertyValue('--n02-life'));
    return scatter.slice(0, pieces).map((seed, i) => {
      const piece = doc.createElement('i');
      piece.style.left = `${from.left - box.left + ((i + seed.x) / pieces) * from.width}px`;
      piece.style.top = `${from.top - box.top + seed.y * from.height}px`;
      burst.append(piece);
      const size = .5 + seed.lift * .7;
      const y = rise ? -30 - seed.lift * 110 : 18 + seed.lift * 46;
      const motion = play(piece, [
        { opacity: 1, transform: `rotate(${seed.turn * 90}deg) scale(${size})` },
        { opacity: 1, offset: .88 },
        { opacity: 0, transform: `translate(${seed.drift * 70}px,${y}px) rotate(${seed.turn * 420}deg) scale(${size * .3})` },
      ], { duration: (rise ? 750 : 480) + seed.y * 450, easing: 'cubic-bezier(.15,.55,.3,1)' });
      motion?.finished.then(() => piece.remove(), () => piece.remove());
      return motion;
    });
  }

  function drawEdges(duration) {
    edges.forEach((edge, i) => play(edge, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration, delay: i * 60 }));
  }

  // 登場：先畫框線，再掃出名字，血條由上往下注滿。
  function enter() {
    drawEdges(300);
    play(heading, [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: 360, delay: 160 });
    const step = Math.min(90, 540 / Math.max(1, rows.length));
    rows.forEach((row, i) => {
      if (i < prefilled) return;
      for (const part of [row.fill, row.trail]) {
        play(part, [{ transform: 'scaleX(0)' }, { transform: `scaleX(${shares[i]})` }], { duration: 380, delay: 260 + i * step });
      }
    });
  }

  function build(bars) {
    root.style.setProperty('--n02-bars', bars);
    shares = [];
    rows = Array.from({ length: bars }, () => {
      const track = doc.createElement('div');
      track.className = 'n02-track';
      track.innerHTML = '<i class="n02-trail"></i><i class="n02-fill"></i>';
      return { track, trail: track.firstChild, fill: track.lastChild };
    });
    stack.replaceChildren(...rows.map(row => row.track));
  }

  function render(view) {
    if (!view || view.revision === revision) return;
    revision = view.revision;
    last = view;
    const percent = visualPct(view.ratio);
    const phaseText = wording.phase + ' ' + (roman[view.phase - 1] ?? view.phase);
    const label = view.phaseCount === 1 ? view.phaseName : view.phaseName ? `${phaseText} · ${view.phaseName}` : phaseText;
    // 只有一條血的首領沒有「最後一條」，改看剩餘比例。
    const single = view.bars === 1;
    const critical = single ? view.ratio <= 0.2 : view.left === 1;
    const note = view.defeated ? wording.end : critical && !single ? wording.last : '';
    root.dataset.phase = String(view.phase);
    root.dataset.health = view.defeated ? 'empty' : critical ? 'critical' : view.ratio <= 0.5 ? 'low' : 'steady';
    phase.textContent = label;
    health.textContent = view.defeated ? '' : percent + '%';
    count.textContent = view.defeated || single ? '' : '×' + view.left;
    cue.textContent = note;
    cue.hidden = !note;
    stack.setAttribute('aria-valuenow', String(percent));
    stack.setAttribute('aria-valuetext', [percent + '%', label, !single && '×' + view.left].filter(Boolean).join(' · '));
    if (rows.length !== view.bars) build(view.bars);
    if (view.reset) {
      clearMotion();
      live.textContent = '';
    }
    root.classList.toggle('n02-snap', view.reset);
    const lively = shown && !quiet() && !view.reset;
    const before = shares;
    shares = barShares(view);
    const current = view.bars - view.left;
    shares.forEach((share, i) => {
      const { track, trail, fill } = rows[i];
      const state = i < current ? 'spent' : i === current ? 'current' : 'reserve';
      if (track.dataset.state !== state) track.dataset.state = state;
      const was = before[i];
      if (was === share) return;
      const from = lively && was > share
        ? Math.max(was, new browser.DOMMatrixReadOnly(browser.getComputedStyle(trail).transform).a) : share;
      fill.style.transform = trail.style.transform = `scaleX(${share})`;
      if (from <= share) return;
      for (const motion of trail.getAnimations?.() ?? []) motion.cancel();
      // 白色殘影停一下再追上，看得出這一下打掉多少。
      play(trail, [{ transform: `scaleX(${from})` }, { transform: `scaleX(${share})` }], { delay: 170, duration: 420 });
      if (share === 0 && !view.defeated) shatter(track, { pieces: 18 });
    });
    if (view.phaseChanged || view.defeated) live.textContent = view.defeated ? wording.end : label;
    if (!lively) return;
    if (view.defeated) {
      shatter(root, { pieces: scatter.length, rise: true });
      return;
    }
    if (view.phaseChanged) {
      drawEdges(260);
      play(phase, [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: 320 });
      if (alert) {
        play(warning, [
          { opacity: 0, letterSpacing: '.7em' }, { opacity: 1, letterSpacing: '.28em', offset: .18 },
          { opacity: 1, letterSpacing: '.28em', offset: .78 }, { opacity: 0, letterSpacing: '.28em' },
        ], { duration: 1600, easing: 'ease-out' });
      }
    }
  }

  let reserve = false;
  function conceal() {
    leaving = null;
    root.hidden = !reserve;
    root.toggleAttribute('data-inactive', true);
  }

  return {
    root,
    get track() { return rows[0]?.track ?? stack; },
    render,
    setVisible(active, reserveSpace = false) {
      reserve = reserveSpace;
      const hidden = !active && !reserveSpace;
      if (shown === active && (root.hidden === hidden || leaving)) return;
      const arrived = !shown;
      shown = active;
      if (active) {
        if (leaving) clearMotion();
        root.hidden = false;
        root.removeAttribute('data-inactive');
        if (arrived && !quiet() && last && !last.defeated) enter();
        return;
      }
      // 擊破時血條淡出，碎片飄完才清掉。其他情況立刻收起。
      if (last?.defeated && burst.childElementCount && !quiet()) {
        leaving = play(root, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'both', easing: 'ease-out' });
        const mine = leaving;
        leaving?.finished.then(() => { if (leaving === mine) { conceal(); mine.cancel(); } }, () => {});
        if (leaving) return;
      }
      clearMotion();
      conceal();
    },
    dispose() {
      observer?.disconnect();
      slow?.removeEventListener('change', syncMotion);
      clearMotion();
      root.remove();
      burst.remove();
    },
  };
}
