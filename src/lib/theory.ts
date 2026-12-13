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

/**
 * Semitone shift that moves `song` into C major (or A minor for minor keys).
 * Picks the smallest move (−6…+5) unless the other direction keeps more notes on
 * the 61-key keyboard.
 */
export function shiftToC(song: Song): number {
  const k = parseKey(song.key)
  const target = k.minor ? 9 : 0
  let base = (((target - k.tonic) % 12) + 12) % 12
  if (base > 5) base -= 12
  const outOfRange = (shift: number) =>
    song.notes.reduce(
      (n, note) =>
        n + (note.midi + shift < KEYBOARD_MIN_MIDI || note.midi + shift > KEYBOARD_MAX_MIDI ? 1 : 0),
      0,
    )
  const options = [base, base > 0 ? base - 12 : base + 12]
  return options.reduce((best, s) => {
    const diff = outOfRange(s) - outOfRange(best)
    return diff < 0 || (diff === 0 && Math.abs(s) < Math.abs(best)) ? s : best
  })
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
