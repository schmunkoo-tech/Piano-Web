import type { Song } from '../types/song'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIN_MIDI, foldIntoKeyboardRange, midiToPitch } from './notes'

/**
 * Music theory helpers shared by the player and every view: key parsing, chord
 * symbols, Transpose to C major / A minor, and beat/measure timing.
 */

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Spelling used once a song is in C major / A minor: the common lead-sheet choice. */
const C_MAJOR_SPELLING = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const

export interface ParsedKey {
  /** Pitch class of the tonic, 0 = C. */
  tonic: number
  minor: boolean
  /** Tonic as written, e.g. "F#", "Bb". */
  name: string
}

/** "C" | "F#m" | "Bb" | "Ebmin" | "A minor" -> parsed key. Falls back to C major. */
export function parseKey(key: string): ParsedKey {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)\s*(m(?:in(?:or)?)?|maj(?:or)?)?\s*$/.exec(key)
  if (!m) return { tonic: 0, minor: false, name: 'C' }
  const letter = m[1].toUpperCase()
  const acc = m[2] === '♯' ? '#' : m[2] === '♭' ? 'b' : m[2]
  const tonic = (LETTER_PC[letter] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12
  const minor = !!m[3] && m[3].startsWith('m') && !m[3].startsWith('maj')
  return { tonic, minor, name: letter + acc }
}

const MAJOR_FIFTHS: Record<string, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7,
  F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7,
}
const MINOR_FIFTHS: Record<string, number> = {
  A: 0, E: 1, B: 2, 'F#': 3, 'C#': 4, 'G#': 5, 'D#': 6, 'A#': 7,
  D: -1, G: -2, C: -3, F: -4, Bb: -5, Eb: -6, Ab: -7,
}

/** Circle-of-fifths position for a MusicXML <key>: sharps > 0, flats < 0. */
export function keyFifths(key: string): number {
  const k = parseKey(key)
  return (k.minor ? MINOR_FIFTHS : MAJOR_FIFTHS)[k.name] ?? 0
}

/** Key name for a circle-of-fifths position, e.g. (1, false) -> "G", (-3, true) -> "Cm". */
export function keyFromFifths(fifths: number, minor: boolean): string {
  const table = minor ? MINOR_FIFTHS : MAJOR_FIFTHS
  const f = Math.max(-7, Math.min(7, Math.round(fifths)))
  const name = Object.keys(table).find((k) => table[k] === f) ?? (minor ? 'A' : 'C')
  return name + (minor ? 'm' : '')
}

// Krumhansl–Kessler key profiles (major / minor), indexed from the tonic.
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
const MAJOR_TONIC_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const MINOR_TONIC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']

/**
 * Best-guess key for files that carry no key signature (common in MIDI), from a
 * duration-weighted pitch-class histogram correlated with the Krumhansl profiles.
 */
export function detectKey(notes: ReadonlyArray<{ midi: number; duration: number }>): string {
  const hist = new Array<number>(12).fill(0)
  for (const n of notes) hist[((n.midi % 12) + 12) % 12] += Math.max(0.05, n.duration)
  if (hist.every((v) => v === 0)) return 'C'
  const corr = (profile: number[], tonic: number) => {
    const xs = hist
    const ys = xs.map((_, i) => profile[(i - tonic + 12) % 12])
    const mx = xs.reduce((a, b) => a + b, 0) / 12
    const my = ys.reduce((a, b) => a + b, 0) / 12
    let num = 0
    let dx = 0
    let dy = 0
    for (let i = 0; i < 12; i++) {
      num += (xs[i] - mx) * (ys[i] - my)
      dx += (xs[i] - mx) ** 2
      dy += (ys[i] - my) ** 2
    }
    return dx && dy ? num / Math.sqrt(dx * dy) : 0
  }
  let best = { score: -Infinity, key: 'C' }
  for (let t = 0; t < 12; t++) {
    const major = corr(MAJOR_PROFILE, t)
    if (major > best.score) best = { score: major, key: MAJOR_TONIC_NAMES[t] }
    const minor = corr(MINOR_PROFILE, t)
    if (minor > best.score) best = { score: minor, key: `${MINOR_TONIC_NAMES[t]}m` }
  }
  return best.key
}

export function isInC(key: string): boolean {
  const k = parseKey(key)
  return k.minor ? k.tonic === 9 : k.tonic === 0
}

// ---------------------------------------------------------------------------
// Chord symbols

export interface ParsedChord {
  root: number
  rootName: string
  /** Everything after the root, e.g. "m7", "sus4", "". */
  quality: string
  bass?: number
  bassName?: string
}

export function parseChord(symbol: string): ParsedChord | null {
  const m = /^\s*([A-G])([#b♯♭]?)([^/\s]*)(?:\/([A-G])([#b♯♭]?))?\s*$/.exec(symbol)
  if (!m) return null
  const pc = (letter: string, acc: string) =>
    (LETTER_PC[letter] + (acc === '#' || acc === '♯' ? 1 : acc === 'b' || acc === '♭' ? -1 : 0) + 12) % 12
  const norm = (acc: string) => (acc === '♯' ? '#' : acc === '♭' ? 'b' : acc)
  return {
    root: pc(m[1], m[2]),
    rootName: m[1] + norm(m[2]),
    quality: m[3],
    bass: m[4] ? pc(m[4], m[5]) : undefined,
    bassName: m[4] ? m[4] + norm(m[5]) : undefined,
  }
}

/** Transpose a chord symbol by semitones, spelled for C major ("D7" +10 -> "C7"). */
export function transposeChord(symbol: string, semitones: number): string {
  const c = parseChord(symbol)
  if (!c) return symbol
  const name = (pc: number) => C_MAJOR_SPELLING[(((pc + semitones) % 12) + 12) % 12]
  return name(c.root) + c.quality + (c.bass !== undefined ? `/${name(c.bass)}` : '')
}

// ---------------------------------------------------------------------------
// Transpose to C major / A minor

/** Middle C. Transpose keeps the melody centered around it. */
const MIDDLE_C = 60

/**
 * Semitone shift that moves `song` into C major (or A minor for minor keys).
 *
 * The pitch-class move is fixed by the key; the octave is chosen so the melody's
 * center (the median right-hand pitch, or of all notes when there is no right
 * hand) lands as close to Middle C as possible. Candidates that would push more
 * notes off the 61-key keyboard lose first; ties go to the smaller move. The whole
 * song moves together, so the gap between the hands never changes.
 */
export function shiftToC(song: Song): number {
  const k = parseKey(song.key)
  const target = k.minor ? 9 : 0
  let base = (((target - k.tonic) % 12) + 12) % 12
  if (base > 5) base -= 12
  if (song.notes.length === 0) return base

  const outOfRange = (shift: number) =>
    song.notes.reduce(
      (n, note) =>
        n + (note.midi + shift < KEYBOARD_MIN_MIDI || note.midi + shift > KEYBOARD_MAX_MIDI ? 1 : 0),
      0,
    )
  const melody = song.notes.filter((n) => n.hand === 'right')
  const center = median((melody.length ? melody : song.notes).map((n) => n.midi))
  const distance = (shift: number) => Math.abs(center + shift - MIDDLE_C)

  const options = [base - 24, base - 12, base, base + 12, base + 24]
  return options.reduce((best, s) => {
    const range = outOfRange(s) - outOfRange(best)
    if (range !== 0) return range < 0 ? s : best
    const dist = distance(s) - distance(best)
    if (dist !== 0) return dist < 0 ? s : best
    return Math.abs(s) < Math.abs(best) ? s : best
  })
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * Returns a new Song shifted by `semitones`: pitches, MIDI numbers, chord badges and
 * key. Notes that would leave C2–C7 are octave-folded back in, never dropped. Raw
 * MusicXML no longer matches, so it is removed and the Sheet Music view generates
 * notation from the shifted notes.
 */
export function transposeSong(song: Song, semitones: number, newKey?: string): Song {
  if (semitones === 0) return song
  const k = parseKey(song.key)
  return {
    ...song,
    key: newKey ?? transposeChord(k.name, semitones) + (k.minor ? 'm' : ''),
    musicXml: undefined,
    notes: song.notes.map((n) => {
      const midi = foldIntoKeyboardRange(n.midi + semitones)
      return {
        ...n,
        midi,
        pitch: midiToPitch(midi),
        chord: n.chord ? transposeChord(n.chord, semitones) : undefined,
      }
    }),
  }
}

export function transposeToC(song: Song): Song {
  if (isInC(song.key)) return song
  const minor = parseKey(song.key).minor
  return transposeSong(song, shiftToC(song), minor ? 'Am' : 'C')
}

// ---------------------------------------------------------------------------
// Timing

/**
 * `bpm` counts the time signature's beat unit (quarter in 4/4 and 3/4, eighth in 6/8).
 */
export function secondsPerBeat(song: Song): number {
  return 60 / song.bpm
}

export function secondsPerMeasure(song: Song): number {
  return secondsPerBeat(song) * song.timeSignature[0]
}

/** Length of a quarter note in seconds. */
export function secondsPerQuarter(song: Song): number {
  return secondsPerBeat(song) * (song.timeSignature[1] / 4)
}

export function songDuration(song: Song): number {
  let end = 0
  for (const n of song.notes) end = Math.max(end, n.startTime + n.duration)
  return end
}
