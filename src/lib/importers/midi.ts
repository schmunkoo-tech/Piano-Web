import type { Song, SongNote } from '../../types/song'
import { midiToPitch } from '../notes'
import { detectKey, keyFromFifths } from '../theory'
import { newId } from '../id'
import { DEFAULT_SPLIT_MIDI, splitHands } from '../songTools'

/**
 * Standard MIDI File (.mid) -> `Song`.
 *
 * - Every non-percussion track is merged into one note list.
 * - Hands are split by pitch at Middle C (C4) by default; the Add Song modal can
 *   move the split point or swap hands with `splitHands()`.
 * - Notes outside C2–C7 are kept as-is here so the preview can flag them; they are
 *   octave-shifted onto the keyboard when the song is saved.
 * - Tempo and meter come from the first tempo / time-signature events. Key comes
 *   from the key signature, or is estimated from the notes when the file has none.
 *
 * `@tonejs/midi` is imported lazily: it only loads when a .mid file is opened.
 */
export async function parseMidiFile(data: ArrayBuffer, fileName = 'Untitled'): Promise<Song> {
  const { Midi } = await import('@tonejs/midi')
  let midi: InstanceType<typeof Midi>
  try {
    midi = new Midi(data)
  } catch {
    throw new Error('This file could not be read as a MIDI file.')
  }

  const notes: SongNote[] = []
  for (const track of midi.tracks) {
    if (track.instrument.percussion || track.channel === 9) continue
    for (const n of track.notes) {
      if (n.duration <= 0) continue
      notes.push({
        pitch: midiToPitch(n.midi),
        midi: n.midi,
        startTime: n.time,
        duration: n.duration,
        hand: n.midi < DEFAULT_SPLIT_MIDI ? 'left' : 'right',
      })
    }
  }
  if (notes.length === 0) throw new Error('This MIDI file has no playable (non-drum) notes.')

  // Drop leading silence, but only in whole measures so barlines stay put.
  const quarterBpm = midi.header.tempos[0]?.bpm ?? 120
  const ts = midi.header.timeSignatures[0]?.timeSignature
  const timeSignature: [number, number] =
    ts && ts.length >= 2 && ts[0] > 0 && ts[1] > 0 ? [ts[0], ts[1]] : [4, 4]
  const secondsPerQuarter = 60 / quarterBpm
  const measure = secondsPerQuarter * timeSignature[0] * (4 / timeSignature[1])
  const first = Math.min(...notes.map((n) => n.startTime))
  const offset = Math.floor(first / measure + 1e-6) * measure
  for (const n of notes) n.startTime = Math.max(0, n.startTime - offset)
  notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi)

  const ks = midi.header.keySignatures[0]
  const key =
    ks && KEY_SIGNATURE_KEYS.includes(ks.key)
      ? keyFromFifths(KEY_SIGNATURE_KEYS.indexOf(ks.key) - 7, ks.scale === 'minor')
      : detectKey(notes)

  const song: Song = {
    id: newId(),
    title: midi.header.name.trim() || titleFromFileName(fileName),
    artist: 'Unknown Artist',
    key,
    // Song.bpm counts the time signature's beat unit (eighths in 6/8).
    bpm: Math.round(quarterBpm * (timeSignature[1] / 4) * 10) / 10,
    timeSignature,
    notes,
  }
  return splitHands(song, DEFAULT_SPLIT_MIDI)
}

/** @tonejs/midi names key signatures by major key, indexed by fifths + 7. */
const KEY_SIGNATURE_KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']

export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Untitled'
}
