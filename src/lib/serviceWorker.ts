/**
 * Registers public/sw.js in production builds so the installed Home Screen app
 * (and its piano samples) keeps working offline. Skipped in dev so Vite's hot
 * reload is never served from a cache.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((err: unknown) => {
      console.warn('Service worker registration failed.', err)
    })
  })
}
