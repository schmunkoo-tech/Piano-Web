import type { Song, SongNote } from '../../types/song'
import { midiToPitch } from '../notes'
import { detectKey, keyFromFifths } from '../theory'
import { newId } from '../id'
import { DEFAULT_SPLIT_MIDI } from '../songTools'
import { type MidiTrack, songFromTracks } from './midiTracks'

export type { MidiTrack } from './midiTracks'

/** General MIDI channel 10 (index 9) is the drum kit: its "notes" are drum sounds. */
const DRUM_CHANNEL = 9

/** A parsed MIDI file: the song built from every melodic track, plus the tracks. */
export interface MidiImport {
  song: Song
  tracks: MidiTrack[]
  /** Notes skipped because they were on the drum channel. */
  drumNotes: number
}

/**
 * Standard MIDI File (.mid) -> `Song`.
 *
 * - Channel 10 (General MIDI percussion) is always left out: drum hits would
 *   land on random piano keys. The count is reported so Add Song can say so.
 * - Every other track is kept, merged into one note list. Add Song can rebuild
 *   the song from fewer tracks with `songFromTracks()`.
 * - Hands are split by pitch at Middle C (C4) by default; the Add Song modal can
 *   move the split point or swap hands with `splitHands()`.
 * - Notes outside C2–C7 are kept as-is here so the preview can flag them; they are
 *   octave-shifted onto the keyboard when the song is saved.
 * - Tempo and meter come from the first tempo / time-signature events. Key comes
 *   from the key signature, or is estimated from the notes when the file has none.
 *
 * `@tonejs/midi` is imported lazily: it only loads when a .mid file is opened.
 */
export async function readMidiFile(data: ArrayBuffer, fileName = 'Untitled'): Promise<MidiImport> {
  const { Midi } = await import('@tonejs/midi')
  let midi: InstanceType<typeof Midi>
  try {
    midi = new Midi(data)
  } catch {
    throw new Error('This file could not be read as a MIDI file.')
  }

  const tracks: MidiTrack[] = []
  let drumNotes = 0
  midi.tracks.forEach((track, index) => {
    const played = track.notes.filter((n) => n.duration > 0)
    if (played.length === 0) return
    if (track.channel === DRUM_CHANNEL || track.instrument.percussion) {
      drumNotes += played.length
      return
    }
    const notes = played.map(
      (n): SongNote => ({
        pitch: midiToPitch(n.midi),
        midi: n.midi,
        startTime: n.time,
        duration: n.duration,
        hand: n.midi < DEFAULT_SPLIT_MIDI ? 'left' : 'right',
      }),
    )
    const instrument = titleCase(track.instrument.name)
    tracks.push({
      index,
      name: track.name.trim() || instrument || `Track ${index + 1}`,
      instrument,
      channel: track.channel + 1,
      low: Math.min(...notes.map((n) => n.midi)),
      high: Math.max(...notes.map((n) => n.midi)),
      notes,
    })
  })
  if (tracks.length === 0) {
    throw new Error(
      drumNotes > 0
        ? 'This MIDI file only has drums (channel 10), so there is nothing to play on the piano.'
        : 'This MIDI file has no notes to play.',
    )
  }

  // Drop leading silence, but only in whole measures so barlines stay put.
  const quarterBpm = midi.header.tempos[0]?.bpm ?? 120
  const ts = midi.header.timeSignatures[0]?.timeSignature
  const timeSignature: [number, number] =
    ts && ts.length >= 2 && ts[0] > 0 && ts[1] > 0 ? [ts[0], ts[1]] : [4, 4]
  const secondsPerQuarter = 60 / quarterBpm
  const measure = secondsPerQuarter * timeSignature[0] * (4 / timeSignature[1])
  const all = tracks.flatMap((t) => t.notes)
  const first = Math.min(...all.map((n) => n.startTime))
  const offset = Math.floor(first / measure + 1e-6) * measure
  for (const n of all) n.startTime = Math.max(0, n.startTime - offset)

  const ks = midi.header.keySignatures[0]
  const key =
    ks && KEY_SIGNATURE_KEYS.includes(ks.key)
      ? keyFromFifths(KEY_SIGNATURE_KEYS.indexOf(ks.key) - 7, ks.scale === 'minor')
      : detectKey(all)

  const base: Song = {
    id: newId(),
    title: midi.header.name.trim() || titleFromFileName(fileName),
    artist: 'Unknown Artist',
    key,
    // Song.bpm counts the time signature's beat unit (eighths in 6/8).
    bpm: Math.round(quarterBpm * (timeSignature[1] / 4) * 10) / 10,
    timeSignature,
    notes: [],
  }
  return { song: songFromTracks(base, tracks), tracks, drumNotes }
}

/** `readMidiFile()` for callers that only need the song. */
export async function parseMidiFile(data: ArrayBuffer, fileName = 'Untitled'): Promise<Song> {
  return (await readMidiFile(data, fileName)).song
}

function titleCase(text: string): string {
  return text.trim().replace(/\b\w/g, (c) => c.toUpperCase())
}

/** @tonejs/midi names key signatures by major key, indexed by fifths + 7. */
const KEY_SIGNATURE_KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']

export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Untitled'
}
