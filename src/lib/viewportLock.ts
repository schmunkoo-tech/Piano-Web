/**
 * Viewport lock for the Home Screen web app. Safari on iPadOS ignores
 * `user-scalable=no`, so pinch gestures are cancelled here as well (Safari's
 * non-standard `gesture*` events). Together with `touch-action: pan-x pan-y` and
 * `overscroll-behavior: none` in index.css, fast multi-finger playing on the
 * on-screen keys never zooms or bounces the page.
 */
export function lockViewport(): void {
  if (typeof window === 'undefined') return
  const block = (e: Event) => e.preventDefault()
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, block, { passive: false })
  }
}
