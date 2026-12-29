// Apply the sample's garment correction after mixer.update, before rendering.
// Work from untouched rest positions, never from the last frame's output.
export function fitHem(T, root) {
  const rig = root.getObjectByName('Rig')
  const bone = name => root.getObjectByName('mixamorig' + name)
  const garments = []
  for (const name of ['Base_Silk', 'Coat_Tide', 'Dress_Market', 'Dress_Stitch', 'Cape_Dusk']) {
    const part = root.getObjectByName(name)
    if (!part) throw Error(name)
    part.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return
      const original = mesh.geometry
      const geometry = original.clone()
      const { position } = geometry.attributes
      const subset = []
      for (let i = 0; i < position.count; i++) {
        const point = new T.Vector3().fromBufferAttribute(position, i)
        if (point.y < 0.921) subset.push([i, point])
      }
      if (!subset.length) return geometry.dispose()
      mesh.geometry = geometry
      garments.push({ name, mesh, original, geometry, subset })
    })
  }

  const point = new T.Vector3(), skin = new T.Matrix4()
  const inverse = new T.Matrix4(), toRig = new T.Matrix4()
  const hip = new T.Vector3()
  const ankles = [new T.Vector3(), new T.Vector3()]
  const knees = [new T.Vector3(), new T.Vector3()]
  function update() {
    root.updateMatrixWorld(true)
    toRig.copy(rig.matrixWorld).invert()
    const get = (n, p) => p.setFromMatrixPosition(bone(n).matrixWorld).applyMatrix4(toRig)
    get('Hips', hip)
    for (const [j, side] of ['Left', 'Right'].entries()) {
      get(side + 'Foot', ankles[j])
      get(side + 'Leg', knees[j])
    }
    const travel = Math.abs(ankles[0].z - ankles[1].z)
    const front = Math.max(knees[0].z, knees[1].z, ankles[0].z, ankles[1].z)
    const back = Math.min(ankles[0].z, ankles[1].z)
    const done = new Set()
    for (const { name, mesh, geometry, subset } of garments) {
      const sk = mesh.skeleton
      const { position, skinWeight, skinIndex } = geometry.attributes
      if (!done.has(sk)) { sk.update(); done.add(sk) }
      const cape = name === 'Cape_Dusk'
      inverse.copy(toRig).multiply(mesh.matrixWorld).multiply(mesh.bindMatrixInverse)
      for (const [i, p] of subset) {
        const blend = Math.min(1, Math.max(0, (0.918 - p.y) / 0.22))
        const z = p.z - 0.028
        const bend = Math.min(1, Math.max(0, (0.87 - p.y) / 0.32))
        const extend = z >= 0 ? Math.max(0, front - 0.062) : Math.max(0, -back - 0.02) + (cape ? 0.075 : 0)
        const flare = Math.min(1, Math.abs(z) / 0.185)
        point.set(
          p.x * (1 + 0.085 * bend) + hip.x - 0.00444,
          p.y + hip.y - 0.87615 + 0.075 * travel * bend,
          p.z + Math.sign(z) * flare * extend * (0.76 + 0.31 * bend) + (cape ? -0.063 : 0),
        )
        skin.elements.fill(0)
        for (let k = 0; k < 4; k++) {
          const weight = skinWeight.getComponent(i, k)
          if (!weight) continue
          const offset = skinIndex.getComponent(i, k) * 16
          for (let n = 0; n < 16; n++) skin.elements[n] += weight * sk.boneMatrices[offset + n]
        }
        skin.premultiply(inverse).multiply(mesh.bindMatrix).invert()
        point.applyMatrix4(skin).lerp(p, 1 - blend)
        position.setXYZ(i, point.x, point.y, point.z)
      }
      position.needsUpdate = true
    }
  }
  function dispose() {
    for (const { mesh, original, geometry } of garments) {
      mesh.geometry = original
      geometry.dispose()
    }
  }
  return { update, dispose }
}
