/**
 * Unique id for songs. `crypto.randomUUID` only exists in secure contexts, and the
 * dev server is often opened on an iPad over plain http on the LAN.
 */
export function newId(prefix = 'song'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
