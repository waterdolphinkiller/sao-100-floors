// ai_assisted: true, human_reviewed: false
import assert from 'node:assert/strict'
export function inspectSkin(scene) {
  let count = 0
  const used = new Set()
  scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    if (!o.isSkinnedMesh) return
    count++
    const { skinIndex: j, skinWeight: w } = o.geometry.attributes
    assert(
      j && w && j.count === w.count && w.count === o.geometry.attributes.position.count,
      'AVATAR-E109 缺權重',
    )
    const n = o.skeleton.bones.length
    assert(
      o.skeleton.boneInverses.length === n &&
        o.skeleton.boneInverses.every(
          (m) => Number.isFinite(m.determinant()) && Math.abs(m.determinant()) > 1e-10,
        ),
      'AVATAR-E110 反綁定矩陣錯誤',
    )
    for (let i = 0; i < j.count; i++) {
      let total = 0
      for (let k = 0; k < 4; k++) {
        const bone = j.getComponent(i, k),
          weight = w.getComponent(i, k)
        if (!Number.isInteger(bone) || bone < 0 || bone >= n || !(weight >= 0 && weight <= 1))
          throw Error('AVATAR-E111 頂點 ' + i)
        if (weight > 0) used.add(o.skeleton.bones[bone])
        total += weight
      }
      if (Math.abs(total - 1) > 0.005) throw Error('AVATAR-E112 權重總和 ' + i)
    }
  })
  assert(count, 'AVATAR-E113 未綁骨')
  return used.size
}
