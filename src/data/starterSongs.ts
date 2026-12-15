import type { Hand, Song } from '../types/song'
import { parseSong } from '../lib/importers/json'

/**
 * Built-in starter songs. Every one is public domain or written for this app, and
 * each goes through `parseSong()` like any pasted playsheet, so they exercise the
 * same unified `Song` path.
 *
 * Authoring format: [pitch | 'r' for rest, beats, lyric?, chord?, hold?]. Several
 * pitches separated by spaces ("C3 E3 G3") sound together as a chord. A lyric ending
 * in "-" continues into the next syllable. Chord badges sit on the left-hand note
 * where the harmony changes. `hold` lets a note ring for that many beats while the
 * next step starts on time, like a held pedal under a broken chord.
 */
type Step = [pitch: string, beats: number, lyric?: string, chord?: string, hold?: number]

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
  for (const [pitches, beats, lyric, chord, hold] of steps) {
    if (pitches !== 'r') {
      pitches.split(/\s+/).forEach((pitch, i) => {
        notes.push({
          pitch,
          hand,
          startTime: t * beat,
          // Slightly detached so repeated notes re-strike clearly.
          duration: (hold ?? beats) * beat * 0.95,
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

// ---------------------------------------------------------------------------
// 7. Für Elise (opening theme): Beethoven, WoO 59 (1810), A minor, 3/8. Song.bpm
//    counts eighth notes, so a 16th is half a beat. The theme is played twice, as
//    written with its repeat: the first time ends on the E–D# pickup back to bar 1,
//    the second time settles on A. Left hand: the rising A–E–A and E–E–G# figures.

const ELISE_BPM = 120

const eliseTurn: Step[] = [
  ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['C5', 0.5],
]
const eliseTheme: Step[] = [
  ...eliseTurn,
  ['A4', 1], ['r', 0.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
  ['B4', 1], ['r', 0.5], ['E4', 0.5], ['G#4', 0.5], ['B4', 0.5],
  ['C5', 1], ['r', 0.5], ['E4', 0.5], ['E5', 0.5], ['D#5', 0.5],
  ...eliseTurn,
  ['A4', 1], ['r', 0.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
  ['B4', 1], ['r', 0.5], ['E4', 0.5], ['C5', 0.5], ['B4', 0.5],
]

const eliseRight: Step[] = [
  // Pickup: the bar is padded with rests so E–D# falls on its last two 16ths.
  ['r', 2], ['E5', 0.5], ['D#5', 0.5],
  ...eliseTheme,
  // First ending: A, then the pickup again.
  ['A4', 1], ['r', 1], ['E5', 0.5], ['D#5', 0.5],
  ...eliseTheme,
  // Second ending.
  ['A4', 3],
]

const am = (chord?: string): Step[] => [['A2', 0.5, undefined, chord ?? 'Am'], ['E3', 0.5], ['A3', 0.5], ['r', 1.5]]
const e7 = (): Step[] => [['E2', 0.5, undefined, 'E'], ['E3', 0.5], ['G#3', 0.5], ['r', 1.5]]
const eliseThemeLeft: Step[] = [
  ['r', 3], ...am(), ...e7(), ...am(),
  ['r', 3], ...am(), ...e7(),
]

const eliseLeft: Step[] = [
  ['r', 3],
  ...eliseThemeLeft,
  ...am(),
  ...eliseThemeLeft,
  ['A2', 0.5, undefined, 'Am'], ['E3', 0.5], ['A3', 2],
]

export const furElise: Song = parseSong({
  id: 'starter-fur-elise',
  title: 'Für Elise (Theme)',
  artist: 'Ludwig van Beethoven',
  key: 'Am',
  bpm: ELISE_BPM,
  timeSignature: [3, 8],
  notes: [...voice(eliseRight, 'right', ELISE_BPM), ...voice(eliseLeft, 'left', ELISE_BPM)],
})

// ---------------------------------------------------------------------------
// 8. Canon in D (theme): Johann Pachelbel (c. 1680), D major. The left hand plays
//    the ground bass D–A–B–F#–G–D–G–A, one chord every half note. Over it the right
//    hand plays three of the canon's best-known lines, as the violins enter in turn:
//    the falling half notes, the stepwise answer, and the broken-chord line, then
//    the first line again in thirds.

const CANON_BPM = 100

const GROUND: ReadonlyArray<[root: string, fifth: string, chord: string]> = [
  ['D3', 'A3', 'D'], ['A2', 'E3', 'A'], ['B2', 'F#3', 'Bm'], ['F#2', 'C#3', 'F#m'],
  ['G2', 'D3', 'G'], ['D2', 'A2', 'D'], ['G2', 'D3', 'G'], ['A2', 'E3', 'A'],
]
const groundHalves: Step[] = GROUND.map(([root, , chord]): Step => [root, 2, undefined, chord])
const groundBroken: Step[] = GROUND.flatMap(([root, fifth, chord]): Step[] => [
  [root, 1, undefined, chord],
  [fifth, 1],
])

const canonRight: Step[] = [
  // Ground alone first (4 bars).
  ['r', 16],
  // Line 1: falling half notes.
  ['F#5', 2], ['E5', 2], ['D5', 2], ['C#5', 2], ['B4', 2], ['A4', 2], ['B4', 2], ['C#5', 2],
  // Line 2: the stepwise answer.
  ['D5', 2], ['C#5', 2], ['B4', 2], ['A4', 2], ['G4', 2], ['F#4', 2], ['G4', 2], ['E4', 2],
  // Line 3: the broken-chord line.
  ['D4', 1], ['F#4', 1], ['A4', 1], ['G4', 1], ['F#4', 1], ['D4', 1], ['F#4', 1], ['E4', 1],
  ['D4', 1], ['B3', 1], ['D4', 1], ['A4', 1], ['G4', 1], ['B4', 1], ['A4', 1], ['G4', 1],
  // Line 1 again, in thirds.
  ['D5 F#5', 2], ['C#5 E5', 2], ['B4 D5', 2], ['A4 C#5', 2],
  ['G4 B4', 2], ['F#4 A4', 2], ['G4 B4', 2], ['A4 C#5', 2],
  ['D5 F#5 A5', 4],
]

const canonLeft: Step[] = [
  ...groundHalves, ...groundHalves,
  ...groundBroken, ...groundBroken, ...groundBroken,
  ['D2 A2 D3', 4, undefined, 'D'],
]

export const canonInD: Song = parseSong({
  id: 'starter-canon-in-d',
  title: 'Canon in D (Theme)',
  artist: 'Johann Pachelbel',
  key: 'D',
  bpm: CANON_BPM,
  timeSignature: [4, 4],
  notes: [...voice(canonRight, 'right', CANON_BPM), ...voice(canonLeft, 'left', CANON_BPM)],
})

// ---------------------------------------------------------------------------
// 9. Paper Lanterns: an original pop ballad written for this app, over the
//    vi–IV–I–V progression in C (Am, F, C, G). Verse: a root–fifth–octave left
//    hand with a pop push (dotted quarter + eighth). Chorus: steady quarters.

const LANTERN_BPM = 88

const lanternRight: Step[] = [
  // Verse
  ['C5', 1, 'Pa-'], ['B4', 0.5, 'per'], ['A4', 0.5, 'lan-'], ['A4', 1, 'terns'], ['E4', 1, 'on'],
  ['F4', 0.5, 'the'], ['A4', 0.5, 'wa-'], ['A4', 2, 'ter,'], ['r', 1],
  ['G4', 1, 'drift-'], ['E4', 0.5, 'ing'], ['G4', 0.5, 'slow-'], ['C5', 1, 'ly'], ['B4', 0.5, 'out'], ['A4', 0.5, 'of'],
  ['G4', 3, 'sight,'], ['r', 1],
  ['C5', 1, 'ev-'], ['B4', 0.5, "'ry"], ['A4', 0.5, 'wish'], ['A4', 1, 'we'], ['E5', 1, 'wrote'],
  ['D5', 0.5, 'to-'], ['C5', 0.5, 'geth-'], ['C5', 2, 'er'], ['r', 1],
  ['E5', 1, 'glow-'], ['D5', 0.5, 'ing'], ['C5', 0.5, 'soft-'], ['G4', 1, 'ly'], ['A4', 0.5, 'in'], ['B4', 0.5, 'the'],
  ['B4', 3, 'night.'], ['r', 1],
  // Chorus
  ['E5', 0.5, 'Let'], ['E5', 0.5, 'it'], ['E5', 2, 'rise,'], ['r', 1],
  ['F5', 0.5, 'let'], ['F5', 0.5, 'it'], ['C5', 2, 'rise,'], ['r', 1],
  ['E5', 1, 'o-'], ['D5', 0.5, 'ver'], ['C5', 0.5, 'roof-'], ['C5', 1, 'tops,'], ['G4', 0.5, 'through'], ['A4', 0.5, 'the'],
  ['D5', 3, 'sky,'], ['r', 1],
  ['E5', 1, 'hold'], ['D5', 0.5, 'my'], ['C5', 0.5, 'hand'], ['C5', 1, 'and'], ['A4', 1, 'close'],
  ['A4', 1, 'your'], ['C5', 2, 'eyes,'], ['r', 1],
  ['E5', 0.5, "we'll"], ['D5', 0.5, 'be'], ['C5', 1, 'lan-'], ['D5', 1, 'terns,'], ['E5', 0.5, 'you'], ['D5', 0.5, 'and'],
  ['D5', 3, 'I.'], ['r', 1],
  ['E4 G4 C5', 4],
]

const LANTERN_CHORDS: ReadonlyArray<[root: string, fifth: string, octave: string, chord: string]> = [
  ['A2', 'E3', 'A3', 'Am'], ['F2', 'C3', 'F3', 'F'], ['C3', 'G3', 'C4', 'C'], ['G2', 'D3', 'G3', 'G'],
]
const lanternVerse: Step[] = LANTERN_CHORDS.flatMap(([root, fifth, octave, chord]): Step[] => [
  [root, 1.5, undefined, chord],
  [root, 0.5],
  [fifth, 1],
  [octave, 1],
])
const lanternChorus: Step[] = LANTERN_CHORDS.flatMap(([root, fifth, octave, chord]): Step[] => [
  [root, 1, undefined, chord],
  [fifth, 1],
  [octave, 1],
  [fifth, 1],
])

const lanternLeft: Step[] = [
  ...lanternVerse, ...lanternVerse,
  ...lanternChorus, ...lanternChorus,
  ['C3 G3', 4, undefined, 'C'],
]

export const paperLanterns: Song = parseSong({
  id: 'starter-paper-lanterns',
  title: 'Paper Lanterns',
  artist: 'Piano Web Original',
  key: 'C',
  bpm: LANTERN_BPM,
  timeSignature: [4, 4],
  notes: [
    ...voice(lanternRight, 'right', LANTERN_BPM),
    ...voice(lanternLeft, 'left', LANTERN_BPM),
  ],
})

// ---------------------------------------------------------------------------
// 10. Hands-Together Drill: an original coordination exercise in C. Lyrics are
//     finger numbers (1 = thumb) on whichever hand is moving.
//     Bars 1–3: contrary motion, both thumbs on C and the same fingers mirrored.
//     Bars 4–8: one hand holds while the other moves, then they swap.
//     Bars 9–12: two rhythms at once, steady quarters under running eighths.

const DRILL_BPM = 72

const drillRight: Step[] = [
  // Contrary motion
  ['C4', 1, '1'], ['D4', 1, '2'], ['E4', 1, '3'], ['F4', 1, '4'],
  ['G4', 1, '5'], ['F4', 1, '4'], ['E4', 1, '3'], ['D4', 1, '2'],
  ['C4', 2, '1'], ['r', 2],
  // Right hand moves, left hand holds
  ['E4', 1, '3'], ['F4', 1, '4'], ['G4', 1, '5'], ['E4', 1, '3'],
  ['D4', 1, '2'], ['E4', 1, '3'], ['F4', 1, '4'], ['D4', 1, '2'],
  // Right hand holds, left hand moves
  ['G4', 4], ['F4', 4],
  ['E4', 2], ['r', 2],
  // Eighths over quarters
  ['C4', 0.5, '1'], ['E4', 0.5, '3'], ['G4', 0.5, '5'], ['E4', 0.5, '3'],
  ['C4', 0.5, '1'], ['E4', 0.5, '3'], ['G4', 0.5, '5'], ['E4', 0.5, '3'],
  ['D4', 0.5, '2'], ['F4', 0.5, '4'], ['G4', 0.5, '5'], ['F4', 0.5, '4'],
  ['D4', 0.5, '2'], ['F4', 0.5, '4'], ['G4', 0.5, '5'], ['F4', 0.5, '4'],
  ['C4', 0.5, '1'], ['E4', 0.5, '3'], ['G4', 0.5, '5'], ['E4', 0.5, '3'],
  ['C4', 0.5, '1'], ['E4', 0.5, '3'], ['G4', 0.5, '5'], ['E4', 0.5, '3'],
  ['C4 E4 G4', 4, '1 3 5'],
]

const drillLeft: Step[] = [
  // Contrary motion: thumb on C3, walking down as the right hand walks up.
  ['C3', 1, undefined, 'C'], ['B2', 1], ['A2', 1], ['G2', 1],
  ['F2', 1], ['G2', 1], ['A2', 1], ['B2', 1],
  ['C3', 2], ['r', 2],
  // Hold
  ['C3', 4, undefined, 'C'], ['G2', 4, undefined, 'G7'],
  // Move: little finger on C3
  ['C3', 1, '5', 'C'], ['D3', 1, '4'], ['E3', 1, '3'], ['C3', 1, '5'],
  ['G2', 1, '5', 'G7'], ['A2', 1, '4'], ['B2', 1, '3'], ['G2', 1, '5'],
  ['C3', 2, undefined, 'C'], ['r', 2],
  // Steady quarters
  ['C3', 1, undefined, 'C'], ['G3', 1], ['C3', 1], ['G3', 1],
  ['G2', 1, undefined, 'G7'], ['D3', 1], ['G2', 1], ['D3', 1],
  ['C3', 1, undefined, 'C'], ['G3', 1], ['C3', 1], ['G3', 1],
  ['C3', 4, undefined, 'C'],
]

export const handsTogether: Song = parseSong({
  id: 'starter-hands-together',
  title: 'Hands-Together Drill',
  artist: 'Exercise',
  key: 'C',
  bpm: DRILL_BPM,
  timeSignature: [4, 4],
  notes: [...voice(drillRight, 'right', DRILL_BPM), ...voice(drillLeft, 'left', DRILL_BPM)],
})

// ---------------------------------------------------------------------------
// Holiday songs (11–15). All public domain, all in C major. The right hand has
// the melody (C4 and up, apart from one B3 in Deck the Halls); the left hand
// stays in one position inside C3–B3 with a shared set of chord shapes: the root
// on the downbeat, then the rest of the chord.

type HolidayChord = 'C' | 'F' | 'G' | 'G7' | 'D7'

const HOLIDAY_VOICINGS: Readonly<Record<HolidayChord, [root: string, upper: string]>> = {
  C: ['C3', 'E3 G3'],
  F: ['F3', 'C3 A3'],
  G: ['G3', 'D3 B3'],
  G7: ['G3', 'F3 B3'],
  D7: ['D3', 'C3 F#3'],
}

/**
 * One chord for `beats` beats: a block chord (1 beat), bass + chord (2), an
 * "oom-pah-pah" waltz (3) or a held bass + held chord (4).
 */
function comp(chord: HolidayChord, beats: 1 | 2 | 3 | 4): Step[] {
  const [root, upper] = HOLIDAY_VOICINGS[chord]
  switch (beats) {
    case 1:
      return [[`${root} ${upper}`, 1, undefined, chord]]
    case 2:
      return [[root, 1, undefined, chord], [upper, 1]]
    case 3:
      return [[root, 1, undefined, chord], [upper, 1], [upper, 1]]
    case 4:
      return [[root, 2, undefined, chord], [upper, 2]]
  }
}

/** Closing chord, held. */
const holdChord = (chord: HolidayChord, beats: number): Step[] => {
  const [root, upper] = HOLIDAY_VOICINGS[chord]
  return [[`${root} ${upper}`, beats, undefined, chord]]
}

/** One `comp` per bar. */
const bars = (beats: 3 | 4, chords: HolidayChord[]): Step[] => chords.flatMap((c) => comp(c, beats))

/**
 * Sets words to a tune, one syllable per note. Syllables split on spaces and after
 * "-"; a mismatch throws, so a typo can't shift the words off the notes.
 */
function sing(song: string, tune: ReadonlyArray<[pitch: string, beats: number]>, text: string): Step[] {
  const syllables = text.replace(/-/g, '- ').split(/\s+/).filter(Boolean)
  if (syllables.length !== tune.length) {
    throw new Error(`${song}: ${syllables.length} syllables for ${tune.length} notes`)
  }
  return tune.map(([pitch, beats], i): Step => [pitch, beats, syllables[i]])
}

// ---------------------------------------------------------------------------
// 11. Jingle Bells: James Lord Pierpont (1857). Verse 1 ("Dashing through the
//     snow") and the chorus, with its "hey!" first ending and closing second half.

const JINGLE_BPM = 120

const jingleRight: Step[] = [
  // Verse
  ['G4', 1, 'Dash-'], ['E5', 1, 'ing'], ['D5', 1, 'through'], ['C5', 1, 'the'],
  ['G4', 3, 'snow,'], ['G4', 0.5, 'in'], ['G4', 0.5, 'a'],
  ['G4', 1, 'one-'], ['E5', 1, 'horse'], ['D5', 1, 'o-'], ['C5', 1, 'pen'],
  ['A4', 4, 'sleigh,'],
  ['A4', 1, "O'er"], ['F5', 1, 'the'], ['E5', 1, 'fields'], ['D5', 1, 'we'],
  ['B4', 4, 'go,'],
  ['G5', 1, 'laugh-'], ['G5', 1, 'ing'], ['F5', 1, 'all'], ['D5', 1, 'the'],
  ['E5', 4, 'way;'],
  ['G4', 1, 'Bells'], ['E5', 1, 'on'], ['D5', 1, 'bob-'], ['C5', 1, 'tail'],
  ['G4', 4, 'ring,'],
  ['G4', 1, 'mak-'], ['E5', 1, 'ing'], ['D5', 1, 'spir-'], ['C5', 1, 'its'],
  ['A4', 3, 'bright;'], ['A4', 1, 'what'],
  ['A4', 1, 'fun'], ['F5', 1, 'it'], ['E5', 1, 'is'], ['D5', 1, 'to'],
  ['G5', 1, 'ride'], ['G5', 1, 'and'], ['G5', 1, 'sing'], ['G5', 1, 'a'],
  ['A5', 1, 'sleigh-'], ['G5', 1, 'ing'], ['F5', 1, 'song'], ['D5', 1, 'to-'],
  ['C5', 2, 'night!'], ['r', 2],
  // Chorus
  ['E4', 1, 'Jin-'], ['E4', 1, 'gle'], ['E4', 2, 'bells,'],
  ['E4', 1, 'jin-'], ['E4', 1, 'gle'], ['E4', 2, 'bells,'],
  ['E4', 1, 'jin-'], ['G4', 1, 'gle'], ['C4', 1.5, 'all'], ['D4', 0.5, 'the'],
  ['E4', 4, 'way;'],
  ['F4', 1, 'Oh'], ['F4', 1, 'what'], ['F4', 1.5, 'fun'], ['F4', 0.5, 'it'],
  ['F4', 1, 'is'], ['E4', 1, 'to'], ['E4', 1, 'ride'], ['E4', 0.5, 'in'], ['E4', 0.5, 'a'],
  ['E4', 1, 'one-'], ['D4', 1, 'horse'], ['D4', 1, 'o-'], ['E4', 1, 'pen'],
  ['D4', 2, 'sleigh,'], ['G4', 2, 'hey!'],
  ['E4', 1, 'Jin-'], ['E4', 1, 'gle'], ['E4', 2, 'bells,'],
  ['E4', 1, 'jin-'], ['E4', 1, 'gle'], ['E4', 2, 'bells,'],
  ['E4', 1, 'jin-'], ['G4', 1, 'gle'], ['C4', 1.5, 'all'], ['D4', 0.5, 'the'],
  ['E4', 4, 'way;'],
  ['F4', 1, 'Oh'], ['F4', 1, 'what'], ['F4', 1.5, 'fun'], ['F4', 0.5, 'it'],
  ['F4', 1, 'is'], ['E4', 1, 'to'], ['E4', 1, 'ride'], ['E4', 0.5, 'in'], ['E4', 0.5, 'a'],
  ['G4', 1, 'one-'], ['G4', 1, 'horse'], ['F4', 1, 'o-'], ['D4', 1, 'pen'],
  ['C4', 4, 'sleigh!'],
]

const jingleLeft: Step[] = [
  ...bars(4, ['C', 'C', 'C', 'F', 'F', 'G', 'G7', 'C']),
  ...bars(4, ['C', 'C', 'C', 'F', 'F', 'G', 'G7', 'C']),
  ...bars(4, ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'G']),
  ...bars(4, ['C', 'C', 'C', 'C', 'F', 'C', 'G7']),
  ...holdChord('C', 4),
]

export const jingleBells: Song = parseSong({
  id: 'starter-jingle-bells',
  title: 'Jingle Bells',
  artist: 'Traditional',
  key: 'C',
  bpm: JINGLE_BPM,
  timeSignature: [4, 4],
  notes: [...voice(jingleRight, 'right', JINGLE_BPM), ...voice(jingleLeft, 'left', JINGLE_BPM)],
})

// ---------------------------------------------------------------------------
// 12. We Wish You a Merry Christmas: English West Country carol, 3/4. Verse,
//     "Good tidings" refrain, the "figgy pudding" verse and the refrain again.
//     Bar 1 is a short intro so the pickup "We" falls on beat 3.

const WISH_BPM = 128

/** The verse after its pickup: three "wish you a merry Christmas" lines and the close. */
const WISH_VERSE: ReadonlyArray<[pitch: string, beats: number]> = [
  ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 1], ['A4', 1], ['A4', 1],
  ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 1], ['G4', 1], ['G4', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
  ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 2],
]

/** "Good tidings" after its pickup. */
const WISH_REFRAIN: ReadonlyArray<[pitch: string, beats: number]> = [
  ['C5', 1], ['C5', 1], ['C5', 1], ['B4', 2], ['B4', 1], ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2], ['D5', 1],
  ['E5', 1], ['D5', 1], ['C5', 1], ['G5', 1], ['G4', 1], ['G4', 0.5], ['G4', 0.5], ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 2],
]

const WISH_TIDINGS = 'ti-dings we bring to you and your kin; good ti-dings for Christ-mas and a hap-py new year!'

const wishRight: Step[] = [
  ['r', 2], ['G4', 1, 'We'],
  ...sing(
    'We Wish You',
    WISH_VERSE,
    'wish you a mer-ry Christ-mas, we wish you a mer-ry Christ-mas, we wish you a mer-ry Christ-mas and a hap-py new year.',
  ),
  ['G4', 1, 'Good'],
  ...sing('We Wish You', WISH_REFRAIN, WISH_TIDINGS),
  ['G4', 1, 'Oh,'],
  ...sing(
    'We Wish You',
    WISH_VERSE,
    'bring us some fig-gy pud-ding, oh, bring us some fig-gy pud-ding, oh, bring us some fig-gy pud-ding and a cup of good cheer.',
  ),
  ['G4', 1, 'Good'],
  // Last "year!" holds the whole bar.
  ...sing('We Wish You', [...WISH_REFRAIN.slice(0, -1), ['C5', 3]], WISH_TIDINGS),
]

/** Seven bars of verse or refrain harmony; each section's last bar is added by the caller. */
const wishVerseLeft: Step[] = [...bars(3, ['C', 'F', 'D7', 'G', 'C', 'F']), ...comp('F', 1), ...comp('G', 2)]
const wishRefrainLeft: Step[] = [...bars(3, ['C', 'G', 'D7', 'G', 'C', 'C']), ...comp('F', 1), ...comp('G', 2)]

const wishLeft: Step[] = [
  ...comp('C', 3),
  ...wishVerseLeft, ...comp('C', 3),
  ...wishRefrainLeft, ...comp('C', 3),
  ...wishVerseLeft, ...comp('C', 3),
  ...wishRefrainLeft, ...holdChord('C', 3),
]

export const weWishYou: Song = parseSong({
  id: 'starter-we-wish-you',
  title: 'We Wish You a Merry Christmas',
  artist: 'Traditional',
  key: 'C',
  bpm: WISH_BPM,
  timeSignature: [3, 4],
  notes: [...voice(wishRight, 'right', WISH_BPM), ...voice(wishLeft, 'left', WISH_BPM)],
})

// ---------------------------------------------------------------------------
// 13. Silent Night: Franz Xaver Gruber (1818), English words John Freeman Young
//     (1859). Gentle 3/4 over a rising broken chord in the left hand, each note
//     ringing to the end of the bar. Melisma notes carry no lyric: "lent" and
//     "and" slur A–G, the first "peace" rises C–E.

const SILENT_BPM = 84

const silentRight: Step[] = [
  ['G4', 1.5, 'Si-'], ['A4', 0.5, 'lent'], ['G4', 1],
  ['E4', 3, 'night,'],
  ['G4', 1.5, 'ho-'], ['A4', 0.5, 'ly'], ['G4', 1],
  ['E4', 3, 'night,'],
  ['D5', 2, 'All'], ['D5', 1, 'is'],
  ['B4', 3, 'calm,'],
  ['C5', 2, 'all'], ['C5', 1, 'is'],
  ['G4', 3, 'bright'],
  ['A4', 2, 'Round'], ['A4', 1, 'yon'],
  ['C5', 1.5, 'Vir-'], ['B4', 0.5, 'gin'], ['A4', 1, 'Mo-'],
  ['G4', 1.5, 'ther'], ['A4', 0.5, 'and'], ['G4', 1],
  ['E4', 3, 'Child.'],
  ['A4', 2, 'Ho-'], ['A4', 1, 'ly'],
  ['C5', 1.5, 'In-'], ['B4', 0.5, 'fant'], ['A4', 1, 'so'],
  ['G4', 1.5, 'ten-'], ['A4', 0.5, 'der'], ['G4', 1, 'and'],
  ['E4', 3, 'mild,'],
  ['D5', 2, 'Sleep'], ['D5', 1, 'in'],
  ['F5', 1.5, 'heav-'], ['D5', 0.5, 'en-'], ['B4', 1, 'ly'],
  ['C5', 3, 'peace,'],
  ['E5', 3],
  ['C5', 1.5, 'Sleep'], ['G4', 0.5, 'in'], ['E4', 1, 'heav-'],
  ['G4', 1.5, 'en-'], ['F4', 0.5, 'ly'], ['D4', 1],
  ['C4', 6, 'peace.'],
]

/** Close-position shapes, so the hand barely moves: C3–G3, C3–A3, D3–B3, F3–B3. */
const SILENT_SHAPES: Readonly<Record<'C' | 'F' | 'G' | 'G7', [string, string, string]>> = {
  C: ['C3', 'E3', 'G3'],
  F: ['C3', 'F3', 'A3'],
  G: ['D3', 'G3', 'B3'],
  G7: ['F3', 'G3', 'B3'],
}

/** One 3/4 bar per chord: three rising quarters, all held to the bar line. */
const brokenBars = (chords: Array<keyof typeof SILENT_SHAPES>): Step[] =>
  chords.flatMap((chord): Step[] => {
    const [low, mid, high] = SILENT_SHAPES[chord]
    return [[low, 1, undefined, chord, 3], [mid, 1, undefined, undefined, 2], [high, 1]]
  })

const silentLeft: Step[] = [
  ...brokenBars(['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C']),
  ...brokenBars(['F', 'F', 'C', 'C', 'F', 'F', 'C', 'C']),
  ...brokenBars(['G', 'G7', 'C', 'C', 'C', 'G7']),
  ...holdChord('C', 6),
]

export const silentNight: Song = parseSong({
  id: 'starter-silent-night',
  title: 'Silent Night',
  artist: 'Franz Xaver Gruber',
  key: 'C',
  bpm: SILENT_BPM,
  timeSignature: [3, 4],
  notes: [...voice(silentRight, 'right', SILENT_BPM), ...voice(silentLeft, 'left', SILENT_BPM)],
})

// ---------------------------------------------------------------------------
// 14. Deck the Halls: Welsh tune "Nos Galan", English words Thomas Oliphant
//     (1862). Two verses on the same tune. The third line's "fa la la" borrows
//     one F#, as written.

const DECK_BPM = 124

/** The verse tune, one entry per sung syllable. */
const DECK_TUNE: ReadonlyArray<[pitch: string, beats: number]> = [
  ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1],
  ['D4', 0.5], ['E4', 0.5], ['F4', 0.5], ['D4', 0.5], ['E4', 1.5], ['D4', 0.5], ['C4', 1], ['B3', 1], ['C4', 2],
  ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1],
  ['D4', 0.5], ['E4', 0.5], ['F4', 0.5], ['D4', 0.5], ['E4', 1.5], ['D4', 0.5], ['C4', 1], ['B3', 1], ['C4', 2],
  ['D4', 1.5], ['E4', 0.5], ['F4', 1], ['D4', 1], ['E4', 1.5], ['F4', 0.5], ['G4', 1], ['D4', 1],
  ['E4', 0.5], ['F#4', 0.5], ['G4', 1], ['A4', 0.5], ['B4', 0.5], ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2],
  ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1],
  ['A4', 0.5], ['A4', 0.5], ['A4', 0.5], ['A4', 0.5], ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 2],
]

const FA_LA = 'Fa la la la la, la la la la.'

/** Sets one verse's four lines, each followed by its "fa la la", to the tune. */
function deckVerse(lines: readonly [string, string, string, string]): Step[] {
  const words = lines.flatMap((line, i) => [line, i === 2 ? 'Fa la la, la la la, la la la.' : FA_LA])
  return sing('Deck the Halls', DECK_TUNE, words.join(' '))
}

const deckRight: Step[] = [
  ...deckVerse([
    'Deck the halls with boughs of hol-ly,',
    "'Tis the sea-son to be jol-ly,",
    'Don we now our gay ap-par-el,',
    'Troll the an-cient Yule-tide car-ol,',
  ]),
  ...deckVerse([
    'See the blaz-ing Yule be-fore us,',
    'Strike the harp and join the cho-rus,',
    'Fol-low me in mer-ry mea-sure,',
    'While I tell of Yule-tide trea-sure,',
  ]),
]

// "la la la" closes on C4–B3–C4: the G chord drops its B3 to G3 + F3 so the
// hands never share a key.
const deckCadence: Step[] = [...comp('F', 1), ['G3 F3', 1, undefined, 'G7'], ...comp('C', 2)]
const deckVerseLeft: Step[] = [
  ...comp('C', 4), ...comp('F', 2), ...comp('C', 2), ...comp('G7', 2), ...comp('C', 2), ...deckCadence,
  ...comp('C', 4), ...comp('F', 2), ...comp('C', 2), ...comp('G7', 2), ...comp('C', 2), ...deckCadence,
  ...comp('G7', 4), ...comp('C', 2), ...comp('G', 2), ...comp('C', 2), ...comp('D7', 2), ...comp('G', 4),
  ...comp('C', 4), ...comp('F', 2), ...comp('C', 2), ...comp('F', 2), ...comp('C', 2),
]

const deckLeft: Step[] = [
  ...deckVerseLeft, ...comp('C', 1), ...comp('G7', 1), ...comp('C', 2),
  ...deckVerseLeft, ...comp('C', 1), ...comp('G7', 1), ...holdChord('C', 2),
]

export const deckTheHalls: Song = parseSong({
  id: 'starter-deck-the-halls',
  title: 'Deck the Halls',
  artist: 'Traditional',
  key: 'C',
  bpm: DECK_BPM,
  timeSignature: [4, 4],
  notes: [...voice(deckRight, 'right', DECK_BPM), ...voice(deckLeft, 'left', DECK_BPM)],
})

// ---------------------------------------------------------------------------
// 15. Joy to the World: words Isaac Watts (1719), tune "Antioch" arranged by
//     Lowell Mason (1839) from Handel. Written in 2/4; here two of its bars make
//     one 4/4 bar. Melisma notes ("sing", the second "heav'n") carry no lyric.

const JOY_BPM = 108

const joyRight: Step[] = [
  ['C5', 1, 'Joy'], ['B4', 0.75, 'to'], ['A4', 0.25, 'the'],
  ['G4', 1.5, 'world!'], ['F4', 0.5, 'the'],
  ['E4', 1, 'Lord'], ['D4', 1, 'is'],
  ['C4', 1.5, 'come!'], ['G4', 0.5, 'Let'],
  ['A4', 1.5, 'earth'], ['A4', 0.5, 're-'],
  ['B4', 1.5, 'ceive'], ['B4', 0.5, 'her'],
  ['C5', 1.5, 'King;'], ['C5', 0.5, 'Let'],
  ['C5', 0.5, 'ev-'], ['B4', 0.5, "'ry"], ['A4', 0.5, 'heart'], ['G4', 0.5, 'pre-'],
  ['G4', 0.75, 'pare'], ['F4', 0.25, 'Him'], ['E4', 0.5, 'room,'], ['C5', 0.5, 'And'],
  ['C5', 0.5, "heav'n"], ['B4', 0.5, 'and'], ['A4', 0.5, 'na-'], ['G4', 0.5, 'ture'],
  ['G4', 0.75, 'sing,'], ['F4', 0.25], ['E4', 1],
  ['E4', 0.5, 'And'], ['E4', 0.5, "heav'n"], ['E4', 0.5, 'and'], ['E4', 0.25, 'na-'], ['F4', 0.25, 'ture'],
  ['G4', 1.5, 'sing,'], ['F4', 0.25], ['E4', 0.25],
  ['D4', 0.5, 'And'], ['D4', 0.5, "heav'n"], ['D4', 0.5, 'and'], ['D4', 0.25, 'na-'], ['E4', 0.25, 'ture'],
  ['F4', 1.5, 'sing,'], ['E4', 0.25], ['D4', 0.25],
  ['C4', 0.5, 'And'], ['C5', 1, "heav'n,"], ['A4', 0.5, 'and'],
  ['G4', 0.75, "heav'n,"], ['F4', 0.25], ['E4', 0.5, 'and'], ['F4', 0.5, 'na-'],
  ['E4', 1, 'ture'], ['D4', 1],
  ['C4', 4, 'sing.'],
]

/** Two chords per 4/4 bar (one per 2/4 bar of the hymn). */
const halves = (chords: HolidayChord[]): Step[] => chords.flatMap((c) => comp(c, 2))

const joyLeft: Step[] = [
  ...halves(['C', 'C']), ...comp('C', 1), ...comp('G', 1), ...comp('C', 2),
  ...halves(['F', 'G', 'C', 'C']), ...comp('G7', 1), ...comp('C', 1),
  ...halves(['C']), ...comp('G', 1), ...comp('C', 1),
  ...halves(['C', 'C', 'G7', 'G7', 'F', 'C']), ...comp('C', 1), ...comp('G', 1),
  ...holdChord('C', 4),
]

export const joyToTheWorld: Song = parseSong({
  id: 'starter-joy-to-the-world',
  title: 'Joy to the World',
  artist: 'Traditional',
  key: 'C',
  bpm: JOY_BPM,
  timeSignature: [4, 4],
  notes: [...voice(joyRight, 'right', JOY_BPM), ...voice(joyLeft, 'left', JOY_BPM)],
})

/** Library order: beginner pieces, then classical, pop, warm-ups and holiday songs. */
export const starterSongs: readonly Song[] = [
  odeToJoy,
  twinkleTwinkle,
  saints,
  amazingGrace,
  furElise,
  canonInD,
  openRoad,
  paperLanterns,
  warmUp,
  handsTogether,
  jingleBells,
  weWishYou,
  silentNight,
  deckTheHalls,
  joyToTheWorld,
]
