import type { Song, SongNote } from '../../types/song'
import { DEFAULT_SPLIT_MIDI, splitHands } from '../songTools'

// Kept apart from midi.ts so Add Song can rebuild a song from chosen tracks
// without loading the MIDI parser up front.

/** One melodic track of a MIDI file, offered in Add Song so a part can be left out. */
export interface MidiTrack {
  /** Position in the file, after `@tonejs/midi` splits tracks by channel and program. */
  index: number
  /** The track's name, or its instrument's when it has none. */
  name: string
  /** General MIDI instrument, e.g. "Acoustic Grand Piano". */
  instrument: string
  /** 1–16, as MIDI software numbers channels. */
  channel: number
  /** Lowest and highest MIDI note. */
  low: number
  high: number
  notes: SongNote[]
}

/**
 * `song` with its notes replaced by those of the chosen tracks (all of them when
 * `only` is omitted), sorted and split into hands at Middle C.
 */
export function songFromTracks(
  song: Song,
  tracks: readonly MidiTrack[],
  only?: ReadonlySet<number>,
): Song {
  const notes = tracks
    .filter((t) => !only || only.has(t.index))
    .flatMap((t) => t.notes.map((n) => ({ ...n })))
    .sort((a, b) => a.startTime - b.startTime || a.midi - b.midi)
  return splitHands({ ...song, notes }, DEFAULT_SPLIT_MIDI)
}
