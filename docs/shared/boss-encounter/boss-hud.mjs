const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const labels = {
  zh: { hp: '生命值', total: '總血量', phase: '階段', last: '最後一條', end: '已擊破' },
  en: { hp: 'Health', total: 'Total HP', phase: 'Phase', last: 'Final bar', end: 'Defeated' },
};
const shards = [[-22, 12, -60], [-15, 25, 25], [-7, 18, -45], [3, 23, 62], [13, 14, 19], [22, 22, -18]];
const visualPct = ratio => ratio > 0 ? Math.max(1, Math.round(ratio * 100)) : 0;

// 掛在既有 Boss 標題區。畫面只讀取快照，沒有戰鬥／發獎的寫入權。
export function mountBossHud(parent, { name, locale = 'zh' }) {
  const doc = parent.ownerDocument;
  const wording = labels[locale] ?? labels.zh;
  const browser = doc.defaultView;
  const slow = browser?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const quiet = () => Boolean(slow?.matches || doc.body?.classList.contains('still'));
  const root = doc.createElement('section');
  root.className = 'n02-boss';
  root.setAttribute('aria-label', name);
  root.innerHTML = `<div class="n02-heading">
    <i class="n02-emblem" aria-hidden="true"></i>
    <div class="n02-title"><strong data-boss-name></strong><span data-boss-phase></span></div>
    <div class="n02-reading"><span class="n02-total"><span data-boss-total></span><span data-boss-health></span></span><strong data-boss-count></strong><span data-boss-cue></span></div>
  </div>
  <div class="n02-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100">
    <div class="n02-track"><i class="n02-trail"></i><i class="n02-fill"></i><i class="n02-grain"></i></div>
  </div>
  <div class="n02-break" aria-hidden="true"></div>
  <div class="n02-segments" aria-hidden="true"></div>
  <span class="n02-live" role="status"></span>`;
  const find = selector => root.querySelector(selector);
  const [title, phase, health, count, cue, meter, trail, fill, fracture, segments, live] = [
    '[data-boss-name]', '[data-boss-phase]', '[data-boss-health]', '[data-boss-count]', '[data-boss-cue]',
    '.n02-meter', '.n02-trail', '.n02-fill', '.n02-break', '.n02-segments', '.n02-live',
  ].map(find);
  title.textContent = name;
  find('[data-boss-total]').textContent = wording.total;
  meter.setAttribute('aria-label', name + ' ' + wording.hp);
  root.hidden = true;
  parent.append(root);

  let revision = 0;
  let currentBars = 0;
  let shown = false;
  let spark = [];
  let cueEffect;

  function clearMotion() {
    for (const motion of spark.splice(0)) motion.cancel();
    cueEffect?.cancel();
    trail.getAnimations?.().forEach(motion => motion.cancel());
    fracture.replaceChildren();
  }

  function syncMotion() {
    if (quiet()) clearMotion();
  }
  slow?.addEventListener('change', syncMotion);
  const observer = browser?.MutationObserver && new browser.MutationObserver(syncMotion);
  if (doc.body) observer?.observe(doc.body, { attributes: true, attributeFilter: ['class'] });

  function shatter() {
    for (const motion of spark.splice(0)) motion.cancel();
    fracture.replaceChildren();
    for (const [i, [x, y, angle]] of shards.entries()) {
      const piece = doc.createElement('i');
      piece.style.left = (12 + i * 15) + '%';
      fracture.append(piece);
      if (!piece.animate) continue;
      spark.push(piece.animate([
        { opacity: 0.75, transform: 'translate(0,0) rotate(0deg)' },
        { opacity: 0, transform: `translate(${x}px,${y}px) rotate(${angle}deg)` },
      ], { duration: 380 + i * 22, easing: 'cubic-bezier(.15,.55,.3,1)' }));
    }
  }

  function render(view) {
    if (!view || view.revision === revision) return;
    revision = view.revision;
    const percent = visualPct(view.ratio);
    const phaseText = wording.phase + ' ' + (roman[view.phase - 1] ?? view.phase);
    const label = view.phaseName ? `${phaseText} · ${view.phaseName}` : phaseText;
    const note = view.defeated ? wording.end : view.left === 1 ? wording.last : '';
    root.dataset.phase = String(view.phase);
    root.dataset.health = view.defeated ? 'empty' : view.left === 1 ? 'critical' : view.ratio <= 0.5 ? 'low' : 'steady';
    phase.textContent = label;
    health.textContent = percent + '%';
    count.textContent = '×' + view.left;
    cue.textContent = note;
    cue.hidden = !note;
    meter.setAttribute('aria-valuenow', String(percent));
    meter.setAttribute('aria-valuetext', `${percent}% · ${label} · ×${view.left}`);
    if (currentBars !== view.bars) {
      currentBars = view.bars;
      segments.replaceChildren(...Array.from({ length: view.bars }, () => doc.createElement('i')));
    }
    for (const [i, mark] of Array.from(segments.children).entries()) {
      mark.dataset.state = i >= view.left ? 'spent' : i === view.left - 1 ? 'current' : 'reserve';
    }
    root.classList.toggle('n02-snap', view.reset || Boolean(view.breakCount));
    fill.style.transform = trail.style.transform = `scaleX(${view.share})`;
    if (view.reset) {
      clearMotion();
      live.textContent = '';
    }
    if (view.phaseChanged || view.defeated) live.textContent = view.defeated ? wording.end : label;
    if (!shown || quiet() || view.reset) return;
    if (view.breakCount) shatter();
    else if (view.previousShare > view.share && trail.animate) {
      const from = new browser.DOMMatrixReadOnly(browser.getComputedStyle(trail).transform).a;
      trail.getAnimations().forEach(motion => motion.cancel());
      trail.animate([
        { transform: `scaleX(${Math.max(from, view.previousShare)})` },
        { transform: `scaleX(${view.share})` },
      ], { delay: 150, duration: 430, fill: 'backwards', easing: 'cubic-bezier(.22,.65,.27,1)' });
    }
    if (view.phaseChanged && phase.animate) {
      cueEffect?.cancel();
      cueEffect = phase.animate([{ opacity: 0.4, transform: 'translateX(-3px)' }, { opacity: 1, transform: 'none' }],
        { duration: 330, easing: 'ease-out' });
    }
  }

  return {
    root,
    track: find('.n02-track'),
    render,
    setVisible(active, reserveSpace = false) {
      const hidden = !active && !reserveSpace;
      if (shown === active && root.hidden === hidden) return;
      shown = active;
      root.hidden = hidden;
      root.toggleAttribute('data-inactive', !active);
      if (!shown) clearMotion();
    },
    dispose() {
      observer?.disconnect();
      slow?.removeEventListener('change', syncMotion);
      clearMotion();
      root.remove();
    },
  };
}
