// ai_assisted: true, human_reviewed: false
// Read a self-contained GLB or assemble the technical reference kit.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
export const sha = (b) => createHash('sha256').update(b).digest('hex')
export function documentOf(b) {
  assert.equal(b.readUInt32LE(0), 0x46546c67, 'AVATAR-E001 GLB')
  assert.equal(b.readUInt32LE(4), 2)
  assert.equal(b.readUInt32LE(8), b.length)
  const end = 20 + b.readUInt32LE(12)
  const d = JSON.parse(b.subarray(20, end))
  assert(!d.buffers?.some((b) => b.uri) && !d.images?.some((i) => i.uri), 'AVATAR-E002 外部檔案')
  assert.equal(b.readUInt32LE(end + 4), 0x004e4942)
  const parts = [b.subarray(end + 8)]
  let size = parts[0].length
  function add(array, type, componentType, dimension) {
    const data = Buffer.from(array.buffer, array.byteOffset, array.byteLength)
    const bufferView = d.bufferViews.push({ buffer: 0, byteLength: data.length, byteOffset: size }) - 1
    parts.push(data, Buffer.alloc(-data.length & 3))
    size += (data.length + 3) & ~3
    return d.accessors.push({ bufferView, type, componentType, count: array.length / dimension }) - 1
  }
  function pack() {
    d.buffers[0].byteLength = size
    const json = Buffer.from(JSON.stringify(d)),
      n = (json.length + 3) & ~3
    const h = Buffer.alloc(28 + n, 32)
    h.writeUInt32LE(0x46546c67)
    h.writeUInt32LE(2, 4)
    h.writeUInt32LE(h.length + size, 8)
    h.writeUInt32LE(n, 12)
    h.write('JSON', 16)
    json.copy(h, 20)
    h.writeUInt32LE(size, 20 + n)
    h.writeUInt32LE(0x004e4942, 24 + n)
    return Buffer.concat([h, ...parts])
  }
  return { d, add, pack }
}
