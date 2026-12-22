// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
import * as T from 'three'

export const examples = [
  'Idle',
  'Walk',
  'Run',
  'Sprint',
  'WalkStart',
  'StopBrake',
  'Jump',
  'LandHard',
  'Slash1',
  'ShieldGuard',
  'TalkPoint',
  'BlacksmithHammer',
]
export const pilots = [
  'hero_kirito',
  'hero_asuna',
]
export const core = [
  'Root',
  'Pelvis',
  'Spine',
  'Chest',
  'Neck',
  'Head',
  ...['L', 'R'].flatMap((s) =>
    ['Clavicle', 'Arm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe'].map((n) => n + s),
  ),
]
const v = (...a) => new T.Vector3(...a),
  q = () => new T.Quaternion()
const world = (o) => o.getWorldPosition(v())
const rot = (o) => o?.getWorldQuaternion(q()) ?? q()
const clean = (n) => n.replaceAll('.', '')
export function rigMap(scene) {
  scene.updateMatrixWorld(true)
  const map = new Map()
  scene.traverse((o) => {
    if (!o.isBone && !core.includes(clean(o.name)) && !/^(Front|Back|Side|Twist|Fingers|Thumb)/u.test(o.name))
      return
    const id = clean(o.name)
    if (map.has(id)) throw Error('AVATAR-E101 重複骨位 ' + id)
    map.set(id, o)
  })
  return map
}
export function rest(scene) {
  const map = rigMap(scene)
  for (const n of core) if (!map.has(n)) throw Error('AVATAR-E103 缺少 ' + n)
  const result = new Map()
  for (const [name, b] of map) {
    const parent = rot(b.parent)
    result.set(name, {
      node: b,
      local: b.quaternion.clone(),
      position: b.position.clone(),
      parent,
      world: rot(b),
      point: world(b),
      parentName: clean(b.parent?.name ?? ''),
    })
  }
  return result
}
// Transfer the motion delta in the parent rest frame. Never copy source bone lengths.
export function adapt(source, target, clip) {
  const ratio = target.get('Pelvis').point.y / source.get('Pelvis').point.y
  const output = [],
    skipped = []
  for (const n of core.slice(1))
    if (
      source.get(n).parentName !== target.get(n).parentName &&
      !(
        n === 'Chest' &&
        target.get('Chest').parentName === 'Spine3' &&
        target.get('Spine3')?.parentName === 'Spine2' &&
        target.get('Spine2')?.parentName === 'Spine'
      )
    )
      throw Error('AVATAR-E106 父鏈不符 ' + n)
  for (const tr of clip.tracks) {
    const dot = tr.name.lastIndexOf('.'),
      name = clean(tr.name.slice(0, dot)),
      prop = tr.name.slice(dot + 1)
    const a = source.get(name),
      b = target.get(name)
    if (!a || !b) {
      if (!skipped.includes(name)) skipped.push(name)
      continue
    }
    if (prop === 'scale' || (prop === 'position' && !['Root', 'Pelvis'].includes(name))) continue
    const t = tr.clone()
    t.name = b.node.name + '.' + prop
    const left = b.parent.clone().invert().multiply(a.parent)
    const right = a.world.clone().invert().multiply(b.world)
    if (prop === 'quaternion') {
      for (let i = 0; i < t.values.length; i += 4)
        q().fromArray(t.values, i).premultiply(left).multiply(right).normalize().toArray(t.values, i)
    } else if (prop === 'position') {
      for (let i = 0; i < t.values.length; i += 3)
        v()
          .fromArray(t.values, i)
          .sub(a.position)
          .applyQuaternion(left)
          .multiplyScalar(ratio)
          .add(b.position)
          .toArray(t.values, i)
    } else continue
    output.push(t)
  }
  if (!output.length) throw Error('AVATAR-E107 沒有可用軌道')
  return { clip: new T.AnimationClip(clip.name, clip.duration, output), skipped }
}

// Estimate one stance interval per foot. Lock only the preview root, never gameplay displacement.
export function stancePreview(object, target, clip) {
  if (!['Walk', 'Run', 'Sprint'].includes(clip.name)) return null
  const mixer = new T.AnimationMixer(object),
    action = mixer.clipAction(clip)
  const frames = Math.ceil(clip.duration * 60)
  const table = Array.from({ length: frames }, () => ({ offset: v(), weight: 0 }))
  const tracks = []
  action.play()
  for (const side of ['L', 'R']) {
    const toe = target.get('Toe' + side),
      samples = []
    for (let i = 0; i < frames; i++) {
      mixer.setTime((i * clip.duration) / frames)
      const point = world(toe.node)
      object.worldToLocal(point)
      samples.push({ i, point })
    }
    const floor = Math.min(...samples.map((x) => x.point.y))
    let span = [],
      best = []
    for (const s of samples.concat(samples)) {
      if (s.point.y <= floor + 0.02) {
        span.push(s)
        if (span.length > frames) span.shift()
      } else span = []
      if (span.length > best.length) best = span.slice()
    }
    tracks.push({ best, toe })
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(object)
  // When both feet exchange support without a flight gap, the two
  // contact endpoints must agree on displacement of the common root.
  const coverage = tracks.reduce((n, t) => n + t.best.length, 0) / frames
  const exchange = T.MathUtils.smoothstep(coverage, 0.75, 1)
  const slope =
    tracks.reduce((s, { best }) => {
      if (best.length < 2) return s
      const mid = (best.length - 1) / 2
      const fit =
        best.reduce((sum, r, i) => sum + (i - mid) * r.point.z, 0) /
        best.reduce((sum, _, i) => sum + (i - mid) ** 2, 0)
      const displacement = (best.at(-1).point.z - best[0].point.z) / (best.length - 1)
      return s + T.MathUtils.lerp(fit, displacement, exchange)
    }, 0) / 2
  for (const { best, toe } of tracks) {
    if (best.length < 3 || best.length === frames) continue
    const mean = best.reduce((p, r) => p.add(r.point), v()).multiplyScalar(1 / best.length)
    best.forEach(({ point, i }, k) => {
      const off = v(mean.x, toe.point.y, mean.z + (k - (best.length - 1) / 2) * slope).sub(point)
      const w = 1 / Math.max(0.002, point.y - toe.point.y + 0.012)
      table[i].offset.addScaledVector(off, w)
      table[i].weight += w
    })
  }
  for (const t of table) if (t.weight) t.offset.divideScalar(t.weight)
  const find = (i, step) => {
    for (let k = 1; k < frames; k++) {
      const t = table[(i + k * step + frames) % frames]
      if (t.weight) return [t.offset, k]
    }
    return [v(), 1]
  }
  table.forEach((t, i) => {
    if (!t.weight) {
      const [a, left] = find(i, -1),
        [b, right] = find(i, 1)
      t.offset.lerpVectors(a, b, T.MathUtils.smoothstep(left / (left + right), 0, 1))
    }
    t.offset.clampLength(0, 0.1)
  })
  return {
    speed: (-slope * frames) / clip.duration,
    offset(t) {
      const f = (t / clip.duration) * frames,
        k = Math.floor(f)
      return table[k % frames].offset.clone().lerp(table[(k + 1) % frames].offset, f - k)
    },
  }
}
