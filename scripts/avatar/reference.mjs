// ai_assisted: true, human_reviewed: false. Original mechanical calibration dummy.
import { T } from './headless.mjs'
import { documentOf } from './binary.mjs'
export function layout() {
  const nodes = []
  function joint(name, parent, x, y, z = 0, role = 'body') {
    nodes.push({ name, parent, point: [x, y, z], role })
  }
  joint('Root', null, 0, 0)
  joint('Pelvis', 'Root', 0, 0.9)
  joint('Spine', 'Pelvis', 0, 1)
  joint('Spine2', 'Spine', 0, 1.09)
  joint('Spine3', 'Spine2', 0, 1.18)
  joint('Chest', 'Spine3', 0, 1.28)
  joint('Neck', 'Chest', 0, 1.46)
  joint('Head', 'Neck', 0, 1.53)
  joint('Jaw', 'Head', 0, 1.56, 0.07, 'face')
  for (const s of ['L', 'R']) {
    const side = s === 'L' ? 1 : -1
    function add(n, p, x, y, z, role) {
      joint(n + s, ['Pelvis', 'Chest', 'Head'].includes(p) ? p : p + s, x * side, y, z, role)
    }
    add('Eye', 'Head', 0.035, 1.64, 0.079, 'face')
    add('Clavicle', 'Chest', 0.042, 1.408)
    add('Arm', 'Clavicle', 0.17, 1.398)
    add('Forearm', 'Arm', 0.32, 1.145)
    add('Hand', 'Forearm', 0.443, 0.925, 0.022)
    add('UpperTwist', 'Arm', 0.24, 1.275, 0, 'twist')
    add('Twist', 'Forearm', 0.38, 1.04, 0, 'twist')
    for (const [i, f] of ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].entries()) {
      for (let k = 1; k <= 3; k++)
        add(
          f + k,
          k === 1 ? 'Hand' : f + (k - 1),
          0.451 + 0.013 * k,
          0.89 - 0.023 * k,
          0.064 - i * 0.019,
          'finger',
        )
    }
    add('Thigh', 'Pelvis', 0.088, 0.885)
    add('Calf', 'Thigh', 0.094, 0.47, 0.018)
    add('Foot', 'Calf', 0.1, 0.098, -0.016)
    add('Toe', 'Foot', 0.1, 0.04, 0.115)
    add('ThighTwist', 'Thigh', 0.091, 0.67, 0, 'twist')
    add('CalfTwist', 'Calf', 0.097, 0.28, 0, 'twist')
  }
  return nodes
}
export function reference(extra = true) {
  const joints = layout()
  if (extra)
    for (let i = 0; i < 45; i++) {
      const a = (i * 2 * Math.PI) / 45
      joints.push({
        name: 'Trim' + i,
        parent: 'Pelvis',
        point: [0.16 * Math.sin(a), 0.84, 0.142 * Math.cos(a)],
        role: 'trim',
      })
    }
  const d = {
    asset: { version: '2.0', generator: 'AVATAR-P3-calibration-1' },
    scene: 0,
    scenes: [{ nodes: [0, joints.length] }],
    nodes: [],
    buffers: [{ byteLength: 0 }],
    bufferViews: [],
    accessors: [],
    materials: [
      {
        pbrMetallicRoughness: {
          baseColorFactor: [0.23, 0.67, 0.87, 1],
          metallicFactor: 0.1,
          roughnessFactor: 0.66,
        },
      },
    ],
  }
  const json = Buffer.from(JSON.stringify(d)),
    n = (json.length + 3) & ~3,
    b = Buffer.alloc(28 + n, 32)
  b.write('glTF')
  b.writeUInt32LE(2, 4)
  b.writeUInt32LE(b.length, 8)
  b.writeUInt32LE(n, 12)
  b.write('JSON', 16)
  json.copy(b, 20)
  b.writeUInt32LE(0, 20 + n)
  b.writeUInt32LE(0x004e4942, 24 + n)
  const doc = documentOf(b),
    out = doc.d
  const positions = [],
    normals = [],
    indices = [],
    weights = [],
    ibm = [],
    v = (a) => new T.Vector3(...a)
  for (const [i, j] of joints.entries()) {
    const start = v(j.point),
      parent = joints.find((k) => k.name === j.parent)
    const children = joints.flatMap((k, n) => (k.parent === j.name ? [n] : []))
    out.nodes.push({
      name: j.name,
      translation: start
        .clone()
        .sub(v(parent?.point ?? [0, 0, 0]))
        .toArray(),
      ...(children.length ? { children } : {}),
    })
    ibm.push(...new T.Matrix4().makeTranslation(-start.x, -start.y, -start.z).toArray())
    let end = children.length ? v(joints[children[0]].point) : start.clone().add(new T.Vector3(0, -0.024, 0))
    let r = { face: 0.009, twist: 0.019, trim: 0.009, finger: 0.008 }[j.role] ?? 0.038
    if (j.name === 'Root') {
      end = new T.Vector3(0, 0.015, 0)
      r = 0.008
    }
    if (j.name === 'Head') {
      end = new T.Vector3(0, 1.664, 0)
      r = 0.082
    }
    if (j.name === 'Chest' || j.name.startsWith('Spine') || j.name === 'Pelvis') r = 0.092
    if (j.name.startsWith('Hand')) end = start.clone().add(new T.Vector3(0, -0.06, 0))
    if (j.role === 'trim') end = start.clone().add(new T.Vector3(0, -0.16, 0))
    const delta = end.clone().sub(start)
    const geo = new T.CapsuleGeometry(r, delta.length(), 2, 6).toNonIndexed()
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
    geo.translate(...end.add(start).multiplyScalar(0.5).toArray())
    positions.push(...geo.attributes.position.array)
    normals.push(...geo.attributes.normal.array)
    for (let k = 0; k < geo.attributes.position.count; k++) {
      indices.push(i, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
  }
  const floats = (a, t, k) => doc.add(new Float32Array(a), t, 5126, k)
  const pos = floats(positions, 'VEC3', 3)
  const box = new T.Box3().setFromArray(positions)
  Object.assign(out.accessors[pos], { min: box.min.toArray(), max: box.max.toArray() })
  out.nodes.push({ mesh: 0, skin: 0, name: 'Gauge' })
  out.skins = [{ skeleton: 0, joints: joints.map((_, i) => i), inverseBindMatrices: floats(ibm, 'MAT4', 16) }]
  out.meshes = [
    {
      primitives: [
        {
          attributes: {
            POSITION: pos,
            NORMAL: floats(normals, 'VEC3', 3),
            JOINTS_0: doc.add(new Uint8Array(indices), 'VEC4', 5121, 4),
            WEIGHTS_0: floats(weights, 'VEC4', 4),
          },
          material: 0,
        },
      ],
    },
  ]
  return doc.pack()
}
