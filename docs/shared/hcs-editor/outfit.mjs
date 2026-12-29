// A local preview has its own schema. Do not accept an inventory or game save here.
export const editorKey = 'sao.hcs.preview.floor056.yunfan.v1'
export const characterId = 'floor056-yunfan-merchant-leader'
export const assetId = 'leader-1e1271543a93'
export const outfits = Object.freeze(['底裝', '長衣', '披風'])

export function sameLook(a, b) {
  return a.wear === b.wear && a.hat === b.hat
}

export function validLook(look) {
  return look !== null && typeof look === 'object' &&
    Object.keys(look).sort().join() === 'hat,wear' &&
    outfits.includes(look.wear) && typeof look.hat === 'boolean'
}

export function decode(raw) {
  if (raw === null) return { rev: 0, look: { wear: '底裝', hat: false } }
  const row = JSON.parse(raw)
  if (!row || Object.keys(row).sort().join() !== 'assetId,id,look,rev,schemaVersion' ||
      row.schemaVersion !== 1 || row.id !== characterId || row.assetId !== assetId ||
      !Number.isSafeInteger(row.rev) || row.rev < 1 || !validLook(row.look)) {
    throw Error('試用紀錄格式或角色不符')
  }
  return row
}

// Compare with the exact record read at entry, before requesting one write.
// A failed read after writing must only retry the read, never the write.
export function commitLook(storage, previous, look) {
  if (storage.getItem(editorKey) !== previous) {
    throw Error('紀錄已改變。請重新開啟，避免蓋掉另一頁的造型。')
  }
  if (!validLook(look)) throw Error('造型無法儲存')
  const rev = decode(previous).rev + 1
  const raw = JSON.stringify({ schemaVersion: 1, id: characterId, assetId, rev, look })
  decode(raw)
  storage.setItem(editorKey, raw)
  return raw
}

export function verifyLook(storage, receipt, expected) {
  if (!receipt || storage.getItem(editorKey) !== receipt) throw Error('寫入結果待查')
  const { look } = decode(receipt)
  if (!sameLook(look, expected)) throw Error('儲存結果不符')
  return look
}
