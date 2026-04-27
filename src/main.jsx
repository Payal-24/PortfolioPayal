import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const rootEl = document.getElementById('root')

const FATAL_OVERLAY_ID = '__fatal_runtime_overlay__'

const removeFatalOverlay = () => {
  try {
    document.getElementById(FATAL_OVERLAY_ID)?.remove?.()
  } catch {
    // ignore
  }
}

const showFatal = (err) => {
  removeFatalOverlay()

  const message =
    err && typeof err === 'object' && 'message' in err
      ? String(err.message)
      : String(err)
  const stack = err && typeof err === 'object' && 'stack' in err ? String(err.stack) : ''

  const overlay = document.createElement('div')
  overlay.id = FATAL_OVERLAY_ID
  overlay.setAttribute('role', 'alert')
  overlay.style.position = 'fixed'
  overlay.style.inset = '12px'
  overlay.style.zIndex = '99999'
  overlay.style.padding = '14px'
  overlay.style.borderRadius = '14px'
  overlay.style.border = '1px solid rgba(255,255,255,0.18)'
  overlay.style.background = 'rgba(10,10,14,0.92)'
  overlay.style.backdropFilter = 'blur(10px)'
  overlay.style.color = '#fff'
  overlay.style.fontFamily = 'ui-monospace, Consolas, monospace'
  overlay.style.overflow = 'auto'

  overlay.innerHTML = `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:10px;">
      <div style="font-weight:700;">Runtime error</div>
      <button type="button" data-dismiss style="cursor:pointer; background:transparent; color:#fff; border:1px solid rgba(255,255,255,0.22); border-radius:999px; padding:6px 10px;">Dismiss</button>
    </div>
    <div style="opacity:0.95; margin-bottom:10px;">${message.replaceAll('<', '&lt;')}</div>
    <pre style="white-space:pre-wrap; opacity:0.85;">${stack.replaceAll('<', '&lt;')}</pre>
  `

  overlay.querySelector('[data-dismiss]')?.addEventListener('click', () => {
    removeFatalOverlay()
  })

  document.body.appendChild(overlay)
}

if (import.meta.env.DEV) {
  window.addEventListener('error', (e) => {
    if (e?.error) showFatal(e.error)
  })
  window.addEventListener('unhandledrejection', (e) => {
    if (e?.reason) showFatal(e.reason)
  })

  // If the error was fixed during HMR, clear any previous overlay.
  if (import.meta.hot) {
    import.meta.hot.on('vite:beforeUpdate', () => removeFatalOverlay())
    import.meta.hot.on('vite:afterUpdate', () => removeFatalOverlay())
  }
}

try {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
} catch (err) {
  showFatal(err)
}
