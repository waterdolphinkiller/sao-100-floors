// AI-assisted, human_reviewed: false. Decode the same GLBs as the browser, without textures.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
const root = new URL('../../', import.meta.url),
  lab = new URL('docs/shared/avatar/library.html', root)
const imports = JSON.parse(
  readFileSync(lab, 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1],
).imports
registerHooks({
  resolve(id, ctx, next) {
    return Object.hasOwn(imports, id)
      ? { url: new URL(imports[id], lab).href, shortCircuit: true }
      : next(id, ctx)
  },
})
const { getSmartGltfLoader } = await import('../../docs/shared/models/rig-loader.js')
export const T = await import('three')
export const catalog = JSON.parse(readFileSync(new URL('catalog.json', lab)))
export function decode(file) {
  const b = Buffer.isBuffer(file) ? Buffer.from(file) : readFileSync(file)
  const n = b.readUInt32LE(12),
    g = JSON.parse(b.subarray(20, 20 + n))
  if (g.buffers?.some((x) => x.uri)) throw Error('external buffer')
  delete g.images
  delete g.textures
  delete g.materials
  for (const mesh of g.meshes ?? []) for (const p of mesh.primitives) delete p.material
  const text = JSON.stringify(g)
  if (Buffer.byteLength(text) > n) throw Error('oversize GLB header')
  b.fill(32, 20, 20 + n)
  b.write(text, 20)
  return getSmartGltfLoader().parseAsync(Uint8Array.from(b).buffer, '')
}
