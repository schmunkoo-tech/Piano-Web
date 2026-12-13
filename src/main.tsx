import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { preloadPiano, unlockAudioOnFirstGesture } from './audio/engine'
import { lockViewport } from './lib/viewportLock'
import { registerServiceWorker } from './lib/serviceWorker'

unlockAudioOnFirstGesture()
preloadPiano()
registerServiceWorker()
lockViewport()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
