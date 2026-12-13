/** Target hardware: 61-key keyboard, C2 (36) to C7 (96). */
export const KEYBOARD_MIN_MIDI = 36
export const KEYBOARD_MAX_MIDI = 96

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
const LETTER_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10])

export function isBlackKey(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12)
}

/** 60 -> "C4" (sharps). */
export function midiToPitch(midi: number): string {
  const pc = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return `${SHARP_NAMES[pc]}${octave}`
}

/** "C4" -> 60, "Bb3" -> 58, "F#2" -> 42. Returns null when unparseable. */
export function pitchToMidi(pitch: string): number | null {
  const match = /^([A-Ga-g])([#b♯♭]{0,2})(-?\d+)$/.exec(pitch.trim())
  if (!match) return null
  const [, letter, accidentals, octaveStr] = match
  let semis = LETTER_SEMITONES[letter.toUpperCase()]
  for (const acc of accidentals) semis += acc === '#' || acc === '♯' ? 1 : -1
  return (Number(octaveStr) + 1) * 12 + semis
}

/** Pitch class name without octave, e.g. 61 -> "C#". */
export function noteName(midi: number): string {
  return SHARP_NAMES[((midi % 12) + 12) % 12]
}

export function inKeyboardRange(midi: number): boolean {
  return midi >= KEYBOARD_MIN_MIDI && midi <= KEYBOARD_MAX_MIDI
}

/** Octave-shift a note into the 61-key range instead of dropping it. */
export function foldIntoKeyboardRange(midi: number): number {
  let m = midi
  while (m < KEYBOARD_MIN_MIDI) m += 12
  while (m > KEYBOARD_MAX_MIDI) m -= 12
  return m
}

export const KEYBOARD_MIDI: readonly number[] = Array.from(
  { length: KEYBOARD_MAX_MIDI - KEYBOARD_MIN_MIDI + 1 },
  (_, i) => KEYBOARD_MIN_MIDI + i,
)
