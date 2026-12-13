import type { Hand, Song } from '../types/song'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIN_MIDI, foldIntoKeyboardRange, midiToPitch } from './notes'
import { songDuration } from './theory'

/** Default left/right split: Middle C and above go to the right hand. */
export const DEFAULT_SPLIT_MIDI = 60

/**
 * Reassign hands by pitch: notes below `splitMidi` go to the left hand, the rest to
 * the right. `swap` flips the result (for files where the parts cross).
 */
export function splitHands(song: Song, splitMidi: number, swap = false): Song {
  const flip = (h: Hand): Hand => (swap ? (h === 'left' ? 'right' : 'left') : h)
  return {
    ...song,
    notes: song.notes.map((n) => ({ ...n, hand: flip(n.midi < splitMidi ? 'left' : 'right') })),
  }
}

/** Flip every note's hand (for scores whose staves are the other way round). */
export function swapHands(song: Song): Song {
  return {
    ...song,
    notes: song.notes.map((n) => ({ ...n, hand: n.hand === 'left' ? 'right' : 'left' })),
  }
}

export interface SongReport {
  noteCount: number
  hands: Record<Hand, number>
  duration: number
  lowest: number | null
  highest: number | null
  /** Notes below C2 or above C7, in song order. */
  outside: Array<{ midi: number; pitch: string; startTime: number }>
  /** Note count per MIDI number, per hand (for the range preview). */
  histogram: Map<number, Record<Hand, number>>
}

export function reportSong(song: Song): SongReport {
  const hands: Record<Hand, number> = { left: 0, right: 0 }
  const histogram = new Map<number, Record<Hand, number>>()
  const outside: SongReport['outside'] = []
  let lowest: number | null = null
  let highest: number | null = null
  for (const n of song.notes) {
    hands[n.hand]++
    lowest = lowest === null ? n.midi : Math.min(lowest, n.midi)
    highest = highest === null ? n.midi : Math.max(highest, n.midi)
    if (n.midi < KEYBOARD_MIN_MIDI || n.midi > KEYBOARD_MAX_MIDI) {
      outside.push({ midi: n.midi, pitch: n.pitch, startTime: n.startTime })
    }
    const bin = histogram.get(n.midi) ?? { left: 0, right: 0 }
    bin[n.hand]++
    histogram.set(n.midi, bin)
  }
  return {
    noteCount: song.notes.length,
    hands,
    duration: songDuration(song),
    lowest,
    highest,
    outside,
    histogram,
  }
}

/**
 * Octave-shift every note outside C2–C7 back onto the keyboard (never drop it).
 * Returns the song unchanged when everything already fits.
 */
export function fitToKeyboard(song: Song): { song: Song; shifted: number } {
  let shifted = 0
  const notes = song.notes.map((n) => {
    const midi = foldIntoKeyboardRange(n.midi)
    if (midi === n.midi) return n
    shifted++
    return { ...n, midi, pitch: midiToPitch(midi) }
  })
  if (!shifted) return { song, shifted }
  notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi)
  return { song: { ...song, notes }, shifted }
}

/** Portable JSON playsheet, re-importable through Paste AI JSON. */
export function songToJson(song: Song): string {
  const round = (s: number) => Math.round(s * 1000) / 1000
  return JSON.stringify(
    {
      title: song.title,
      artist: song.artist,
      key: song.key,
      bpm: song.bpm,
      timeSignature: song.timeSignature,
      notes: song.notes.map((n) => ({
        pitch: n.pitch,
        midi: n.midi,
        startTime: round(n.startTime),
        duration: round(n.duration),
        hand: n.hand,
        ...(n.lyric ? { lyric: n.lyric } : {}),
        ...(n.chord ? { chord: n.chord } : {}),
      })),
      ...(song.musicXml ? { musicXml: song.musicXml } : {}),
    },
    null,
    2,
  )
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Title -> safe file name, e.g. "Twinkle, Twinkle" -> "twinkle-twinkle". */
export function fileSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .slice(0, 60) || 'song'
  )
}
