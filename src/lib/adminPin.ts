/**
 * Admin PIN: a light guard so a young player can browse and play every song without
 * accidentally adding or deleting any. It is not security: a `VITE_ADMIN_PIN` is
 * compiled into the public JavaScript, and a device PIN lives in this browser.
 *
 * - `VITE_ADMIN_PIN` set: that PIN works on every device.
 * - Not set: the first person to add or delete a song on a device picks a PIN for
 *   that device (stored as a hash in localStorage).
 *
 * Unlocking lasts until the tab or Home Screen app is closed, or Lock is pressed.
 */

const ENV_PIN = import.meta.env.VITE_ADMIN_PIN?.trim() ?? ''
const DEVICE_PIN_KEY = 'piano-web.admin-pin.v1'
const UNLOCKED_KEY = 'piano-web.admin-unlocked'

export const MIN_PIN_LENGTH = 4

/** Where the PIN comes from: the build's env var, or one picked on this device. */
export const pinSource: 'env' | 'device' = ENV_PIN ? 'env' : 'device'

/** True when this device has no PIN yet and the next unlock must create one. */
export function needsPinSetup(): boolean {
  return pinSource === 'device' && readLocal(DEVICE_PIN_KEY) === null
}

export function checkPin(pin: string): boolean {
  const entered = pin.trim()
  if (!entered) return false
  if (pinSource === 'env') return entered === ENV_PIN
  const stored = readLocal(DEVICE_PIN_KEY)
  return stored !== null && stored === hashPin(entered)
}

/** Sets this device's PIN (only used when there is no `VITE_ADMIN_PIN`). */
export function setDevicePin(pin: string): void {
  try {
    localStorage.setItem(DEVICE_PIN_KEY, hashPin(pin.trim()))
  } catch {
    throw new Error('This browser is not letting the app save a PIN (private browsing?).')
  }
}

export function loadUnlocked(): boolean {
  try {
    return sessionStorage.getItem(UNLOCKED_KEY) === '1'
  } catch {
    return false
  }
}

export function saveUnlocked(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(UNLOCKED_KEY, '1')
    else sessionStorage.removeItem(UNLOCKED_KEY)
  } catch {
    // Unlock just won't survive a reload.
  }
}

function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * FNV-1a, so the PIN isn't stored as plain text. Not a password hash, on purpose:
 * `crypto.subtle` is missing over LAN http, and this guards against taps, not attackers.
 */
function hashPin(pin: string): string {
  let h = 0x811c9dc5
  for (const ch of `piano-web:${pin}`) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
