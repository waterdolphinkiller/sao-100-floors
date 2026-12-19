// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
// Optional view selection after the floor commits a state. No input handling or playback.
const movement = new Set(['move.forward', 'move.left', 'move.back', 'move.right', 'move.pace'])
const gait = new Map([
  ['idle', 'M01'], ['start', 'M09'], ['walk', 'M03'], ['run', 'M04'],
  ['backward', 'M06'], ['strafeLeft', 'M07'], ['strafeRight', 'M08'], ['stop', 'M10'],
])
const dodge = new Map([
  ['front', 'D05'], ['back', 'D06'], ['left', 'D07'], ['right', 'D08'],
])

// Read only own data fields. Missing fields, getters and inaccessible records give no answer.
function field(record, key) {
  try {
    if (record && typeof record === 'object' && !Array.isArray(record)) {
      return Object.getOwnPropertyDescriptor(record, key)?.value
    }
  } catch {
    return undefined
  }
}

function candidate(host) {
  const action = field(host, 'actionId')
  const state = field(host, 'resolved')
  if (movement.has(action)) return gait.get(state)
  if (action === 'move.sprint') {
    if (state === 'sprint') return 'M05'
    if (state === 'backstep') return 'D06'
    if (state === 'dodge') return dodge.get(field(host, 'direction'))
  }
  if (action === 'combat.attack' && state === 'basic') {
    const stage = field(host, 'stage')
    if (Number.isInteger(stage) && stage >= 1 && stage <= 3) return 'A0' + stage
  }
  if (action === 'combat.parry' && state === 'parry') return 'D04'
}

// The caller supplies one start per action and a Set of usable clips for this outfit.
export function visualChoice(host, available) {
  if (field(host, 'accepted') !== true || field(host, 'phase') !== 'start') {
    return {mode: 'keep'}
  }
  const id = candidate(host)
  if (id) {
    try {
      // Require real Set membership, even if a caller overrides .has().
      if (Set.prototype.has.call(available, id)) return {mode: 'clip', id}
    } catch {
      // Missing or invalid approval data. Preserve the floor's own presentation.
    }
  }
  return {mode: 'native'}
}
