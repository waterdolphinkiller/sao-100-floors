// ai_assisted: true · human_reviewed: false
// 對話畫面：台詞、回答、按鍵、焦點和關閉。不知道誰是商人、什麼是任務，那些在 npc.mjs。
// 做法來自第 15 層的 talk-view.js（Lun8211），補上第 43 層 talk-box.js 的焦點與防連按。外觀是 S54 的 talk.css。
import { keepQuotes, pagesOf, readingTime } from './text.mjs';

const TYPING = 'textarea, select, iframe, [contenteditable]:not([contenteditable="false"]), input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), [role="textbox"], [role="combobox"]';
const PICK_KEYS = new Set(['KeyE', 'KeyF', 'Enter', 'NumpadEnter', 'Space']);
const STYLES = ['../ui-skin/talk.css', './npc-talk.css'];
// 剛換頁就按的那一下，是想翻頁的人連按，不是在回答還沒看到的問題。
const SETTLE = { turn: 120, answer: 420 };

/** 樓層沒有連結樣式時自己補上。已經連過的不重複。 */
export function loadStyles(doc = document) {
  for (const file of STYLES) {
    const href = new URL(file, import.meta.url).href;
    if ([...doc.querySelectorAll('link[rel~="stylesheet"]')].some((link) => link.href.split('?')[0] === href)) continue;
    doc.head.append(Object.assign(doc.createElement('link'), { rel: 'stylesheet', href }));
  }
}

/**
 * parent     放在哪裡，預設 body。放進本身有 z-index 的容器時，只會在那個容器裡比高低。
 * id         根元素的 id，樓層的樣式或測試需要時才給。
 * layout     'subtitle' 字幕寫在場景上，'panel' 底部橫幅，'auto' 有頭像時用橫幅。
 * exclusive  說話時鍵盤全部歸對話，點畫面任何地方都能繼續。角色會停下來的樓層用；世界照常進行的樓層不要開。
 * styles     false：樣式由樓層自己連結。
 * words()    目前語言的 { next, leave, answers }。
 * onOpen、onEnd(reason)  reason 是 'leave'、'escape' 或呼叫端給 close() 的字。
 */
export function createTalkView({
  parent, id = '', layout = 'subtitle', exclusive = false, styles = true,
  words = () => ({ next: '繼續', leave: '離開', answers: '回答' }),
  onOpen = () => {}, onEnd = () => {}, now = () => performance.now(),
} = {}) {
  parent ??= document.body;
  const doc = parent.ownerDocument, win = doc.defaultView;
  if (styles) loadStyles(doc);
  const root = doc.createElement('section');
  root.className = 'us-talk npc-talk' + (exclusive ? ' npc-talk-exclusive' : '');
  if (id) root.id = id;
  root.hidden = true;
  root.innerHTML = '<img class="us-talk-face" alt="" hidden><p class="us-talk-line" aria-live="polite"><b><span></span><small></small></b><span></span></p><div class="us-talk-answers" role="group"></div>';
  const [face, line, side] = root.children;
  const [nameBox, textBox] = line.children;
  const [who, role] = nameBox.children;
  parent.append(root);

  let open = false, held = false, pages = [], at = 0, answers = [], speaker = {}, shownAt = 0, picked = 0, timer = 0, remarked = '', before = null, disposed = false;
  const atEnd = () => at >= pages.length - 1;
  const live = () => [...side.children].filter((b) => !b.disabled);
  const typing = (el) => !!el?.closest?.(TYPING) && !root.contains(el);

  function write() {
    role.textContent = (open && !at && speaker.role) || '';
    who.textContent = speaker.name ?? '';
    nameBox.hidden = !speaker.name;
    line.classList.remove('in');
    void line.offsetWidth;
    line.classList.add('in');
    line.scrollTop = 0;
  }

  function mark(index, focus = true) {
    const list = live();
    if (!list.length) return;
    picked = (index + list.length) % list.length;
    list.forEach((b, i) => b.classList.toggle('on', i === picked));
    // 玩家正在聊天欄打字時不搶焦點。
    if (focus && !typing(doc.activeElement)) list[picked].focus({ preventScroll: true });
    list[picked].scrollIntoView?.({ block: 'nearest' });
  }

  function button({ text, hint = '', quiet, primary, disabled, act }) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'us-answer' + (quiet ? ' quiet' : '') + (primary ? ' primary' : '');
    b.disabled = !!disabled;
    b.append(Object.assign(doc.createElement('span'), { textContent: text }));
    if (hint) b.append(Object.assign(doc.createElement('small'), { textContent: hint }));
    b.onclick = () => { if (open && !held) act?.(); };
    return b;
  }

  function draw() {
    write();
    textBox.textContent = pages[at] || '…';
    const t = words();
    side.setAttribute('aria-label', t.answers);
    // 每一頁都能離開，手機上不會卡在一長段話中間。
    const leave = { text: t.leave, quiet: true, act: () => close('leave') };
    const list = !atEnd() ? [{ text: t.next, quiet: true, act: next }, leave] : answers.some((a) => a.leave) ? answers : [...answers, leave];
    side.replaceChildren(...list.map(button));
    side.scrollTop = 0;
    shownAt = now();
    const first = live().findIndex((b) => b.classList.contains('primary'));
    mark(Math.max(0, first));
  }

  const arrange = () => root.classList.toggle('us-talk-panel', layout === 'panel' || (layout === 'auto' && !!speaker.face));
  function next() { if (open && !atEnd()) { at++; draw(); } }

  function close(reason = 'close') {
    win.clearTimeout(timer);
    if (!open) { root.hidden = true; return; }
    open = held = false;
    const mine = root.contains(doc.activeElement);
    root.hidden = true;
    root.classList.remove('talking');
    root.removeAttribute('aria-busy');
    side.replaceChildren();
    // 焦點還在對話上才還回去；玩家已經點到別的地方就不動。
    if ((mine || doc.activeElement === doc.body) && before?.isConnected) before.focus?.({ preventScroll: true });
    before = null;
    onEnd(reason);
  }

  /** 這個鍵屬於對話時回傳 true。樓層有自己的鍵盤入口時，可以關掉內建監聽改呼叫這支。 */
  function key(e) {
    if (!open || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return false;
    if (typing(e.target) || typing(doc.activeElement)) return false;
    // 對話上面又開了選單：按鍵歸選單。
    if ([...doc.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal') && !d.contains(root))) return false;
    const list = live(), i = list.indexOf(e.target?.closest?.('.us-answer'));
    if (e.code === 'Escape') { if (!e.repeat) close('escape'); return true; }
    if (PICK_KEYS.has(e.code)) {
      if (i >= 0) picked = i;
      if (!e.repeat && now() - shownAt > (atEnd() ? SETTLE.answer : SETTLE.turn)) list[picked]?.click();
      return true;
    }
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { mark(picked + (e.code === 'ArrowUp' ? -1 : 1)); return true; }
    if (e.code === 'Tab') { mark(picked + (e.shiftKey ? -1 : 1)); return true; }
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (n && atEnd()) {
      // 編號只算一般的回答，和全息款畫面上的 01、02 一致。
      const b = [...side.children].filter((x) => !x.classList.contains('quiet'))[n - 1];
      if (b && !b.disabled && !e.repeat && now() - shownAt > SETTLE.turn) b.click();
      return true;
    }
    return exclusive;
  }

  const off = new AbortController();
  const listen = (target, type, fn, capture = false) => target.addEventListener(type, fn, { signal: off.signal, capture });
  listen(win, 'keydown', (e) => { if (key(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // 空白鍵在放開時才會按下按鈕，所以放開也要擋。
  listen(root, 'keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
  listen(root, 'wheel', (e) => e.stopPropagation());
  listen(root, 'click', (e) => {
    if (!e.target.closest('button') && !win.getSelection?.()?.toString() && now() - shownAt > 250) next();
  });
  listen(side, 'pointerover', (e) => {
    const i = live().indexOf(e.target.closest('.us-answer'));
    if (i >= 0 && e.pointerType === 'mouse') mark(i, false);
  });
  listen(face, 'error', () => { face.hidden = true; });

  return {
    root,
    get open() { return open; },
    /** 最後一頁，正在等玩家回答。 */
    get choosing() { return open && atEnd(); },
    /** 等存檔寫完時設為 true，這段時間不收第二次選擇。 */
    set held(on) { held = !!on; if (held) root.setAttribute('aria-busy', 'true'); else root.removeAttribute('aria-busy'); },
    get held() { return held; },
    get layout() { return layout; },
    /** 玩家在設定裡換排法時用，對話中也能換。 */
    set layout(value) { layout = value; if (open) arrange(); },
    /**
     * speaker  { name, role, face }
     * lines    字串或字串陣列，太長會自動分頁
     * list     [{ text, hint, act, quiet, primary, disabled, leave }]。沒有標 leave 的會自動補一個離開。
     * limit    每頁字數；brief：只說最後一頁，前面的剛剛聽過。
     */
    say(speakerNow, lines, list = [], { limit = 64, brief = false } = {}) {
      if (disposed) return;
      win.clearTimeout(timer);
      speaker = speakerNow ?? {};
      pages = [lines].flat().flatMap((text) => keepQuotes(pagesOf(text, limit)));
      // 剛剛路過時已經說過的第一句不再說一遍。
      if (pages.length > 1 && pages[0] === remarked) pages.shift();
      if (brief) pages = pages.slice(-1);
      remarked = '';
      at = 0;
      answers = list;
      const first = !open;
      if (first) before = doc.activeElement;
      open = true;
      const src = speaker.face || '';
      face.hidden = !src;
      if (src && face.getAttribute('src') !== src) face.src = src;
      arrange();
      root.hidden = false;
      root.classList.add('talking');
      if (first) onOpen();
      draw();
    },
    next,
    /** 路過時的一句話：沒有按鈕，不拿焦點，過一會自己消失。 */
    bark(speakerNow, text, { ms, locale } = {}) {
      if (open || disposed || !text) return;
      win.clearTimeout(timer);
      speaker = speakerNow ?? {};
      face.hidden = true;
      root.classList.remove('us-talk-panel');
      root.hidden = false;
      write();
      textBox.textContent = remarked = text;
      timer = win.setTimeout(() => { if (!open) root.hidden = true; }, ms ?? readingTime(text, locale));
    },
    close,
    key,
    dispose() {
      if (disposed) return;
      close('dispose');
      disposed = true;
      off.abort();
      root.remove();
    },
  };
}
