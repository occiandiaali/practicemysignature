import './style.css'
import { initDB, saveSig, getAllSigs, clearAll, saveReference, getReference, clearReference } from './db.js'
import { initCanvas } from './canvas.js'
import { renderApp } from './ui.js'

;(async () => {
  await initDB()
  renderApp({ initCanvas, saveSig, getAllSigs, clearAll, saveReference, getReference, clearReference })
})()
