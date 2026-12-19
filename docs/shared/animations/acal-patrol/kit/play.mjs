// ACAL four-clip native example. AI-assisted, human_reviewed: false.
// This is a player for the supplied motion data, not a generic retargeter.
import {
  AnimationMixer, AttachedBindMode, InterpolateLinear, LoopOnce,
  NormalAnimationBlendMode, PropertyBinding,
} from 'three'

const ok = (condition, message) => { if (!condition) throw Error(message) }
const near = (x, y) => Math.abs(x - y) <= 2e-6
const safe = name => PropertyBinding.sanitizeNodeName(name)
const occupied = new WeakSet()
const plan = {
  M01: ['Idle', 60, 0], M09: ['Start', 56, 0.6],
  M03: ['Walk', 64, 1.2], M10: ['Stop', 48, 0.3],
}

function validateProfile(p) {
  const bones = Object.values(p.bones)
  const same = (a, b) => a.length === b.length && new Set(a).size === a.length &&
    new Set(b).size === b.length && a.every(k => b.includes(k))
  const core = ['hips', 'spine', 'head', ...['left', 'right'].flatMap(side =>
    ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map(end => side + end))]
  ok(p.units === 'm' && p.up === '+Y' && p.forward === '+Z' && p.groundY === 0, 'Wrong basis')
  ok(same(core, p.required) && p.optional.length === 16, 'Wrong humanoid profile')
  ok(bones.length === 46 && p.bones.Root?.parent === null &&
    bones.filter(b => b.parent === null).length === 1, 'Wrong native hierarchy')
  ok(same(bones.filter(b => b.role === 'required').flatMap(b => b.targets), core), 'Required roles changed')
  ok(same(bones.flatMap(b => b.targets), [...core, ...p.optional]), 'Duplicate or missing roles')
  ok(same(Object.keys(p.clips), Object.keys(plan)), 'Unexpected clips')
  ok(p.fps === 60 && p.order.join('/') === 'M01/M09/M03/M03/M10/M01', 'Unknown plan')
}

// The host decides how to use zM. Never add the cumulative route twice.
export function clock(profile) {
  validateProfile(profile)
  const fps = profile.fps
  let first = 0, startZ = 0
  const steps = profile.order.map((id, index) => {
    const entry = profile.clips[id]
    const [name, frames, distance] = plan[id]
    ok(entry.name === name && entry.frames === frames, 'Invalid name or duration ' + id)
    const t = Array.from(entry.travelZM)
    ok(t.length === frames + 1 && t[0] === 0 && near(t.at(-1), distance) &&
      t.every((s, i) => Number.isFinite(s) && (!i || s >= t[i-1])), 'Invalid travel ' + id)
    const clip = Object.freeze({...entry, travelZM: Object.freeze(t)})
    const step = {id, index, first, startZ, end: first + frames, clip}
    first = step.end
    startZ += t.at(-1)
    return Object.freeze(step)
  })
  Object.freeze(steps)
  const end = steps.at(-1).end
  function at(seconds) {
    if (!Number.isFinite(seconds)) throw new RangeError('Expected seconds')
    let f = Math.min(end, Math.max(0, seconds * fps))
    if (Math.abs(f - Math.round(f)) < 1e-10) f = Math.round(f)
    const step = steps.find(s => f < s.end) ?? steps.at(-1)
    const frame = f - step.first, t = step.clip.travelZM, i = Math.floor(frame)
    const zM = step.startZ + t[i] + (frame - i) * ((t[i+1] ?? t[i]) - t[i])
    return {id: step.id, index: step.index, frame, localS: frame / fps, zM, seconds: f / fps}
  }
  return {steps, durationS: end / fps, at}
}

// Accept both GLTFLoader's HandR and the original Hand.R, never both at once.
function readRig(root, table) {
  const expected = new Map(Object.keys(table).map(k => [safe(k), k]))
  ok(expected.size === 46, 'Expected 46 unique source joint names')
  const nodes = new Map()
  root.traverse(o => {
    const name = expected.get(o.name) ?? (Object.hasOwn(table, o.name) ? o.name : null)
    if (!name) return
    ok(!nodes.has(name), 'Duplicate ' + name)
    nodes.set(name, o)
  })
  for (const [name, {parent}] of Object.entries(table)) {
    const n = nodes.get(name)
    ok(n, 'Missing ' + name)
    ok(parent === null || n.parent === nodes.get(parent), 'Invalid parent for ' + name)
    ok(n.matrixAutoUpdate && n.matrixWorldAutoUpdate, 'Frozen joint ' + name)
    ok(near(n.quaternion.length(), 1), 'Invalid orientation ' + name)
  }
  return nodes
}

function checkWeights(mesh) {
  const {position, skinIndex, skinWeight} = mesh.geometry.attributes
  const count = position?.count, boneCount = mesh.skeleton.bones.length
  ok(count > 0 && [skinIndex, skinWeight].every(a => a?.itemSize === 4 && a.count === count),
    'Missing or mismatched skin attributes')
  for (let i = 0; i < count; ++i) {
    let sum = 0
    for (let k = 0; k < 4; ++k) {
      const j = skinIndex.getComponent(i, k), w = skinWeight.getComponent(i, k)
      if (!Number.isInteger(j) || j < 0 || j >= boneCount) throw Error('Invalid skin index at vertex ' + i)
      if (!(w >= 0 && w <= 1)) throw Error('Invalid skin weight at vertex ' + i)
      sum += w
    }
    if (Math.abs(sum - 1) > 1e-4) throw Error('Unnormalized skin weights at vertex ' + i)
  }
}

// Test a fresh, isolated character before mount. Check each mesh separately.
// Quantized files can encode a common nonidentity decompression matrix in all
// inverse binds. Require consistency across this skin rather than identity.
function checkSkins(root, joints, skins, owned) {
  ok(!root.parent, 'Use an isolated, unmounted character')
  for (let o = joints.get('Root').parent; o; o = o.parent) {
    if (o.matrixAutoUpdate) o.updateMatrix()
    ok(o.matrixWorldAutoUpdate && o.matrix.elements.every((x, i) => near(x, Number(i % 5 === 0))),
      'Unexpected outer transform')
  }
  ok(skins.length > 0, 'No native skin')
  root.updateMatrixWorld(true)
  const bound = new Set()
  for (const mesh of skins) {
    ok(mesh.bindMode === AttachedBindMode, 'Expected an attached skin')
    const {bones, boneInverses} = mesh.skeleton
    ok(bones.length && bones.length === boneInverses.length && new Set(bones).size === bones.length,
      'Inconsistent skin bone table')
    let reference
    for (const [i, bone] of bones.entries()) {
      ok(bone?.isBone && owned.has(bone), 'Foreign skeleton bone')
      bound.add(bone)
      const bind = bone.matrixWorld.clone().multiply(boneInverses[i]).multiply(mesh.bindMatrix)
      reference ??= bind.elements
      ok(Math.abs(bind.determinant()) > 1e-12 &&
        bind.elements.every((v, j) => Number.isFinite(v) && Math.abs(v - reference[j]) < 2e-5),
        'Inconsistent inverse bind ' + bone.name)
    }
    checkWeights(mesh)
  }
  for (const [name, node] of joints) ok(bound.has(node), 'Unbound ' + name)
}

function checkKeys(track, prop, duration) {
  const rotation = prop === 'quaternion'
  const {times, values} = track
  const width = rotation ? 4 : 3
  const error = 'Invalid keyframes ' + track.name
  ok(track.ValueTypeName === (rotation ? 'quaternion' : 'vector') &&
    track.getInterpolation() === InterpolateLinear && times.length >= 2 &&
    times[0] === 0 && near(times.at(-1), duration) &&
    values.length === times.length * width && values.every(Number.isFinite), error)
  for (let i = 0; i < times.length; ++i) {
    ok(!i || times[i] > times[i-1], error)
    if (rotation) {
      const n = i * 4
      ok(near(Math.hypot(values[n], values[n+1], values[n+2], values[n+3]), 1), error)
    }
  }
}

// The four native clips have different channel sets. The exact whitelist
// prevents a partially loaded action from silently losing an arm or a leg.
function mapClip(id, animations, joints, root) {
  const [name, frames] = plan[id]
  const matches = animations.filter(a => a.name === name)
  ok(matches.length === 1 && near(matches[0].duration, frames / 60) &&
    matches[0].blendMode === NormalAnimationBlendMode, 'Missing or changed ' + id)
  const expected = new Map()
  for (const [bone, node] of joints) {
    if (bone === 'Root' && id !== 'M01') continue
    expected.set(safe(bone) + '.quaternion', [node, 'quaternion'])
    if (id !== 'M03' || bone === 'Pelvis') expected.set(safe(bone) + '.position', [node, 'position'])
  }
  const clip = matches[0].clone()
  for (const track of clip.tracks) {
    const field = expected.get(track.name)
    ok(field, 'Unexpected or duplicate track ' + track.name)
    expected.delete(track.name)
    const [node, prop] = field
    checkKeys(track, prop, clip.duration)
    ok(PropertyBinding.findNode(root, node.uuid) === node, 'Ambiguous target ' + node.name)
    // Each actor gets independent clip bindings. The source remains reusable.
    track.name = node.uuid + '.' + prop
  }
  ok(expected.size === 0, 'Missing track ' + expected.keys().next().value)
  return clip
}

export function bindPatrol(root, motion, profile, {requireSkin = false} = {}) {
  const timer = clock(profile)
  const rest = readRig(motion.scene, profile.bones)
  const joints = readRig(root, profile.bones)
  const owned = new Set(), skins = []
  root.traverse(node => {
    owned.add(node)
    if (node.isSkinnedMesh) skins.push(node)
  })
  for (const [name, n] of joints) {
    const r = rest.get(name)
    ok(!occupied.has(n), 'Already bound ' + name)
    ok(!owned.has(r), 'Use a separate candidate, not the motion source')
    ok(n.position.distanceTo(r.position) < 1e-5 && n.scale.distanceTo(r.scale) < 1e-5 &&
      n.quaternion.clone().normalize().angleTo(r.quaternion.clone().normalize()) < 2e-5,
      'Rest transform mismatch ' + name)
  }
  if (requireSkin || skins.length) checkSkins(root, joints, skins, owned)
  ok(motion.animations.length === 4, 'Expected four native clips')
  const clips = Object.keys(plan).map(id => [id, mapClip(id, motion.animations, joints, root)])
  const mixer = new AnimationMixer(root)
  const actions = new Map(clips.map(([id, clip]) => [id, mixer.clipAction(clip).setLoop(LoopOnce, 1)]))
  const driven = [...joints.values()]
  for (const node of driven) occupied.add(node)
  let current = null, disposed = false
  function refresh() {
    root.parent?.updateWorldMatrix(true, false)
    root.updateMatrixWorld(true)
  }
  function sample(seconds) {
    ok(!disposed, 'Released')
    const step = timer.at(seconds), next = actions.get(step.id)
    if (current !== next) {
      current?.stop()
      current = next.reset().play()
      current.paused = true
      current.clampWhenFinished = true
    }
    current.time = current.getClip().duration * step.frame / timer.steps[step.index].clip.frames
    mixer.update(0)
    refresh()
    return step
  }
  function release() {
    if (disposed) return
    disposed = true
    try {
      mixer.stopAllAction()
      mixer.uncacheRoot(root)
      refresh()
    } finally {
      for (const node of driven) occupied.delete(node)
    }
  }
  return {...timer, sample, release, joints}
}

// The host owns visibility, movement and shared GPU resources. On failure,
// an optional candidate.discard() may release *candidate-owned* resources.
export async function preparePatrol(loadCandidate, oldPlayer, {requireSkin = true} = {}) {
  let candidate, next
  try {
    const loaded = await loadCandidate()
    const {root, motion, profile} = loaded
    ok(root && root !== oldPlayer?.root, 'Cannot bind the active character')
    ok(!root.parent, 'Use an isolated, unmounted character')
    root.traverse(node => {
      ok(node !== oldPlayer?.root && !occupied.has(node), 'Cannot bind the active character')
    })
    candidate = loaded
    next = bindPatrol(root, motion, profile, {requireSkin})
    next.sample(0)
    return {ok: true, player: {root, ...next}}
  } catch (error) {
    const result = {ok: false, player: oldPlayer, reason: String(error?.message ?? error)}
    try { next?.release() }
    catch (e) { result.releaseError = String(e?.message ?? e) }
    try { await candidate?.discard?.() }
    catch (e) { result.discardError = String(e?.message ?? e) }
    return result
  }
}
