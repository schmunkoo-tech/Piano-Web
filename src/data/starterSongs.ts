import type { Hand, Song } from '../types/song'
import { parseSong } from '../lib/importers/json'

/**
 * Built-in starter songs. Both are public domain and go through `parseSong()` like
 * any pasted playsheet, so they exercise the same unified `Song` path.
 *
 * Authoring format: [pitch | 'r' for rest, beats, lyric?, chord?]. A lyric ending in
 * "-" continues into the next syllable. Chord badges sit on the left-hand note where
 * the harmony changes.
 */
type Step = [pitch: string, beats: number, lyric?: string, chord?: string]

function voice(steps: Step[], hand: Hand, bpm: number) {
  const beat = 60 / bpm
  let t = 0
  const notes = []
  for (const [pitch, beats, lyric, chord] of steps) {
    if (pitch !== 'r') {
      notes.push({
        pitch,
        hand,
        startTime: t * beat,
        // Slightly detached so repeated notes re-strike clearly.
        duration: beats * beat * 0.95,
        lyric,
        chord,
      })
    }
    t += beats
  }
  return notes
}

// ---------------------------------------------------------------------------
// 1. Ode to Joy: beginner, C major. Right hand stays in a five-finger position
//    (C4–G4) apart from one low G; left hand plays one held root per chord.
//    Words: "Hymn of Joy", Henry van Dyke (1907).

const ODE_BPM = 92

const odeRight: Step[] = [
  // Joyful, joyful, we adore Thee, God of glory, Lord of love;
  ['E4', 1, 'Joy-'], ['E4', 1, 'ful,'], ['F4', 1, 'joy-'], ['G4', 1, 'ful,'],
  ['G4', 1, 'we'], ['F4', 1, 'a-'], ['E4', 1, 'dore'], ['D4', 1, 'Thee,'],
  ['C4', 1, 'God'], ['C4', 1, 'of'], ['D4', 1, 'glo-'], ['E4', 1, 'ry,'],
  ['E4', 1.5, 'Lord'], ['D4', 0.5, 'of'], ['D4', 2, 'love;'],
  // Hearts unfold like flow'rs before Thee, Op'ning to the sun above.
  ['E4', 1, 'Hearts'], ['E4', 1, 'un-'], ['F4', 1, 'fold'], ['G4', 1, 'like'],
  ['G4', 1, "flow'rs"], ['F4', 1, 'be-'], ['E4', 1, 'fore'], ['D4', 1, 'Thee,'],
  ['C4', 1, 'O-'], ['C4', 1, "p'ning"], ['D4', 1, 'to'], ['E4', 1, 'the'],
  ['D4', 1.5, 'sun'], ['C4', 0.5, 'a-'], ['C4', 2, 'bove.'],
  // Melt the clouds of sin and sadness; Drive the dark of doubt away;
  ['D4', 1, 'Melt'], ['D4', 1, 'the'], ['E4', 1, 'clouds'], ['C4', 1, 'of'],
  ['D4', 1, 'sin'], ['E4', 0.5, 'and'], ['F4', 0.5], ['E4', 1, 'sad-'], ['C4', 1, 'ness;'],
  ['D4', 1, 'drive'], ['E4', 0.5, 'the'], ['F4', 0.5], ['E4', 1, 'dark'], ['D4', 1, 'of'],
  ['C4', 1, 'doubt'], ['D4', 1, 'a-'], ['G3', 2, 'way;'],
  // Giver of immortal gladness, Fill us with the light of day!
  ['E4', 1, 'Giv-'], ['E4', 1, 'er'], ['F4', 1, 'of'], ['G4', 1, 'im-'],
  ['G4', 1, 'mor-'], ['F4', 1, 'tal'], ['E4', 1, 'glad-'], ['D4', 1, 'ness,'],
  ['C4', 1, 'fill'], ['C4', 1, 'us'], ['D4', 1, 'with'], ['E4', 1, 'the'],
  ['D4', 1.5, 'light'], ['C4', 0.5, 'of'], ['C4', 2, 'day!'],
]

const odeLeft: Step[] = [
  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G'], ['C3', 4, undefined, 'C'],
  ['C3', 2, undefined, 'C'], ['G2', 2, undefined, 'G'],

  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G'], ['A2', 4, undefined, 'Am'],
  ['G2', 2, undefined, 'G'], ['C3', 2, undefined, 'C'],

  ['G2', 2, undefined, 'G'], ['C3', 2, undefined, 'C'],
  ['G2', 2, undefined, 'G'], ['C3', 2, undefined, 'C'],
  ['G2', 4, undefined, 'G'],
  ['A2', 2, undefined, 'Am'], ['G2', 2, undefined, 'G'],

  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G'],
  ['F2', 2, undefined, 'F'], ['C3', 2, undefined, 'C'],
  ['G2', 2, undefined, 'G'], ['C3', 2, undefined, 'C'],
]

export const odeToJoy: Song = parseSong({
  id: 'starter-ode-to-joy',
  title: 'Ode to Joy (Beginner)',
  artist: 'Ludwig van Beethoven',
  key: 'C',
  bpm: ODE_BPM,
  timeSignature: [4, 4],
  notes: [...voice(odeRight, 'right', ODE_BPM), ...voice(odeLeft, 'left', ODE_BPM)],
})

// ---------------------------------------------------------------------------
// 2. Twinkle, Twinkle, Little Star: G major, with a broken-chord left hand.
//    A good first try of "Transpose to C Major" (G, C, D become C, F, G).
//    Words: Jane Taylor (1806).

const TWINKLE_BPM = 100

const twinkleRight: Step[] = [
  ['G4', 1, 'Twin-'], ['G4', 1, 'kle,'], ['D5', 1, 'twin-'], ['D5', 1, 'kle,'],
  ['E5', 1, 'lit-'], ['E5', 1, 'tle'], ['D5', 2, 'star,'],
  ['C5', 1, 'how'], ['C5', 1, 'I'], ['B4', 1, 'won-'], ['B4', 1, 'der'],
  ['A4', 1, 'what'], ['A4', 1, 'you'], ['G4', 2, 'are!'],
  ['D5', 1, 'Up'], ['D5', 1, 'a-'], ['C5', 1, 'bove'], ['C5', 1, 'the'],
  ['B4', 1, 'world'], ['B4', 1, 'so'], ['A4', 2, 'high,'],
  ['D5', 1, 'Like'], ['D5', 1, 'a'], ['C5', 1, 'dia-'], ['C5', 1, 'mond'],
  ['B4', 1, 'in'], ['B4', 1, 'the'], ['A4', 2, 'sky.'],
  ['G4', 1, 'Twin-'], ['G4', 1, 'kle,'], ['D5', 1, 'twin-'], ['D5', 1, 'kle,'],
  ['E5', 1, 'lit-'], ['E5', 1, 'tle'], ['D5', 2, 'star,'],
  ['C5', 1, 'how'], ['C5', 1, 'I'], ['B4', 1, 'won-'], ['B4', 1, 'der'],
  ['A4', 1, 'what'], ['A4', 1, 'you'], ['G4', 2, 'are!'],
]

/** Broken chord helpers: root then fifth (half bar), or root-fifth-third-fifth (bar). */
const half = (root: string, fifth: string, chord: string): Step[] => [
  [root, 1, undefined, chord],
  [fifth, 1],
]
const full = (root: string, fifth: string, third: string, chord: string): Step[] => [
  [root, 1, undefined, chord],
  [fifth, 1],
  [third, 1],
  [fifth, 1],
]
const G = (): Step[] => half('G2', 'D3', 'G')
const C = (): Step[] => half('C3', 'G3', 'C')
const D = (): Step[] => half('D3', 'A3', 'D')

const twinkleVerse: Step[] = [
  ...full('G2', 'D3', 'B3', 'G'),
  ...C(), ...G(),
  ...C(), ...G(),
  ...D(), ['G2', 2, undefined, 'G'],
]

const twinkleLeft: Step[] = [
  ...twinkleVerse,
  ...G(), ...C(), ...G(), ...D(),
  ...G(), ...C(), ...G(), ...D(),
  ...twinkleVerse,
]

export const twinkleTwinkle: Song = parseSong({
  id: 'starter-twinkle',
  title: 'Twinkle, Twinkle, Little Star',
  artist: 'Traditional',
  key: 'G',
  bpm: TWINKLE_BPM,
  timeSignature: [4, 4],
  notes: [
    ...voice(twinkleRight, 'right', TWINKLE_BPM),
    ...voice(twinkleLeft, 'left', TWINKLE_BPM),
  ],
})

export const starterSongs: readonly Song[] = [odeToJoy, twinkleTwinkle]
