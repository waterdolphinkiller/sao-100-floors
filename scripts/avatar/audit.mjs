// ai_assisted: true, human_reviewed: false
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { catalog as m, T, decode } from './headless.mjs'
import { sha } from './binary.mjs'
import { inspectSkin } from './inspect.mjs'
import { reference } from './reference.mjs'
const { examples, pilots, rest, adapt } = await import('../../docs/shared/avatar/adapt.mjs')
const lib = await decode(m.library.path),
  source = rest(lib.scene)
const dir = process.argv[2]
function sample(scene, target, sourceClip) {
  const { clip, skipped } = adapt(source, target, sourceClip)
  const mixer = new T.AnimationMixer(scene)
  const action = mixer.clipAction(clip)
  action.setLoop(T.LoopOnce, 1)
  action.clampWhenFinished = true
  action.play()
  const frames = Math.ceil(clip.duration * 60),
    feet = [[], []]
  let mesh,
    maxStretch = 0,
    maxTravel = 0
  scene.traverse((o) => {
    if (o.isSkinnedMesh) mesh = o
  })
  assert(mesh)
  const g = mesh.geometry,
    first = []
  scene.updateMatrixWorld(true)
  mesh.skeleton.update()
  for (let j = 0; j < 32; j++)
    first.push(
      mesh
        .getVertexPosition(Math.floor((j * g.attributes.position.count) / 32), new T.Vector3())
        .applyMatrix4(mesh.matrixWorld),
    )
  for (let i = 0; i <= frames; i++) {
    mixer.setTime((i * clip.duration) / frames)
    scene.updateMatrixWorld(true)
    mesh.skeleton.update()
    for (const [name, r] of target) {
      if (!r.node.matrixWorld.elements.every(Number.isFinite)) throw Error('AVATAR-E114 ' + name)
      if (!['Pelvis', 'Root'].includes(name) && r.position.length() > 0.001)
        maxStretch = Math.max(maxStretch, Math.abs(r.node.position.length() / r.position.length() - 1))
    }
    for (let k = 0; k < 2; k++)
      feet[k].push(target.get(k ? 'ToeR' : 'ToeL').node.getWorldPosition(new T.Vector3()))
    for (let j = 0; j < 32; j++) {
      const p = mesh
        .getVertexPosition(Math.floor((j * g.attributes.position.count) / 32), new T.Vector3())
        .applyMatrix4(mesh.matrixWorld)
      assert(p.toArray().every(Number.isFinite) && p.length() < 6, 'AVATAR-E115 非法變形')

      maxTravel = Math.max(maxTravel, p.distanceTo(first[j]))
    }
  }
  assert(maxTravel > 0.00001 && maxStretch < 0.01, clip.name)
  mixer.stopAllAction()
  mixer.uncacheRoot(scene)
  const minY = Math.min(...feet.flat().map((v) => v.y)),
    maxY = Math.max(...feet.flat().map((v) => v.y))
  return {
    name: clip.name,
    frames: frames + 1,
    tracks: clip.tracks.length,
    skipped,
    travelMm: Math.round(maxTravel * 1000),
    toeRangeMm: [minY, maxY].map((x) => Math.round(x * 1000)),
    maxStretch,
    contact: 'unverified',
    visual: 'pending',
  }
}
const report = {
  policy: '60 Hz inclusive endpoints, 32 skinned points per sample. Not ground contact approval.',
  library: m.library.sha256,
  assets: {},
  tests: {},
}
const idOf = (a) => a.path.split('/').at(-1).slice(0, -4)
for (const a of m.assets.filter((a) => ['players', 'npcs'].includes(a.type))) {
  const id = idOf(a),
    bytes = readFileSync(a.path)
  assert.equal(sha(bytes), a.sha256)
  const g = await decode(bytes)
  const bones = []
  g.scene.updateMatrixWorld(true)
  g.scene.traverse((n) => {
    if (n.isBone)
      bones.push({
        id: n.name,
        parent: n.parent.name,
        position: n.position.toArray(),
        rotation: n.quaternion.toArray(),
        length: n.position.length(),
      })
  })
  report.assets[id] = {
    sha: a.sha256,
    check: a.check,
    bones,
    low: a.low,
    expressions: a.expressions,
    animations: g.animations.map((c) => ({ name: c.name, seconds: c.duration, tracks: c.tracks.length })),
    used: bones.length ? inspectSkin(g.scene) : 0,
  }
  if (
    ![...pilots, 'hero_yuuki', 'hero_asuna_low', 'hero_kirito_low', 'hero_yuuki_low', 'player-run'].includes(
      id,
    )
  )
    continue
  const target = rest(g.scene)
  inspectSkin(g.scene)
  report.tests[id] = examples.map((name) =>
    sample(
      g.scene,
      target,
      lib.animations.find((c) => c.name === name),
    ),
  )
  console.log(id, report.tests[id].length)
}
for (const [id, b] of [
  ['gauge110', reference()],
  ['gauge65', reference(false)],
]) {
  const { scene } = await decode(b)
  const target = rest(scene)
  console.log(id, inspectSkin(scene), b.length)
  report.tests[id] = examples.map((name) =>
    sample(
      scene,
      target,
      lib.animations.find((c) => c.name === name),
    ),
  )
}
if (dir) writeFileSync(join(dir, 'audit.json'), JSON.stringify(report, null, 2))
console.log('OK', Object.keys(report.assets).length, Object.values(report.tests).flat().length)
