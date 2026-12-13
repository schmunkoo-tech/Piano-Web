import type { Hand, Song } from '../types/song'
import { KEYBOARD_MIDI, isBlackKey, midiToPitch } from './notes'

/** A visible stretch of the 61-key keyboard, bounded by white keys (inclusive). */
export interface KeyRange {
  lo: number
  hi: number
}

export const WHITE_KEYS: readonly number[] = KEYBOARD_MIDI.filter((m) => !isBlackKey(m))
export const FULL_RANGE: KeyRange = { lo: WHITE_KEYS[0], hi: WHITE_KEYS[WHITE_KEYS.length - 1] }
/** C3–C6: the default zoomed view. */
export const DEFAULT_FOCUS: KeyRange = { lo: 48, hi: 84 }

/**
 * Zoomed windows, in white keys: two octaves (15) or three (22). Three octaves is
 * the widest zoom that keeps white keys ≥ 44 px on a 1024 px-wide tablet.
 */
const WINDOW_SIZES = [15, 22] as const
const C3_INDEX = WHITE_KEYS.indexOf(48)

export function whiteIndex(midi: number): number {
  return WHITE_KEYS.indexOf(midi)
}

export function rangeLabel(r: KeyRange): string {
  return `${midiToPitch(r.lo)}–${midiToPitch(r.hi)}`
}

/** Start position preference: C3, then any C, then any F, then nearest to centered. */
function bestStart(min: number, max: number, centered: number): number {
  const candidates: number[] = []
  for (let s = Math.max(0, min); s <= max; s++) candidates.push(s)
  const pitchClass = (s: number) => WHITE_KEYS[s] % 12
  const score = (s: number) =>
    (s === C3_INDEX ? 0 : pitchClass(s) === 0 ? 1 : pitchClass(s) === 5 ? 2 : 3) * 100 +
    Math.abs(s - centered)
  return candidates.reduce((best, s) => (score(s) < score(best) ? s : best), candidates[0])
}

/**
 * "Focus Active Range": the smallest 2- or 3-octave window that holds every note of
 * the hands being practiced, so keys get bigger without hiding the song. When the
 * song spans more than three octaves, the 3-octave window holding the most notes
 * wins and the Falling Notes view flags the rest at its edges.
 */
export function focusRange(song: Song, active: Record<Hand, boolean>): KeyRange {
  let notes = song.notes.filter((n) => active[n.hand])
  if (notes.length === 0) notes = song.notes
  if (notes.length === 0) return DEFAULT_FOCUS

  const toWhite = (midi: number, dir: -1 | 1) => {
    let m = Math.min(FULL_RANGE.hi, Math.max(FULL_RANGE.lo, midi))
    while (isBlackKey(m)) m += dir
    return whiteIndex(m)
  }
  const loW = toWhite(Math.min(...notes.map((n) => n.midi)), -1)
  const hiW = toWhite(Math.max(...notes.map((n) => n.midi)), 1)
  const span = hiW - loW + 1
  const last = WHITE_KEYS.length

  for (const size of WINDOW_SIZES) {
    if (span > size) continue
    const min = Math.max(0, hiW - size + 1)
    const max = Math.min(loW, last - size)
    const start = bestStart(min, max, Math.round((loW + hiW - size + 1) / 2))
    return { lo: WHITE_KEYS[start], hi: WHITE_KEYS[start + size - 1] }
  }

  // Wider than three octaves: keep as many notes on screen as possible.
  const size = WINDOW_SIZES[WINDOW_SIZES.length - 1]
  let bestCount = -1
  let best = C3_INDEX
  for (let s = 0; s <= last - size; s++) {
    const lo = WHITE_KEYS[s]
    const hi = WHITE_KEYS[s + size - 1]
    const count = notes.reduce((c, n) => c + (n.midi >= lo && n.midi <= hi ? 1 : 0), 0)
    const better =
      count > bestCount || (count === bestCount && Math.abs(s - C3_INDEX) < Math.abs(best - C3_INDEX))
    if (better) {
      bestCount = count
      best = s
    }
  }
  return { lo: WHITE_KEYS[best], hi: WHITE_KEYS[best + size - 1] }
}
