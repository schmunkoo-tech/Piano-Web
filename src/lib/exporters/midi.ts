import type { Hand, Song } from '../../types/song'
import { keyFifths, parseKey, secondsPerQuarter } from '../theory'
import { fileSlug } from '../songTools'

/** @tonejs/midi names key signatures by major key, indexed by fifths + 7. */
const KEY_SIGNATURE_KEYS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']

const TRACKS: ReadonlyArray<{ hand: Hand; name: string; channel: number }> = [
  { hand: 'right', name: 'Right Hand', channel: 0 },
  { hand: 'left', name: 'Left Hand', channel: 1 },
]

/**
 * `Song` -> Standard MIDI File (type 1), so any playsheet (pasted AI JSON included)
 * can be opened in GarageBand, Logic, MuseScore or a MIDI keyboard app.
 *
 * - Tempo, time signature and key signature go in the header, and the title is
 *   the file's name, so importing the file back here gives the same song.
 * - One piano track per hand: "Right Hand" on channel 1, "Left Hand" on channel 2.
 * - Lyrics become lyric events and chord badges become markers, at their notes.
 *
 * `@tonejs/midi` is imported lazily, only when a file is exported.
 */
export async function songToMidi(song: Song): Promise<Uint8Array> {
  const { Midi } = await import('@tonejs/midi')
  const midi = new Midi()
  const { header } = midi
  header.name = midiText(song.title) || 'Untitled'
  header.setTempo(60 / secondsPerQuarter(song))
  header.timeSignatures.push({ ticks: 0, timeSignature: [...song.timeSignature] })
  const fifths = Math.max(-7, Math.min(7, keyFifths(song.key)))
  header.keySignatures.push({
    ticks: 0,
    key: KEY_SIGNATURE_KEYS[fifths + 7],
    scale: parseKey(song.key).minor ? 'minor' : 'major',
  })
  header.update()

  for (const { hand, name, channel } of TRACKS) {
    const notes = song.notes.filter((n) => n.hand === hand)
    if (notes.length === 0) continue
    const track = midi.addTrack()
    track.name = name
    track.channel = channel
    track.instrument.number = 0 // Acoustic Grand Piano
    for (const n of notes) {
      track.addNote({ midi: n.midi, time: n.startTime, duration: n.duration, velocity: 0.8 })
    }
  }

  for (const n of song.notes) {
    const ticks = header.secondsToTicks(n.startTime)
    const chord = n.chord && midiText(n.chord)
    const lyric = n.lyric && midiText(n.lyric)
    if (chord) header.meta.push({ type: 'marker', text: chord, ticks })
    if (lyric) header.meta.push({ type: 'lyrics', text: lyric, ticks })
  }
  header.meta.sort((a, b) => a.ticks - b.ticks)

  return midi.toArray()
}

/**
 * MIDI text events are single-byte (Latin-1), and the writer keeps only the low
 * byte of each character: strip accents that Latin-1 lacks, and drop anything
 * else (emoji, CJK) instead of writing garbage.
 */
function midiText(text: string): string {
  return [...text]
    .map((ch) => {
      if (ch.charCodeAt(0) <= 0xff && ch.length === 1) return ch
      const base = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      return /^[\x20-\xff]+$/.test(base) ? base : ''
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Save a song as `<title>.mid`. */
export async function downloadSongMidi(song: Song): Promise<void> {
  const bytes = await songToMidi(song)
  const blob = new Blob([bytes.slice().buffer], { type: 'audio/midi' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileSlug(song.title)}.mid`
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
