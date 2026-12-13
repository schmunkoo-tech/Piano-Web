import type { Song } from '../types/song'
import { parseSong } from '../lib/importers/json'

/** Built-in demo: opening of "Ode to Joy" (Beethoven, public domain), C major, both hands. */
const BEAT = 60 / 96

const melody: Array<[string, number, string?, string?]> = [
  ['E4', 1, 'Joy-', 'C'], ['E4', 1, 'ful,'], ['F4', 1, 'joy-', 'F'], ['G4', 1, 'ful,'],
  ['G4', 1, 'Lord', 'C'], ['F4', 1, 'we'], ['E4', 1, 'a-', 'G'], ['D4', 1, 'dore'],
  ['C4', 1, 'Thee,', 'C'], ['C4', 1, 'God'], ['D4', 1, 'of', 'G'], ['E4', 1, 'glo-'],
  ['E4', 1.5, 'ry,', 'C'], ['D4', 0.5, 'Lord'], ['D4', 2, 'of love', 'G'],
]

const bass: Array<[string, number]> = [
  ['C3', 2], ['F3', 2], ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2], ['C3', 2], ['G2', 2],
]

function toNotes(seq: Array<[string, number, string?, string?]>, hand: 'left' | 'right') {
  let t = 0
  return seq.map(([pitch, beats, lyric, chord]) => {
    const note = { pitch, startTime: t * BEAT, duration: beats * BEAT * 0.95, hand, lyric, chord }
    t += beats
    return note
  })
}

export const demoSong: Song = parseSong({
  id: 'builtin-ode-to-joy',
  title: 'Ode to Joy',
  artist: 'Ludwig van Beethoven',
  key: 'C',
  bpm: 96,
  timeSignature: [4, 4],
  notes: [...toNotes(melody, 'right'), ...toNotes(bass, 'left')],
})
