/**
 * Best-effort Fullscreen API (prefixed on older iPadOS Safari). Must be called from
 * a click / pointerup: a touch pointerdown does not count as user activation.
 */
interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}
interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

export function fullscreenElement(): Element | null {
  const doc = document as WebkitDocument
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

export function enterFullscreen(): void {
  if (fullscreenElement()) return
  const el = document.documentElement as WebkitElement
  try {
    const result = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.()
    if (result instanceof Promise) result.catch(() => {})
  } catch {
    // Not allowed here (e.g. iPhone Safari): focus mode still hides the chrome.
  }
}

export function exitFullscreen(): void {
  if (!fullscreenElement()) return
  const doc = document as WebkitDocument
  try {
    const result = doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.()
    if (result instanceof Promise) result.catch(() => {})
  } catch {
    // Ignore: already out of fullscreen.
  }
}

export function onFullscreenChange(listener: () => void): () => void {
  document.addEventListener('fullscreenchange', listener)
  document.addEventListener('webkitfullscreenchange', listener)
  return () => {
    document.removeEventListener('fullscreenchange', listener)
    document.removeEventListener('webkitfullscreenchange', listener)
  }
}
