import { createStage } from './stage.js'
import { editorKey, outfits, sameLook, validLook, decode, commitLook, verifyLook } from './outfit.mjs'

const $ = selector => document.querySelector(selector)
const all = selector => Array.from(document.querySelectorAll(selector))
const compact = matchMedia('(max-width:1050px),(max-height:620px)')
const vertical = matchMedia('(orientation:portrait) and (max-width:1050px)')
const nameOf = look => look.wear + ' · ' + (look.hat ? '旅帽' : '髮簪')

function button(label, fn) {
  const element = document.createElement('button')
  element.textContent = label
  element.onclick = fn
  return element
}
function press(element, selected) {
  element.setAttribute('aria-pressed', String(selected))
  element.classList.toggle('on', selected)
}

export async function start() {
  const studio = $('#studio'), dialog = $('#popup')
  const stage = await createStage($('section'))
  const areas = all('[data-pane]').map(element => element.dataset.pane)
  const note = text => { $('#status').textContent = text }
  let area = '穿搭', paused = matchMedia('(prefers-reduced-motion:reduce)').matches
  let source = null, receipt = null, fault = ''
  let entry = decode(null).look
  try {
    source = localStorage.getItem(editorKey)
    entry = decode(source).look
  } catch {
    fault = '讀取失敗，僅供預覽'
  }

  // Draft, start of this try-on, and last verified save are distinct snapshots.
  let draft = { ...entry }, trial = null, locked = false, comparing = false
  let pending = false, ticket = 0
  const history = []
  const dirty = () => !sameLook(draft, entry)
  function invalidate() { ticket++; pending = false }
  function remember() {
    history.push({ draft, trial, locked })
    if (history.length > 80) history.shift()
  }
  function updateMotion() {
    for (const b of all('#moves button')) press(b, b.textContent === stage.motion.name)
    $('#motion').textContent = stage.motion.name === '待機' ? '動作' : stage.motion.name
    $('#freeze').textContent = paused ? '繼續動作' : '暫停動作'
  }
  function hint() {
    if (comparing) return '原造型　' + nameOf(entry)
    if (locked) return '衣裝已鎖定，仍可更換頭飾。'
    if (compact.matches) return dirty() ? '取消試穿可回到試穿前的造型。' : '選衣試穿，按住比較看原造型。'
    if (dirty()) return '試穿　' + nameOf(draft) + '\n按住比較可看已確認的造型。'
    return '目前　' + nameOf(entry) + '\n選一件衣裝，看看穿上的樣子。'
  }
  function sync() {
    const shown = comparing ? entry : draft
    note(fault || (comparing ? '比較中 · 原造型' : pending ? '載入試穿…' :
      dirty() ? '試穿中 · 尚未套用' : '本機試用 · ' + nameOf(entry)))
    $('#overlay').hidden = !comparing
    $('#compare').classList.toggle('held', comparing)
    $('#stored').textContent = nameOf(entry)
    $('#lock').textContent = locked ? '已鎖定' : '鎖定衣裝'
    $('#lock').setAttribute('aria-pressed', String(locked))
    for (const b of all('[data-w]')) {
      b.disabled = locked || !!receipt
      b.setAttribute('aria-pressed', String(shown.wear === b.dataset.w))
    }
    for (const b of all('[data-h]')) press(b, Number(shown.hat) === Number(b.dataset.h))
    for (const b of all('[data-view]')) press(b, b.dataset.view === stage.view)
    for (const b of all('[data-h],#lock,#recall,#cancel,#back,#compare')) b.disabled = !!receipt
    $('#hint').textContent = hint()
    $('#undo').disabled = !!receipt || (!history.length && !pending)
    $('#discardWear').disabled = !!receipt || (!trial && !pending)
    $('#confirm').textContent = receipt ? '查詢結果' : '確認套用'
    $('#confirm').disabled = !receipt && (!dirty() || pending || !!fault)
    $('#reset').disabled = area !== '穿搭' || !!receipt
    updateMotion()
  }
  function apply() {
    stage.dress(comparing ? entry : draft)
    sync()
  }
  function releaseComparison() {
    if (comparing) { comparing = false; apply() }
  }
  function show(title, body, options) {
    releaseComparison()
    $('#dialogHeading').textContent = title
    $('#message').textContent = body
    $('#buttons').replaceChildren(...options.map(([label, fn, primary]) => {
      const b = button(label, () => {
        if (!dialog.open || !b.isConnected) return
        dialog.close()
        fn?.()
      })
      if (primary) b.className = 'primary'
      return b
    }))
    if (!dialog.open) dialog.showModal()
  }
  const notice = message => show('本機試用', message, [['知道了']])
  $('#help').onclick = () => show('領隊試衣間 · 機制原型',
    '先試長衣，按住比較，再取消試穿。選「預覽動作」可以邊走邊換裝。\n\n' +
    '拖曳旋轉，滾輪或雙指縮放。按 Esc 退出編輯。確認後只在本瀏覽器保留一套造型，不改遊戲存檔。\n\n' +
    '第 056 層角色設計，060 改作。部分衣料與配件仍會相穿，暫不支援捏臉、染色或換層。', [['開始試穿']])

  function choose(value) {
    if (!validLook(value) || comparing || receipt || dialog.open || (locked && value.wear !== draft.wear)) return
    invalidate()
    if (!sameLook(draft, value)) {
      remember()
      // A hat picked before the first garment change belongs to the prior draft.
      if (!trial || (value.wear !== draft.wear && trial.wear === draft.wear)) trial = { ...draft, locked }
      draft = { ...value }
      if (sameLook(draft, trial) || !dirty()) trial = null
    }
    apply()
  }
  async function tryWear(b) {
    if (locked || comparing || receipt || dialog.open || !outfits.includes(b.dataset.w)) return
    const n = ++ticket
    pending = true
    sync()
    try {
      await b.querySelector('img').decode()
    } catch {
      if (ticket === n) { invalidate(); sync(); notice('預覽圖無法讀取，已保留原造型。') }
      return
    }
    if (ticket !== n) return
    if (locked || dialog.open || comparing || receipt) { invalidate(); sync(); return }
    choose({ ...draft, wear: b.dataset.w })
  }
  for (const b of all('[data-w]')) b.onclick = () => tryWear(b)
  for (const b of all('[data-h]')) b.onclick = () => choose({ ...draft, hat: b.dataset.h === '1' })
  $('#discardWear').onclick = () => {
    releaseComparison()
    invalidate()
    if (trial) {
      remember()
      locked = trial.locked
      draft = { hat: trial.hat, wear: trial.wear }
      trial = null
    }
    apply()
  }
  const reset = () => choose({ wear: locked ? draft.wear : '底裝', hat: false })
  $('#reset').onclick = reset
  $('#lock').onclick = () => {
    invalidate()
    remember()
    locked = !locked
    sync()
  }
  $('#recall').onclick = () => {
    if (locked && entry.wear !== draft.wear) return notice('請先解除衣裝鎖定。')
    choose(entry)
  }
  $('#undo').onclick = () => {
    if (pending) { invalidate(); sync(); return }
    if (!history.length) return
    const snapshot = history.pop()
    draft = snapshot.draft
    trial = snapshot.trial
    locked = snapshot.locked
    apply()
  }
  function original() {
    invalidate()
    history.length = 0
    trial = null
    locked = false
    comparing = false
    draft = { ...entry }
    apply()
  }

  function checkResult() {
    let value
    try {
      value = verifyLook(localStorage, receipt, draft)
    } catch {
      fault = '結果待查'
      sync()
      show('結果待查', '無法核對已寫入的結果。保留本次草稿，查詢同一筆，不會重送。',
        [['稍後查詢'], ['再次查詢', checkResult, true]])
      return
    }
    source = receipt
    receipt = null
    entry = value
    fault = ''
    original()
    note('已套用 · ' + nameOf(entry))
    const target = area === '穿搭' && !studio.classList.contains('openview')
      ? $('#wear button[aria-pressed=true]') : $('#back')
    target.focus()
  }
  function save() {
    if (receipt || pending || fault || !dirty()) return
    try {
      receipt = commitLook(localStorage, source, draft)
    } catch (error) {
      notice('未套用，草稿已保留。\n' + (error.message.includes('紀錄已改變')
        ? error.message : '請確認瀏覽器可用的儲存空間及權限。'))
      return
    }
    checkResult()
  }
  $('#confirm').onclick = () => {
    if (receipt) return checkResult()
    if (pending || fault || !dirty()) return
    const lines = []
    if (entry.wear !== draft.wear) lines.push('衣裝　' + entry.wear + ' → ' + draft.wear)
    if (entry.hat !== draft.hat) lines.push('頭飾　' + (draft.hat ? '髮簪 → 旅帽' : '旅帽 → 髮簪'))
    show('確認這套造型？', lines.join('\n') + '\n\n僅存於這台裝置的試用頁，不影響遊戲。',
      [['繼續試穿'], ['套用並儲存', save, true]])
  }
  function leave() {
    if (receipt) return
    invalidate()
    releaseComparison()
    sync()
    const finish = () => {
      original()
      show('角色　／　雲帆商隊領隊', '已確認造型　' + nameOf(entry) + '\n可關閉分頁，或再試一套。',
        [['外觀編輯', () => go('穿搭'), true]])
    }
    if (!dirty()) finish()
    else show('要放棄本次編輯嗎？', '回到進入時的造型　' + nameOf(entry),
      [['繼續編輯'], ['放棄變更', finish, true]])
  }
  $('#cancel').onclick = $('#back').onclick = leave

  const compare = $('#compare')
  function hold(event) {
    if (receipt || pending || dialog.open || comparing || event.button > 0) return
    comparing = true
    apply()
  }
  compare.onpointerdown = hold
  compare.onpointerleave = compare.onblur = compare.onkeyup = releaseComparison
  compare.onpointermove = event => {
    const r = compare.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX >= r.right ||
        event.clientY < r.top || event.clientY >= r.bottom) releaseComparison()
  }
  compare.oncontextmenu = event => event.preventDefault()
  for (const name of ['pointerup', 'pointercancel', 'blur', 'pagehide']) {
    window.addEventListener(name, releaseComparison)
  }
  compare.onkeydown = event => {
    if ([' ', 'Enter'].includes(event.key)) {
      event.preventDefault()
      if (!event.repeat) hold(event)
    }
  }
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || dialog.open || event.repeat) return
    event.preventDefault()
    if (comparing) releaseComparison()
    else if (studio.classList.contains('openview')) go(area)
    else leave()
  })

  function layout() {
    const lock = $('#lock')
    if (compact.matches) {
      $('.title').insertBefore(lock, $('#fold'))
      lock.hidden = area !== '穿搭'
    } else {
      $('.subhead').append(lock)
      lock.hidden = false
      studio.classList.remove('openview')
    }
  }
  compact.addEventListener('change', () => { layout(); sync() })
  function go(next) {
    if (!areas.includes(next)) return
    const focusFrom = document.activeElement
    releaseComparison()
    invalidate()
    studio.classList.remove('openview')
    area = next
    layout()
    $('h1').textContent = next
    $('#num').textContent = '0' + (areas.indexOf(next) + 1) + ' ／ 06'
    $('#switch').textContent = '分區　' + area + ' ▾'
    for (const b of all('#areas button')) press(b, b.dataset.area === area)
    for (const panel of all('[data-pane]')) panel.hidden = area !== panel.dataset.pane
    $('#tabs').hidden = area !== '穿搭'
    $('#panels').scrollTop = 0
    stage.closeup(area === '臉髮')
    sync()
    if (focusFrom?.closest('[hidden]')) $('h1').focus()
  }
  for (const [i, areaName] of areas.entries()) {
    const b = button(areaName, () => go(areaName))
    b.dataset.area = areaName
    const index = document.createElement('small')
    index.textContent = '0' + (i + 1)
    index.setAttribute('aria-hidden', 'true')
    b.prepend(index)
    $('#areas').append(b)
  }
  for (const b of all('[data-go]')) b.onclick = () => go(b.dataset.go)
  $('#switch').onclick = () => {
    if (studio.classList.contains('openview')) return go(area)
    const options = areas.map(a => [a, () => go(a), a === area])
    if (area === '穿搭' && !receipt) options.push(['重設本區', reset])
    options.push(['返回'])
    show('編輯分區', '', options)
  }
  $('#fold').onclick = () => {
    studio.classList.add('openview')
    $('#switch').textContent = '展開　' + area
    $('#switch').focus()
  }
  for (const b of all('[data-view]')) b.onclick = () => {
    if (area === '臉髮') go('穿搭')
    stage.frame(b.dataset.view)
    sync()
  }
  $('#resetView').onclick = $('#center').onclick = () => {
    stage.frame(area === '臉髮' ? '近看' : '正面')
    sync()
  }
  $('#closer').onclick = () => stage.zoom(0.82)
  $('#farther').onclick = () => stage.zoom(1.22)
  function play(name) {
    paused = false
    stage.motion.play(name)
    updateMotion()
  }
  for (const text of ['待機', '走', '跑', '急停', '轉身', '持信']) {
    $('#moves').append(button(text, () => play(text)))
  }
  $('#motion').onclick = () => play(stage.motion.name === '待機' ? '走' : '待機')
  $('#freeze').onclick = () => { paused = !paused; updateMotion() }

  let down = null, last = performance.now()
  const pressed = new Set()
  const canvas = stage.canvas
  canvas.addEventListener('pointerdown', event => {
    pressed.add(event.pointerId)
    down = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null
  })
  canvas.addEventListener('pointerup', event => {
    pressed.delete(event.pointerId)
    const origin = down
    down = null
    if (origin && event.isPrimary && Math.hypot(event.clientX - origin[0], event.clientY - origin[1]) <= 5) {
      go(stage.pick(event.clientX, event.clientY))
    }
  })
  canvas.addEventListener('pointercancel', event => { pressed.delete(event.pointerId); down = null })
  function release() {
    down = null
    releaseComparison()
    for (const pointerId of pressed) canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId, bubbles: true }))
    pressed.clear()
    last = performance.now()
    studio.inert = vertical.matches
    dialog.style.visibility = vertical.matches ? 'hidden' : ''
  }
  vertical.addEventListener('change', release)
  window.addEventListener('blur', release)
  document.addEventListener('visibilitychange', release)
  canvas.addEventListener('webglcontextlost', () => {
    fault = '圖形中斷，請重開試用頁'
    sync()
  })
  go('穿搭')
  apply()
  stage.render(0)
  release()
  $('#err').remove()
  stage.loop(now => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now
    if (document.hidden || vertical.matches) return
    const previous = stage.motion.name
    stage.render(paused || dialog.open ? 0 : dt)
    if (previous !== stage.motion.name) updateMotion()
  })
}
