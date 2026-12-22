// ai_assisted: true, human_reviewed: false
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { decode, T } from './headless.mjs'
import { layout } from './reference.mjs'
import { inspectSkin } from './inspect.mjs'
import { documentOf } from './binary.mjs'
export const contract = {
  version: 'standard-65-rc1',
  units: 'metre',
  up: '+Y',
  forward: '+Z',
  left: '+X',
  rotation: 'identity xyzw in GLB rest frame',
  positionTolerance: 0.002,
  angleToleranceDegrees: 1,
  budget: 3145728,
  bones: layout(),
}
export async function validate(input) {
  assert(input.length <= contract.budget, 'AVATAR-E203 GLB > 3 MiB')
  const { d } = documentOf(input)
  assert.equal(d.skins?.length, 1, 'AVATAR-E113 須提供單一測試蒙皮')
  const skin = d.skins[0]
  assert.equal(skin.joints.length, 65, 'AVATAR-E102 候選範本須 65 個關節')
  const map = new Map(skin.joints.map((i) => [d.nodes[i].name, i]))
  assert.equal(map.size, 65, 'AVATAR-E101 具名骨重複')
  const children = new Set()
  for (const n of d.nodes)
    for (const i of n.children ?? []) {
      assert(!children.has(i) && d.nodes[i], 'AVATAR-E106 多重父節點或非法索引')
      children.add(i)
    }
  const seen = new Set()
  function visit(i) {
    assert(!seen.has(i) && d.nodes[i], 'AVATAR-E106 循環或重複節點')
    seen.add(i)
    for (const child of d.nodes[i].children ?? []) visit(child)
  }
  for (const i of d.scenes[d.scene ?? 0].nodes) visit(i)
  assert.equal(seen.size, d.nodes.length, 'AVATAR-E106 孤立節點')
  for (const b of contract.bones) {
    assert(map.has(b.name), 'AVATAR-E103 缺少 ' + b.name)
    if (b.parent)
      assert(
        d.nodes[map.get(b.parent)]?.children?.includes(map.get(b.name)),
        'AVATAR-E106 父鏈錯誤 ' + b.name,
      )
  }
  const { scene } = await decode(input),
    used = inspectSkin(scene)
  for (const b of contract.bones) {
    const o = scene.getObjectByName(b.name)
    assert(o?.isBone, 'AVATAR-E103 ' + b.name)
    assert(
      o.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(...b.point)) <= contract.positionTolerance,
      'AVATAR-E116 靜止姿勢偏移 ' + b.name,
    )
    assert(
      o.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()) <= Math.PI / 180,
      'AVATAR-E117 局部軸偏移 ' + b.name,
    )
    assert(
      o.getWorldScale(new T.Vector3()).distanceTo(new T.Vector3(1, 1, 1)) < 0.001,
      'AVATAR-E118 比例 ' + b.name,
    )
  }
  return { profile: contract.version, joints: 65, used, visual: 'pending', human_reviewed: false }
}
