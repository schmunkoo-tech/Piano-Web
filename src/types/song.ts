/**
 * Unified Song Schema.
 *
 * Every song (built-in, uploaded .mid / .musicxml, or pasted AI JSON) is normalized
 * into `Song` before any view, Wait Mode, hand mute, tempo or transpose logic sees it.
 */

export type Hand = 'left' | 'right'

export interface SongNote {
  /** Scientific pitch notation, e.g. "C4", "F#3". Must agree with `midi`. */
  pitch: string
  /** MIDI note number. 36–96 on the target 61-key keyboard (C2–C7). */
  midi: number
  /** Seconds from the start of the song. */
  startTime: number
  /** Length in seconds. */
  duration: number
  hand: Hand
  lyric?: string
  chord?: string
}

export interface Song {
  id: string
  title: string
  artist: string
  /** Key signature, e.g. "C", "F#m", "Bb". */
  key: string
  bpm: number
  /** [beats per bar, beat unit], e.g. [4, 4] or [6, 8]. */
  timeSignature: [number, number]
  /** Sorted by startTime. */
  notes: SongNote[]
  /** Optional raw MusicXML used by the Sheet Music view when present. */
  musicXml?: string
}

export type SongSource = 'builtin' | 'midi' | 'musicxml' | 'json'
