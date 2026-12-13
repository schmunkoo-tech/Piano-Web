import type { Hand, Song } from '../types/song'
import { parseSong } from '../lib/importers/json'

/**
 * Built-in starter songs. Every one is public domain or written for this app, and
 * each goes through `parseSong()` like any pasted playsheet, so they exercise the
 * same unified `Song` path.
 *
 * Authoring format: [pitch | 'r' for rest, beats, lyric?, chord?]. Several pitches
 * separated by spaces ("C3 E3 G3") sound together as a chord. A lyric ending in "-"
 * continues into the next syllable. Chord badges sit on the left-hand note where
 * the harmony changes.
 */
type Step = [pitch: string, beats: number, lyric?: string, chord?: string]

function voice(steps: Step[], hand: Hand, bpm: number) {
  const beat = 60 / bpm
  let t = 0
  const notes: Array<{
    pitch: string
    hand: Hand
    startTime: number
    duration: number
    lyric?: string
    chord?: string
  }> = []
  for (const [pitches, beats, lyric, chord] of steps) {
    if (pitches !== 'r') {
      pitches.split(/\s+/).forEach((pitch, i) => {
        notes.push({
          pitch,
          hand,
          startTime: t * beat,
          // Slightly detached so repeated notes re-strike clearly.
          duration: beats * beat * 0.95,
          // Lyric and chord badge once per chord, on its lowest note.
          lyric: i === 0 ? lyric : undefined,
          chord: i === 0 ? chord : undefined,
        })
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

// ---------------------------------------------------------------------------
// 3. Five-Finger Warm-Up: an original exercise in C. The "lyrics" are finger numbers
//    (1 = thumb), so the Chords & Lyrics and Sheet Music views show the fingering.
//    Right hand alone, left hand alone, hands together, broken chords, then the
//    C major scale with the thumb tucked under.

const WARM_BPM = 80

const fiveUpDown = (lyrics: boolean): Step[] => [
  ['C4', 1, lyrics ? '1' : undefined, 'C'], ['D4', 1, lyrics ? '2' : undefined],
  ['E4', 1, lyrics ? '3' : undefined], ['F4', 1, lyrics ? '4' : undefined],
  ['G4', 1, lyrics ? '5' : undefined, 'G7'], ['F4', 1, lyrics ? '4' : undefined],
  ['E4', 1, lyrics ? '3' : undefined], ['D4', 1, lyrics ? '2' : undefined],
  ['C4', 2, lyrics ? '1' : undefined, 'C'], ['r', 2],
]

const warmRight: Step[] = [
  // Bars 1–3: right hand alone (chord badges ride on the melody here).
  ...fiveUpDown(true),
  // Bars 4–6: left hand's turn.
  ['r', 12],
  // Bars 7–9: hands together.
  ...fiveUpDown(true).map(([p, b, l]): Step => [p, b, l]),
  // Bars 10–13: broken chords C – G7 – C.
  ['C4', 1, '1'], ['E4', 1, '3'], ['G4', 1, '5'], ['E4', 1, '3'],
  ['D4', 1, '2'], ['F4', 1, '4'], ['G4', 1, '5'], ['F4', 1, '4'],
  ['C4', 1, '1'], ['E4', 1, '3'], ['G4', 1, '5'], ['E4', 1, '3'],
  ['C4', 2, '1'], ['r', 2],
  // Bars 14–18: C major scale, thumb under on F going up, 3 over on E coming down.
  ['C4', 1, '1'], ['D4', 1, '2'], ['E4', 1, '3'], ['F4', 1, '1'],
  ['G4', 1, '2'], ['A4', 1, '3'], ['B4', 1, '4'], ['C5', 1, '5'],
  ['C5', 1, '5'], ['B4', 1, '4'], ['A4', 1, '3'], ['G4', 1, '2'],
  ['F4', 1, '1'], ['E4', 1, '3'], ['D4', 1, '2'], ['C4', 1, '1'],
  ['C4 E4 G4', 4, '1 3 5'],
]

const warmLeft: Step[] = [
  ['r', 12],
  // Left hand alone, little finger (5) on C3.
  ['C3', 1, '5', 'C'], ['D3', 1, '4'], ['E3', 1, '3'], ['F3', 1, '2'],
  ['G3', 1, '1', 'G7'], ['F3', 1, '2'], ['E3', 1, '3'], ['D3', 1, '4'],
  ['C3', 2, '5', 'C'], ['r', 2],
  // Together, in parallel octaves.
  ['C3', 1, undefined, 'C'], ['D3', 1], ['E3', 1], ['F3', 1],
  ['G3', 1, undefined, 'G7'], ['F3', 1], ['E3', 1], ['D3', 1],
  ['C3', 2, undefined, 'C'], ['r', 2],
  // Block chords under the broken chords.
  ['C3 E3 G3', 4, undefined, 'C'],
  ['B2 F3 G3', 4, undefined, 'G7'],
  ['C3 E3 G3', 4, undefined, 'C'],
  ['C3 E3 G3', 2, undefined, 'C'], ['r', 2],
  // Held roots under the scale.
  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G'],
  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G7'],
  ['C3', 4, undefined, 'C'],
]

export const warmUp: Song = parseSong({
  id: 'starter-warm-up',
  title: 'Five-Finger Warm-Up',
  artist: 'Exercise',
  key: 'C',
  bpm: WARM_BPM,
  timeSignature: [4, 4],
  notes: [...voice(warmRight, 'right', WARM_BPM), ...voice(warmLeft, 'left', WARM_BPM)],
})

// ---------------------------------------------------------------------------
// 4. When the Saints Go Marching In: traditional spiritual, C major. The right hand
//    never leaves the five-finger position C4–G4; the left hand plays a root–fifth
//    bass in half notes, walking down C–Bb into F.

const SAINTS_BPM = 108

const saintsRight: Step[] = [
  ['r', 1], ['C4', 1, 'Oh'], ['E4', 1, 'when'], ['F4', 1, 'the'],
  ['G4', 4, 'saints'],
  ['r', 1], ['C4', 1, 'go'], ['E4', 1, 'march-'], ['F4', 1, 'ing'],
  ['G4', 4, 'in,'],
  ['r', 1], ['C4', 1, 'Oh'], ['E4', 1, 'when'], ['F4', 1, 'the'],
  ['G4', 2, 'saints'], ['E4', 2, 'go'],
  ['C4', 2, 'march-'], ['E4', 2, 'ing'],
  ['D4', 4, 'in,'],
  ['r', 1], ['E4', 1, 'Oh'], ['E4', 1, 'Lord,'], ['D4', 1, 'I'],
  ['C4', 3, 'want'], ['C4', 1, 'to'],
  ['E4', 2, 'be'], ['G4', 2, 'in'],
  ['G4', 1, 'that'], ['F4', 3, 'num-ber,'],
  ['r', 2], ['E4', 1, 'when'], ['F4', 1, 'the'],
  ['G4', 2, 'saints'], ['E4', 2, 'go'],
  ['C4', 2, 'march-'], ['D4', 2, 'ing'],
  ['C4', 4, 'in.'],
]

const rootFifth = (root: string, fifth: string, chord: string): Step[] => [
  [root, 2, undefined, chord],
  [fifth, 2],
]

const saintsLeft: Step[] = [
  ['C3', 4, undefined, 'C'],
  ...rootFifth('C3', 'G2', 'C'), ...rootFifth('C3', 'G2', 'C'), ...rootFifth('C3', 'G2', 'C'),
  ...rootFifth('C3', 'G2', 'C'), ...rootFifth('C3', 'G2', 'C'), ...rootFifth('C3', 'G2', 'C'),
  ...rootFifth('G2', 'D3', 'G7'),
  ...rootFifth('C3', 'G2', 'C'), ...rootFifth('C3', 'G2', 'C'),
  ...rootFifth('C3', 'Bb2', 'C7'),
  ...rootFifth('F2', 'C3', 'F'),
  ...rootFifth('C3', 'G2', 'C'), ...rootFifth('C3', 'G2', 'C'),
  ['C3', 2, undefined, 'C'], ['G2', 2, undefined, 'G7'],
  ['C3', 4, undefined, 'C'],
]

export const saints: Song = parseSong({
  id: 'starter-saints',
  title: 'When the Saints Go Marching In',
  artist: 'Traditional',
  key: 'C',
  bpm: SAINTS_BPM,
  timeSignature: [4, 4],
  notes: [...voice(saintsRight, 'right', SAINTS_BPM), ...voice(saintsLeft, 'left', SAINTS_BPM)],
})

// ---------------------------------------------------------------------------
// 5. Open Road: an original pop-style song written for this app, over the
//    I–V–vi–IV progression in C (C, G, Am, F). Verse: whole-note roots in the left
//    hand. Chorus: root–fifth halves and a higher melody.

const ROAD_BPM = 96

const roadRight: Step[] = [
  // Verse
  ['E4', 1, 'Head-'], ['G4', 1, 'lights'], ['G4', 2, 'on,'],
  ['D4', 1, 'win-'], ['G4', 1, 'dows'], ['G4', 2, 'down,'],
  ['C4', 1, 'leav-'], ['E4', 1, 'ing'], ['A4', 1, 'my'], ['G4', 1, 'home-'],
  ['F4', 3, 'town.'], ['r', 1],
  ['E4', 1, 'Sing-'], ['G4', 1, 'ing'], ['G4', 2, 'loud,'],
  ['D4', 1, 'nev-'], ['G4', 1, 'er'], ['B4', 2, 'stop,'],
  ['A4', 1, 'chas-'], ['G4', 1, 'ing'], ['E4', 1, 'ev-'], ['D4', 1, "'ry"],
  ['C4', 3, 'song.'], ['r', 1],
  // Chorus
  ['G4', 1, 'On'], ['G4', 1, 'the'], ['C5', 1, 'o-'], ['C5', 1, 'pen'],
  ['B4', 2, 'road,'], ['G4', 1, 'where'], ['G4', 1, 'the'],
  ['A4', 1, 'high-'], ['C5', 1, 'way'], ['A4', 1, 'bends'], ['E4', 1, 'a-'],
  ['F4', 3, 'round,'], ['r', 1],
  ['G4', 1, 'On'], ['G4', 1, 'the'], ['C5', 1, 'o-'], ['C5', 1, 'pen'],
  ['D5', 2, 'road,'], ['B4', 1, "I'll"], ['B4', 1, 'find'],
  ['C5', 1, 'my'], ['B4', 1, 'way'], ['A4', 2, 'back'],
  ['F4', 3, 'home.'], ['r', 1],
  ['E4 G4 C5', 4],
]

const roadVerse: Step[] = [
  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G'],
  ['A2', 4, undefined, 'Am'], ['F2', 4, undefined, 'F'],
]
const roadChorus: Step[] = [
  ...rootFifth('C3', 'G3', 'C'), ...rootFifth('G2', 'D3', 'G'),
  ...rootFifth('A2', 'E3', 'Am'), ...rootFifth('F2', 'C3', 'F'),
]

const roadLeft: Step[] = [
  ...roadVerse, ...roadVerse,
  ...roadChorus, ...roadChorus,
  ['C3 G3', 4, undefined, 'C'],
]

export const openRoad: Song = parseSong({
  id: 'starter-open-road',
  title: 'Open Road',
  artist: 'Piano Web Original',
  key: 'C',
  bpm: ROAD_BPM,
  timeSignature: [4, 4],
  notes: [...voice(roadRight, 'right', ROAD_BPM), ...voice(roadLeft, 'left', ROAD_BPM)],
})

// ---------------------------------------------------------------------------
// 6. Amazing Grace: 3/4 time, F major (try Transpose to C Major). Words: John
//    Newton (1779); tune: "New Britain" (1829). Melody in the right hand; the left
//    hand plays a root–fifth waltz bass (half + quarter) with F7 and C7 colors.
//    Bar 1 is a short intro so the pickup "A-" falls on beat 3.

const GRACE_BPM = 84

const graceRight: Step[] = [
  ['r', 2], ['C4', 1, 'A-'],
  ['F4', 2, 'maz-'], ['A4', 0.5, 'ing'], ['F4', 0.5],
  ['A4', 2, 'grace,'], ['G4', 1, 'how'],
  ['F4', 2, 'sweet'], ['D4', 1, 'the'],
  ['C4', 2, 'sound'], ['C4', 1, 'that'],
  ['F4', 2, 'saved'], ['A4', 0.5, 'a'], ['F4', 0.5],
  ['A4', 2, 'wretch'], ['G4', 1, 'like'],
  ['C5', 3, 'me!'],
  ['r', 2], ['A4', 1, 'I'],
  ['C5', 2, 'once'], ['A4', 0.5, 'was'], ['F4', 0.5],
  ['A4', 2, 'lost,'], ['G4', 1, 'but'],
  ['F4', 2, 'now'], ['D4', 1, 'am'],
  ['C4', 2, 'found,'], ['C4', 1, 'was'],
  ['F4', 2, 'blind,'], ['A4', 0.5, 'but'], ['F4', 0.5],
  ['A4', 2, 'now'], ['G4', 1, 'I'],
  ['F4', 3, 'see.'],
]

const waltz = (root: string, fifth: string, chord: string): Step[] => [
  [root, 2, undefined, chord],
  [fifth, 1],
]

const graceLeft: Step[] = [
  ...waltz('F2', 'C3', 'F'),
  ...waltz('F2', 'C3', 'F'), ...waltz('F2', 'Eb3', 'F7'),
  ...waltz('Bb2', 'F3', 'Bb'), ...waltz('F2', 'C3', 'F'),
  ...waltz('F2', 'C3', 'F'), ...waltz('F2', 'C3', 'F'),
  ...waltz('C3', 'G3', 'C'), ...waltz('C3', 'Bb2', 'C7'),
  ...waltz('F2', 'C3', 'F'), ...waltz('F2', 'Eb3', 'F7'),
  ...waltz('Bb2', 'F3', 'Bb'), ...waltz('F2', 'C3', 'F'),
  ...waltz('F2', 'C3', 'F'),
  ['F2', 2, undefined, 'F'], ['C3', 1, undefined, 'C7'],
  ['F2 C3', 3, undefined, 'F'],
]

export const amazingGrace: Song = parseSong({
  id: 'starter-amazing-grace',
  title: 'Amazing Grace',
  artist: 'Traditional',
  key: 'F',
  bpm: GRACE_BPM,
  timeSignature: [3, 4],
  notes: [...voice(graceRight, 'right', GRACE_BPM), ...voice(graceLeft, 'left', GRACE_BPM)],
})

export const starterSongs: readonly Song[] = [
  odeToJoy,
  twinkleTwinkle,
  warmUp,
  saints,
  openRoad,
  amazingGrace,
]
