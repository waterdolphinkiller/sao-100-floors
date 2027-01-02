const zh = {
  victory: '守層王已擊破', defeat: '挑戰結束', floor: n => `第 ${n} 層`, party: '參戰隊伍',
  damage: '傷害', down: '倒下', last: '最後一擊', ai: '電腦隊友', reward: '獲得獎勵', retry: '重試結算',
  pending: '正在寫入進度與獎勵', claimed: '進度已登記 · 本場無新增獎勵',
  failed: '本次結算未寫入', unavailable: '存檔無法寫入，獎勵未登記', replaced: '存檔已更換，獎勵未寫入',
  practice: '演練模式 · 進度不會寫入正式存檔', unlocked: n => `已解鎖第 ${n} 層`,
};
const en = {
  victory: 'Floor boss defeated', defeat: 'Challenge ended', floor: n => `Floor ${n}`, party: 'Party',
  damage: 'Damage', down: 'Down', last: 'Last attack', ai: 'AI ally', reward: 'Rewards granted', retry: 'Retry settlement',
  pending: 'Saving progress and rewards', claimed: 'Clear already recorded · no new rewards',
  failed: 'Settlement was not saved', unavailable: 'Save unavailable · rewards not recorded', replaced: 'Save was replaced · rewards not written',
  practice: 'Practice · progress is not written to the main save', unlocked: n => `Floor ${n} unlocked`,
};

const floorNumber = n => Number.isInteger(n) && n >= 1 && n <= 100;
const words = lang => lang === 'en' ? en : zh;
const list = value => Array.isArray(value) ? value : [];

export function bossReceiptView(receipt, lang = 'zh') {
  const copy = words(lang);
  const state = receipt?.status;
  const rewarded = state === 'committed';
  const items = rewarded ? list(receipt.items).filter(item => item?.name && Number.isInteger(item.qty) && item.qty > 0) : [];
  const message = state === 'committed' ? (floorNumber(receipt.unlockedFloor) ? copy.unlocked(receipt.unlockedFloor) : '')
    : ['pending', 'claimed', 'failed', 'unavailable', 'replaced', 'practice'].includes(state) ? copy[state] : '';
  return { state, items, message, retry: state === 'failed' && receipt.retry === true, visible: Boolean(items.length || message) };
}

// The input is a completed encounter snapshot. Only a receipt marked committed may expose rewards.
export function bossResultView(result) {
  const copy = words(result.lang);
  const participants = list(result.participants).filter(member => member?.id && member.name);
  const total = participants.reduce((sum, row) => sum + (Number.isFinite(row.damage) && row.damage > 0 ? row.damage : 0), 0);
  const best = total > 0 ? participants.reduce((top, row) => (row.damage ?? 0) > (top.damage ?? 0) ? row : top) : null;
  const winner = participants.find(row => row.id === result.winner?.attackerId);
  const won = result.outcome === 'victory';
  return {
    ...result, won, copy,
    title: result.title || (won ? copy.victory : copy.defeat),
    floorLabel: floorNumber(result.floor) ? copy.floor(result.floor) : '',
    participants: participants.map(row => ({ ...row, share: total > 0 && Number.isFinite(row.damage) && row.damage > 0 ? row.damage / total : 0, top: row === best })),
    winner: won && winner ? { ...winner, ai: result.winner.playerControlled === false } : null,
    stats: list(result.stats).filter(stat => stat?.label && stat.value !== undefined && stat.value !== null),
    actions: list(result.actions).filter(action => action?.id && action.label),
    receipt: bossReceiptView(won ? result.receipt : null, result.lang),
  };
}

function node(parent, tag, className, value) {
  const child = parent.ownerDocument.createElement(tag);
  if (className) child.className = className;
  if (value !== undefined) child.textContent = value;
  parent.append(child);
  return child;
}

// These slots also work inside a floor-owned theme. Receipt updates leave the other controls in place.
export function paintBossReceipt(dialog, view) {
  const root = dialog.querySelector('[data-boss-receipt]');
  if (!root) return;
  root.hidden = !view.receipt.visible;
  root.dataset.state = view.receipt.state ?? '';
  const status = root.querySelector('[data-boss-receipt-status]');
  const title = root.querySelector('[data-boss-receipt-title]');
  const items = root.querySelector('[data-boss-receipt-items]');
  const retry = root.querySelector('[data-boss-action="retry"]');
  status.textContent = view.receipt.message;
  status.hidden = !view.receipt.message;
  items.hidden = !view.receipt.items.length;
  if (title) title.hidden = items.hidden;
  items.replaceChildren();
  for (const item of view.receipt.items) {
    const row = node(items, 'li', '', item.qty > 1 ? `${item.name} ×${item.qty}` : item.name);
    row.style?.setProperty('--i', items.children.length - 1);
    if (item.detail) node(row, 'small', '', item.detail);
  }
  const active = dialog.ownerDocument.activeElement === retry;
  if (retry) {
    retry.disabled = view.receipt.state === 'pending' && !retry.hidden;
    retry.hidden = !view.receipt.retry && !retry.disabled;
  }
  if (active && retry?.hidden) dialog.querySelector('[data-boss-primary]')?.focus({ preventScroll: true });
}

function drawDefault(dialog, view) {
  const card = node(dialog, 'div', 'boss-results-card');
  const header = node(card, 'header', 'boss-results-header');
  if (view.floorLabel) node(header, 'p', 'boss-results-floor', view.floorLabel);
  node(header, 'h2', '', view.title);
  if (view.boss) node(header, 'p', 'boss-results-name', view.boss);

  if (view.stats.length) {
    const stats = node(card, 'dl', 'boss-results-stats');
    for (const stat of view.stats) {
      const row = node(stats, 'div');
      row.style.setProperty('--i', stats.children.length - 1);
      node(row, 'dt', '', stat.label);
      node(row, 'dd', '', stat.value);
    }
  }

  if (view.participants.length) {
    const party = node(card, 'section', 'boss-results-party');
    node(party, 'h3', '', view.copy.party);
    const rows = node(party, 'ul');
    for (const member of view.participants) {
      const row = node(rows, 'li');
      node(row, 'strong', '', member.name);
      if (member.role || member.defeated) node(row, 'small', '', [member.role, member.defeated && view.copy.down].filter(Boolean).join(' · '));
      if (Number.isFinite(member.damage)) node(row, 'span', '', `${view.copy.damage} ${Math.round(member.damage).toLocaleString()}`);
    }
  }

  if (view.winner) {
    const last = node(card, 'p', 'boss-results-last');
    node(last, 'span', '', view.copy.last);
    node(last, 'strong', '', view.winner.name + (view.winner.ai ? ` · ${view.copy.ai}` : ''));
  }
  const receipt = node(card, 'section', 'boss-results-receipt');
  receipt.dataset.bossReceipt = '';
  node(receipt, 'h3', '', view.copy.reward).dataset.bossReceiptTitle = '';
  const receiptStatus = node(receipt, 'p');
  receiptStatus.dataset.bossReceiptStatus = '';
  receiptStatus.setAttribute('role', 'status');
  const items = node(receipt, 'ul');
  items.dataset.bossReceiptItems = '';
  items.setAttribute('aria-label', view.copy.reward);
  const retry = node(receipt, 'button', '', view.copy.retry);
  retry.type = 'button';
  retry.dataset.bossAction = 'retry';
  retry.hidden = true;

  if (view.detail) node(card, 'p', 'boss-results-detail', view.detail);

  if (view.actions.length) {
    const buttons = node(card, 'footer', 'boss-results-actions');
    for (const action of view.actions) {
      const button = node(buttons, 'button', '', action.label);
      button.type = 'button';
      button.dataset.bossAction = action.id;
      if (action.primary) button.dataset.bossPrimary = '';
    }
  }
}

let nextId = 0;

// A custom theme renders the same view into the native dialog and may optionally handle receipt artwork.
export function createBossResults({ dialog, theme, onAction = () => {}, dismissAction }) {
  const titleId = `boss-result-title-${++nextId}`;
  let current = null;
  let view = null;
  if (!theme) dialog.classList.add('boss-results');

  const receipt = value => {
    if (!current) return;
    current = { ...current, receipt: value };
    view = bossResultView(current);
    paintBossReceipt(dialog, view);
    theme?.receipt?.(dialog, view);
  };
  const action = event => {
    const button = event.target.closest?.('button[data-boss-action]');
    if (button && !button.disabled && dialog.contains(button)) onAction(button.dataset.bossAction);
  };
  // 出場動畫不擋操作。按任何鍵或點一下就直接看完整內容。
  const skip = () => {
    for (const motion of dialog.getAnimations?.({ subtree: true }) ?? []) {
      if (motion.playState !== 'finished' && motion.effect?.getTiming().iterations !== Infinity) motion.finish();
    }
  };
  const cancel = event => {
    event.preventDefault();
    if (dismissAction) onAction(dismissAction);
  };
  dialog.addEventListener('click', action);
  dialog.addEventListener('cancel', cancel);
  if (!theme) for (const type of ['pointerdown', 'keydown']) dialog.addEventListener(type, skip);

  const hide = () => {
    current = view = null;
    theme?.stop?.();
    dialog.classList.remove('on');
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
  };
  return {
    show(result) {
      theme?.stop?.();
      current = result;
      view = bossResultView(result);
      dialog.dataset.outcome = view.won ? 'victory' : 'defeat';
      dialog.replaceChildren();
      (theme?.render ?? drawDefault)(dialog, view);
      const title = dialog.querySelector('h2');
      if (title) { title.id = titleId; dialog.setAttribute('aria-labelledby', titleId); }
      receipt(result.receipt);
      dialog.classList.add('on');
      if (!dialog.open) dialog.showModal();
      const primary = dialog.querySelector('[data-boss-primary]') ?? dialog.querySelector('.boss-results-actions button');
      primary?.focus({ preventScroll: true });
      dialog.scrollTop = 0;   // showModal 會先捲到第一個按鈕
      theme?.start?.(dialog, view);
    },
    receipt,
    hide,
    dispose() { hide(); dialog.removeEventListener('click', action); dialog.removeEventListener('cancel', cancel); for (const type of ['pointerdown', 'keydown']) dialog.removeEventListener(type, skip); },
  };
}
