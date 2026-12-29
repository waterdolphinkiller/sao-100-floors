// Keep a usable error panel even if a module fails to load.
try {
  const { start } = await import('./editor.js')
  await start()
} catch (error) {
  console.error('HCS', error)
  const message = document.querySelector('#loading')
  if (message) message.textContent = '載入失敗。請檢查 WebGL 2、模型檔和本機伺服器後重試。'
}
