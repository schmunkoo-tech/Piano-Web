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
// Holiday songs (11–21). All public domain, in C major (Carol of the Bells in
// A minor). The right hand has the melody (C4 and up, apart from one B3 in Deck
// the Halls); the left hand stays in one position inside C3–B3, never on a key
// the right hand is holding, with a shared set of chord shapes: the root on the
// downbeat, then the rest of the chord.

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

/** A melody without words: pitch ('r' for a rest) and length in beats. */
type Tune = ReadonlyArray<readonly [pitch: string, beats: number]>

/**
 * Sets words to a tune, one syllable per note. Syllables split on spaces and after
 * "-". A "~" holds the previous syllable over one more note (a slur), "_" joins
 * two words sung on one note, and rests take no syllable. A mismatch throws, so a
 * typo can't shift the words off the notes.
 */
function sing(song: string, tune: Tune, text: string): Step[] {
  const syllables = text.replace(/-/g, '- ').split(/\s+/).filter(Boolean)
  const sung = tune.filter(([pitch]) => pitch !== 'r').length
  if (syllables.length !== sung) {
    throw new Error(`${song}: ${syllables.length} syllables for ${sung} notes`)
  }
  let next = 0
  return tune.map(([pitch, beats]): Step => {
    if (pitch === 'r') return [pitch, beats]
    const syllable = syllables[next++]
    return syllable === '~' ? [pitch, beats] : [pitch, beats, syllable.replace(/_/g, ' ')]
  })
}

/** `tune` played `times` times in a row. */
const repeatTune = (tune: Tune, times: number): Tune =>
  Array.from({ length: tune.length * times }, (_, i) => tune[i % tune.length])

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
const WISH_VERSE: Tune = [
  ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 1], ['A4', 1], ['A4', 1],
  ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 1], ['G4', 1], ['G4', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
  ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 2],
]

/** "Good tidings" after its pickup. */
const WISH_REFRAIN: Tune = [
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
const DECK_TUNE: Tune = [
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
//     one 4/4 bar. Verses 1 and 2; melisma notes ("~") carry no new syllable.

const JOY_BPM = 108

/** One verse, 10 bars. */
const JOY_TUNE: Tune = [
  ['C5', 1], ['B4', 0.75], ['A4', 0.25], ['G4', 1.5], ['F4', 0.5],
  ['E4', 1], ['D4', 1], ['C4', 1.5], ['G4', 0.5],
  ['A4', 1.5], ['A4', 0.5], ['B4', 1.5], ['B4', 0.5],
  ['C5', 1.5], ['C5', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 0.5], ['G4', 0.5],
  ['G4', 0.75], ['F4', 0.25], ['E4', 0.5], ['C5', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 0.5], ['G4', 0.5],
  ['G4', 0.75], ['F4', 0.25], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['E4', 0.5], ['E4', 0.25], ['F4', 0.25],
  ['G4', 1.5], ['F4', 0.25], ['E4', 0.25], ['D4', 0.5], ['D4', 0.5], ['D4', 0.5], ['D4', 0.25], ['E4', 0.25],
  ['F4', 1.5], ['E4', 0.25], ['D4', 0.25], ['C4', 0.5], ['C5', 1], ['A4', 0.5],
  ['G4', 0.75], ['F4', 0.25], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['D4', 1],
  ['C4', 4],
]

const joyRight: Step[] = [
  ...sing(
    'Joy to the World',
    JOY_TUNE,
    "Joy to the world! the Lord is come! Let earth re-ceive her King; Let ev-'ry heart pre-pare Him room, " +
      "And heav'n and na-ture sing, ~ ~ And heav'n and na-ture sing, ~ ~ And heav'n and na-ture sing, ~ ~ " +
      "And heav'n, and heav'n, ~ and na-ture ~ sing.",
  ),
  ...sing(
    'Joy to the World',
    JOY_TUNE,
    'Joy to the earth! the Sav-iour reigns; Let men their songs em-ploy; While fields and floods, rocks, hills and plains ' +
      'Re-peat the sound-ing joy, ~ ~ Re-peat the sound-ing joy, ~ ~ Re-peat the sound-ing joy, ~ ~ ' +
      'Re-peat, re-peat, ~ the sound-ing ~ joy.',
  ),
]

/** Two chords per 4/4 bar (one per 2/4 bar of the hymn). */
const halves = (chords: HolidayChord[]): Step[] => chords.flatMap((c) => comp(c, 2))

/** Nine bars of verse harmony; the last bar is added by the caller. */
const joyVerseLeft: Step[] = [
  ...halves(['C', 'C']), ...comp('C', 1), ...comp('G', 1), ...comp('C', 2),
  ...halves(['F', 'G', 'C', 'C']), ...comp('G7', 1), ...comp('C', 1),
  ...halves(['C']), ...comp('G', 1), ...comp('C', 1),
  ...halves(['C', 'C', 'G7', 'G7', 'F', 'C']), ...comp('C', 1), ...comp('G', 1),
]

const joyLeft: Step[] = [...joyVerseLeft, ...comp('C', 4), ...joyVerseLeft, ...holdChord('C', 4)]

export const joyToTheWorld: Song = parseSong({
  id: 'starter-joy-to-the-world',
  title: 'Joy to the World',
  artist: 'Traditional',
  key: 'C',
  bpm: JOY_BPM,
  timeSignature: [4, 4],
  notes: [...voice(joyRight, 'right', JOY_BPM), ...voice(joyLeft, 'left', JOY_BPM)],
})

// ---------------------------------------------------------------------------
// 16. O Christmas Tree (O Tannenbaum): German folk tune, words Ernst Anschütz
//     (1824). The traditional English verse, then Anschütz's German one. Bar 1
//     is a short intro so the pickup "O" falls on beat 3.

const TANNENBAUM_BPM = 104

/** One verse after its pickup "O". The last note is lengthened by the caller. */
const TANNENBAUM_TUNE: Tune = [
  ['C5', 0.75], ['C5', 0.25], ['C5', 1], ['D5', 1],
  ['E5', 0.75], ['E5', 0.25], ['E5', 1.5], ['C5', 0.5],
  ['D5', 0.5], ['E5', 0.5], ['F5', 1], ['B4', 1],
  ['D5', 1], ['C5', 1], ['r', 0.5], ['E5', 0.5],
  ['G5', 0.5], ['E5', 0.5], ['A5', 1.5], ['G5', 0.5],
  ['G5', 0.75], ['F5', 0.25], ['F5', 1.5], ['F5', 0.5],
  ['F5', 0.5], ['D5', 0.5], ['G5', 1.5], ['F5', 0.5],
  ['F5', 0.75], ['E5', 0.25], ['E5', 1], ['G4', 1],
  ['C5', 0.75], ['C5', 0.25], ['C5', 1], ['D5', 1],
  ['E5', 0.75], ['E5', 0.25], ['E5', 1.5], ['C5', 0.5],
  ['D5', 0.5], ['E5', 0.5], ['F5', 1], ['B4', 1],
  ['D5', 1], ['C5', 1],
]

const tannenbaumRight: Step[] = [
  ['r', 2], ['G4', 1, 'O'],
  ...sing(
    'O Christmas Tree',
    TANNENBAUM_TUNE,
    "Christ-mas tree, O Christ-mas tree, How love-ly are thy branch-es! Not on-ly green when sum-mer's here, " +
      "But al-so when 'tis cold and drear. O Christ-mas tree, O Christ-mas tree, How love-ly are thy branch-es!",
  ),
  ['G4', 1, 'O'],
  ...sing(
    'O Christmas Tree',
    [...TANNENBAUM_TUNE.slice(0, -1), ['C5', 2]],
    'Tan-nen-baum, o Tan-nen-baum, wie treu sind dei-ne Blät-ter! Du grünst nicht nur zur Som-mer-zeit, ' +
      'nein auch im Win-ter, wenn es schneit. O Tan-nen-baum, o Tan-nen-baum, wie treu sind dei-ne Blät-ter!',
  ),
]

/** A verse's harmony; its last two beats (the closing C) are added by the caller. */
const tannenbaumVerseLeft: Step[] = [
  ...bars(3, ['C', 'C', 'G7']), ...comp('G7', 1), ...comp('C', 2),
  ...comp('C', 1), ...comp('F', 2), ...bars(3, ['G7', 'G7', 'C', 'C', 'C', 'G7']),
  ...comp('G7', 1),
]

const tannenbaumLeft: Step[] = [
  ...comp('C', 3),
  ...tannenbaumVerseLeft, ...comp('C', 2),
  ...tannenbaumVerseLeft, ...holdChord('C', 2),
]

export const oChristmasTree: Song = parseSong({
  id: 'starter-o-christmas-tree',
  title: 'O Christmas Tree (O Tannenbaum)',
  artist: 'Traditional',
  key: 'C',
  bpm: TANNENBAUM_BPM,
  timeSignature: [3, 4],
  notes: [
    ...voice(tannenbaumRight, 'right', TANNENBAUM_BPM),
    ...voice(tannenbaumLeft, 'left', TANNENBAUM_BPM),
  ],
})

// ---------------------------------------------------------------------------
// 17. Away in a Manger: tune "Mueller" by James R. Murray (1887), words
//     anonymous (1880s). Verses 1 and 2. Bar 1 is a short intro for the pickup.

const MANGER_BPM = 88

/** One verse from its pickup "A-" to the closing note. */
const MANGER_TUNE: Tune = [
  ['G5', 1],
  ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['E5', 1], ['D5', 1], ['C5', 1],
  ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2], ['G4', 1],
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['G4', 1], ['D5', 1], ['B4', 1],
  ['A4', 1], ['G4', 1], ['C5', 1], ['E5', 2], ['G5', 1],
  ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['E5', 1], ['D5', 1], ['C5', 1],
  ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2], ['G4', 1],
  ['F5', 1.5], ['E5', 0.5], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 1],
  ['D5', 1], ['A4', 1], ['B4', 1], ['C5', 2],
]

const mangerRight: Step[] = [
  ['r', 2],
  ...sing(
    'Away in a Manger',
    MANGER_TUNE,
    'A-way in a man-ger, no crib for a bed, The lit-tle Lord Je-sus laid down His sweet head; ' +
      'The stars in the bright sky looked down where He lay, The lit-tle Lord Je-sus a-sleep on the hay.',
  ),
  ...sing(
    'Away in a Manger',
    [...MANGER_TUNE.slice(0, -1), ['C5', 3]],
    'The cat-tle are low-ing, the Ba-by a-wakes, But lit-tle Lord Je-sus no cry-ing He makes; ' +
      'I love Thee, Lord Je-sus! Look down from the sky, And stay by my cra-dle till morn-ing is nigh.',
  ),
]

/** A verse's harmony, ending on its closing C. */
const mangerVerseLeft: Step[] = [
  ...bars(3, ['C', 'C', 'F', 'C', 'C', 'G7']), ...comp('G7', 2), ...comp('C', 1),
  ...bars(3, ['C', 'C', 'C', 'F', 'C', 'G7', 'C', 'G7']),
]

const mangerLeft: Step[] = [...comp('C', 3), ...mangerVerseLeft, ...comp('C', 3), ...mangerVerseLeft, ...holdChord('C', 3)]

export const awayInAManger: Song = parseSong({
  id: 'starter-away-in-a-manger',
  title: 'Away in a Manger',
  artist: 'Traditional',
  key: 'C',
  bpm: MANGER_BPM,
  timeSignature: [3, 4],
  notes: [...voice(mangerRight, 'right', MANGER_BPM), ...voice(mangerLeft, 'left', MANGER_BPM)],
})

// ---------------------------------------------------------------------------
// 18. The First Noel: English carol, as published by Davies Gilbert (1823) and
//     William Sandys (1833). Verse 1 and the refrain. Bar 1 is a short intro so
//     the pickup "The first" falls on beat 3.

const NOEL_BPM = 96

/** Half a verse (or the refrain's tune) from its pickup to the long closing E. */
const NOEL_TUNE: Tune = [
  ['E4', 0.5], ['D4', 0.5],
  ['C4', 1.5], ['D4', 0.5], ['E4', 0.5], ['F4', 0.5], ['G4', 2], ['A4', 0.5], ['B4', 0.5],
  ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2], ['A4', 0.5], ['B4', 0.5],
  ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1],
  ['C5', 1], ['G4', 1], ['F4', 1], ['E4', 2],
]

/** The refrain differs from the verse in its second line. */
const NOEL_REFRAIN: Tune = [
  ['E4', 0.5], ['D4', 0.5],
  ['C4', 1.5], ['D4', 0.5], ['E4', 0.5], ['F4', 0.5], ['G4', 2], ['C5', 0.5], ['B4', 0.5],
  ['A4', 2], ['A4', 1], ['G4', 3],
  ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1],
  ['C5', 1], ['G4', 1], ['F4', 1], ['E4', 3],
]

const noelRight: Step[] = [
  ['r', 2],
  ...sing(
    'The First Noel',
    NOEL_TUNE,
    'The first No- ~ el the an- gel did say, ~ ~ ~ Was to cer-tain poor shep-herds in fields as they lay;',
  ),
  ...sing(
    'The First Noel',
    NOEL_TUNE,
    'In fields where ~ they lay keep-ing their sheep, ~ ~ ~ On a cold win-ter’s night that was so ~ ~ deep.',
  ),
  ...sing(
    'The First Noel',
    NOEL_REFRAIN,
    'No- ~ el, ~ No- ~ el, No- ~ el, No- el, Born is the King of ~ Is- ra- ~ el.',
  ),
]

/** Eight bars of harmony for half a verse or the refrain. */
const noelHalfLeft = (end: Step[]): Step[] => [
  ...bars(3, ['C', 'C', 'F', 'C', 'F', 'G']), ...comp('C', 2), ...comp('G7', 1), ...end,
]

const noelLeft: Step[] = [
  ...comp('C', 3),
  ...noelHalfLeft(comp('C', 3)),
  ...noelHalfLeft(comp('C', 3)),
  ...noelHalfLeft(holdChord('C', 3)),
]

export const firstNoel: Song = parseSong({
  id: 'starter-first-noel',
  title: 'The First Noel',
  artist: 'Traditional',
  key: 'C',
  bpm: NOEL_BPM,
  timeSignature: [3, 4],
  notes: [...voice(noelRight, 'right', NOEL_BPM), ...voice(noelLeft, 'left', NOEL_BPM)],
})

// ---------------------------------------------------------------------------
// 19. Good King Wenceslas: words John Mason Neale (1853) to the spring carol
//     "Tempus adest floridum" from Piae Cantiones (1582). Verse 1, 17 bars.

const WENCESLAS_BPM = 116

const WENCESLAS_TUNE: Tune = [
  ['C5', 1], ['C5', 1], ['C5', 1], ['D5', 1], ['C5', 1], ['C5', 1], ['G4', 2],
  ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1], ['C5', 2], ['C5', 2],
  ['C5', 1], ['C5', 1], ['C5', 1], ['D5', 1], ['C5', 1], ['C5', 1], ['G4', 2],
  ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1], ['C5', 2], ['C5', 2],
  ['G5', 1], ['F5', 1], ['E5', 1], ['D5', 1], ['E5', 1], ['D5', 1], ['C5', 2],
  ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1], ['C5', 2], ['C5', 2],
  ['G4', 1], ['G4', 1], ['A4', 1], ['B4', 1], ['C5', 1], ['C5', 1], ['D5', 2],
  ['G5', 1], ['F5', 1], ['E5', 1], ['D5', 1], ['C5', 2], ['F5', 2],
  ['C5', 4],
]

const wenceslasRight: Step[] = sing(
  'Good King Wenceslas',
  WENCESLAS_TUNE,
  'Good King Wen-ces-las looked out On the feast of Ste-phen, When the snow lay round a-bout, ' +
    'Deep and crisp and e-ven; Bright-ly shone the moon that night, Though the frost was cru-el, ' +
    "When a poor man came in sight, Gath-'ring win-ter fu- ~ el.",
)

/** Four bars: the opening line and its answer. */
const wenceslasLine: Step[] = [...comp('C', 4), ...halves(['C', 'G', 'F', 'G']), ...comp('C', 4)]

const wenceslasLeft: Step[] = [
  ...wenceslasLine, ...wenceslasLine,
  ...halves(['C', 'G']), ...comp('C', 4), ...halves(['F', 'G']), ...comp('C', 4),
  ...halves(['C', 'G', 'C', 'G', 'C', 'G7', 'C', 'F']),
  ...holdChord('C', 4),
]

export const goodKingWenceslas: Song = parseSong({
  id: 'starter-good-king-wenceslas',
  title: 'Good King Wenceslas',
  artist: 'Traditional',
  key: 'C',
  bpm: WENCESLAS_BPM,
  timeSignature: [4, 4],
  notes: [
    ...voice(wenceslasRight, 'right', WENCESLAS_BPM),
    ...voice(wenceslasLeft, 'left', WENCESLAS_BPM),
  ],
})

// ---------------------------------------------------------------------------
// 20. Carol of the Bells ("Shchedryk"): Mykola Leontovych (1916), A minor. The
//     four-note bell figure runs through, over the falling bass A–G–F–E. Words:
//     the Ukrainian folk text Leontovych set, transliterated (the familiar
//     English words by Peter Wilhousky are still under copyright). The left hand
//     stays in C3–B3 like the other carols, with its own line instead of the
//     shared C-major shapes.

const BELLS_BPM = 132

const BELL: Tune = [['C5', 1], ['B4', 0.5], ['C5', 0.5], ['A4', 1]]
const BELL_HIGH: Tune = [['E5', 1], ['D5', 0.5], ['E5', 0.5], ['C5', 1]]

const BELLS_FALL: Tune = [
  ['A5', 1], ['A5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5],
  ['E5', 1], ['E5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
  ['D5', 1], ['D5', 0.5], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5],
  ['C5', 1], ['B4', 0.5], ['C5', 0.5], ['A4', 1],
]

/** Two bars of rising scale, played twice, with no words. */
const BELLS_RISE: Step[] = [
  ['E4', 0.5], ['F#4', 0.5], ['G#4', 0.5], ['A4', 0.5], ['B4', 0.5], ['C5', 0.5],
  ['D5', 0.5], ['E5', 0.5], ['D5', 1], ['C5', 1],
]

const SHCHEDRYK_OPENING = 'Shche-dryk, shche-dryk, shche-dri-voch-ka, Pry-le-ti-la la-sti-voch-ka,'

const bellsRight: Step[] = [
  ...sing(
    'Carol of the Bells',
    repeatTune(BELL, 8),
    `${SHCHEDRYK_OPENING} Sta-la so-bi shche-be-ta-ty, Hos-po-da-ria vy-kly-ka-ty:`,
  ),
  ...sing('Carol of the Bells', repeatTune(BELL_HIGH, 4), '“Vyi-dy, vyi-dy, hos-po-da-riu, Po-dy-vy-sia na ko-sha-ru,'),
  ...sing('Carol of the Bells', BELLS_FALL, "Tam o-vech-ky ~ po-ko-ty-lys', ~ A yah-nych-ky ~ na-ro-dy-lys'."),
  ...BELLS_RISE,
  ...BELLS_RISE,
  ...sing(
    'Carol of the Bells',
    repeatTune(BELL, 8),
    'V_te-be to-var ves’ kho-ro-shyi, Bu-desh ma-ty mir-ku hro-shei; ' +
      'Khoch ne hro-shi, to po-lo-va, V_te-be zhin-ka chor-no-bro-va.”',
  ),
  ...sing('Carol of the Bells', repeatTune(BELL, 4), SHCHEDRYK_OPENING.replace(/,$/, '.')),
]

/** The bass note alone for the whole bar. */
const bellBass = (bass: string, chord: string): Step => [bass, 3, undefined, chord]
/** The bass note held, a second note added on beat 2 (held) or on beats 2 and 3. */
const bellPair = (bass: string, inner: string, chord: string, repeat = false): Step[] =>
  repeat
    ? [[bass, 1, undefined, chord, 3], [inner, 1], [inner, 1]]
    : [[bass, 1, undefined, chord, 3], [inner, 2]]

const bellsFallingBass: Step[] = [
  bellBass('A3', 'Am'), bellBass('G3', 'Am/G'), bellBass('F3', 'F'), bellBass('E3', 'Am/E'),
]
const bellsPairs = (repeat: boolean): Step[] => [
  ...bellPair('A3', 'E3', 'Am', repeat), ...bellPair('G3', 'E3', 'Am/G', repeat),
  ...bellPair('F3', 'C3', 'F', repeat), ...bellPair('E3', 'C3', 'Am/E', repeat),
]

const bellsLeft: Step[] = [
  ...bellsFallingBass, ...bellsFallingBass,
  ...bellsPairs(false),
  ...bellPair('F3', 'A3', 'F', true), ...bellPair('A3', 'E3', 'Am', true),
  ...bellPair('D3', 'F3', 'Dm', true), ...bellPair('E3', 'C3', 'Am/E', true),
  ...bellPair('E3', 'G#3', 'E'), ...bellPair('A3', 'E3', 'Am'),
  ...bellPair('E3', 'G#3', 'E'), ...bellPair('A3', 'E3', 'Am'),
  ...bellsPairs(true), ...bellsPairs(true),
  bellBass('A3', 'Am'), bellBass('G3', 'Am/G'), bellBass('F3', 'F'),
  ['C3 E3 A3', 3, undefined, 'Am'],
]

export const carolOfTheBells: Song = parseSong({
  id: 'starter-carol-of-the-bells',
  title: 'Carol of the Bells (Shchedryk)',
  artist: 'Mykola Leontovych',
  key: 'Am',
  bpm: BELLS_BPM,
  timeSignature: [3, 4],
  notes: [...voice(bellsRight, 'right', BELLS_BPM), ...voice(bellsLeft, 'left', BELLS_BPM)],
})

// ---------------------------------------------------------------------------
// 21. Auld Lang Syne: words Robert Burns (1788), Scottish folk tune. Verse 1,
//     the chorus, the "We twa hae run" verse and the chorus again. Bar 1 is a
//     short intro so the pickup "Should" falls on beat 4.

const AULD_BPM = 96

/** A verse from its pickup to the closing "syne". */
const AULD_VERSE: Tune = [
  ['G4', 1],
  ['C5', 1.5], ['B4', 0.5], ['C5', 1], ['E5', 1], ['D5', 1.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
  ['C5', 1.5], ['C5', 0.5], ['E5', 1], ['G5', 1], ['A5', 3], ['A5', 1],
  ['G5', 1.5], ['E5', 0.5], ['E5', 1], ['C5', 1], ['D5', 1.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
  ['C5', 1.5], ['A4', 0.5], ['A4', 1], ['G4', 1], ['C5', 3],
]

/** The chorus from its pickup "For". The last note is lengthened by the caller. */
const AULD_CHORUS: Tune = [
  ['A5', 1],
  ['G5', 1.5], ['E5', 0.5], ['E5', 1], ['C5', 1], ['D5', 1.5], ['C5', 0.5], ['D5', 1], ['A5', 1],
  ['G5', 1.5], ['E5', 0.5], ['E5', 1], ['G5', 1], ['A5', 3], ['A5', 1],
  ['G5', 1.5], ['E5', 0.5], ['E5', 1], ['C5', 1], ['D5', 1.5], ['C5', 0.5], ['D5', 1], ['E5', 0.5], ['D5', 0.5],
  ['C5', 1.5], ['A4', 0.5], ['A4', 1], ['G4', 1], ['C5', 3],
]

const AULD_CHORUS_WORDS =
  "For auld ~ lang ~ syne, my dear, for auld ~ lang ~ syne, We'll tak a cup o' kind-ness yet, for ~ auld ~ lang ~ syne."

const auldRight: Step[] = [
  ['r', 3],
  ...sing(
    'Auld Lang Syne',
    AULD_VERSE,
    'Should auld ac-quaint-ance be for-got, and nev-er brought to mind? ' +
      'Should auld ac-quaint-ance be for-got, and days o’ auld lang syne?',
  ),
  ...sing('Auld Lang Syne', AULD_CHORUS, AULD_CHORUS_WORDS),
  ...sing(
    'Auld Lang Syne',
    AULD_VERSE,
    "We twa hae run a-bout the braes, and pou'd the gow-ans fine; " +
      "But we've wan-der'd mo-ny a wea-ry fit, sin' auld lang syne.",
  ),
  ...sing('Auld Lang Syne', [...AULD_CHORUS.slice(0, -1), ['C5', 4]], AULD_CHORUS_WORDS),
]

/** Seven bars of verse or chorus harmony; the closing bar is added by the caller. */
const auldSectionLeft: Step[] = [
  ...bars(4, ['C', 'G7', 'C', 'F', 'C', 'G7']), ...halves(['F', 'G7']),
]

const auldLeft: Step[] = [
  ...comp('C', 4),
  ...auldSectionLeft, ...comp('C', 4),
  ...auldSectionLeft, ...comp('C', 4),
  ...auldSectionLeft, ...comp('C', 4),
  ...auldSectionLeft, ...holdChord('C', 4),
]

export const auldLangSyne: Song = parseSong({
  id: 'starter-auld-lang-syne',
  title: 'Auld Lang Syne',
  artist: 'Traditional',
  key: 'C',
  bpm: AULD_BPM,
  timeSignature: [4, 4],
  notes: [...voice(auldRight, 'right', AULD_BPM), ...voice(auldLeft, 'left', AULD_BPM)],
})

// ---------------------------------------------------------------------------
// Disney classical themes (22–26). Concert pieces that Disney animated in
// Sleeping Beauty (1959) and Fantasia (1940), arranged here from the composers'
// own public-domain melodies (none of Disney's songs, lyrics or arrangements).
// C major or A minor; the right hand stays in C4–C6 and the left-hand bass may
// dip into octave 2.

type DisneyChord =
  | 'C' | 'F/C' | 'F' | 'F+' | 'G' | 'G7' | 'D7' | 'Dm' | 'Am' | 'Am7' | 'Em' | 'E' | 'E7' | 'B7'

/** Left-hand shapes: a bass note, then the rest of the chord above it. */
const DISNEY_SHAPES: Readonly<Record<DisneyChord, [bass: string, upper: string]>> = {
  C: ['C3', 'E3 G3'],
  'F/C': ['C3', 'F3 A3'],
  F: ['F2', 'C3 A3'],
  'F+': ['F2', 'C#3 A3'],
  G: ['G2', 'D3 B3'],
  G7: ['G2', 'F3 B3'],
  D7: ['D2', 'C3 F#3'],
  Dm: ['D2', 'F3 A3'],
  Am: ['A2', 'C3 E3'],
  Am7: ['A2', 'C3 G3'],
  Em: ['E2', 'B2 G3'],
  E: ['E2', 'B2 G#3'],
  E7: ['E2', 'D3 G#3'],
  B7: ['B2', 'D#3 A3'],
}

/** One waltz bar: bass, then the chord twice ("oom-pah-pah"). */
const oomPahPah = (chord: DisneyChord): Step[] => {
  const [bass, upper] = DISNEY_SHAPES[chord]
  return [[bass, 1, undefined, chord], [upper, 1], [upper, 1]]
}
const waltzBars = (chords: DisneyChord[]): Step[] => chords.flatMap(oomPahPah)

/** Closing chord, held. */
const disneyEnd = (chord: DisneyChord, beats: number): Step[] => {
  const [bass, upper] = DISNEY_SHAPES[chord]
  return [[`${bass} ${upper}`, beats, undefined, chord]]
}

// ---------------------------------------------------------------------------
// 22. Sleeping Beauty Waltz: Tchaikovsky's Garland Waltz from The Sleeping
//     Beauty (1889), the theme Disney's "Once Upon a Dream" grew from. Here as
//     Tchaikovsky wrote it, in C, over an oom-pah-pah left hand.

const BEAUTY_BPM = 112

const beautyOpening: Step[] = [
  ['C5', 3], ['B4', 3], ['C5', 2], ['A4', 1], ['B4', 1], ['C5', 1], ['A4', 1],
  ['B4', 2], ['D5', 1], ['E5', 2], ['C#5', 1],
]

const beautyRight: Step[] = [
  ...beautyOpening, ['D5', 6],
  ['G5', 3], ['F#5', 3], ['F5', 2], ['D5', 1], ['F5', 1], ['E5', 1], ['D5', 1],
  ['A5', 2], ['G5', 1], ['F5', 2], ['E5', 1], ['E5', 1], ['D5', 1], ['C#5', 1], ['D5', 1], ['A4', 1], ['B4', 1],
  ...beautyOpening, ['D5', 2], ['B4', 1], ['C5', 3],
]

const beautyLeft: Step[] = [
  ...waltzBars(['C', 'C', 'C', 'C', 'G7', 'G7', 'G7', 'G7']),
  ...waltzBars(['G', 'D7', 'G7', 'G7', 'F', 'C', 'G7', 'G7']),
  ...waltzBars(['C', 'C', 'C', 'C', 'G7', 'G7', 'G7']),
  ...disneyEnd('C', 3),
]

export const sleepingBeautyWaltz: Song = parseSong({
  id: 'starter-sleeping-beauty-waltz',
  title: 'Sleeping Beauty Waltz (“Once Upon a Dream” Theme)',
  artist: 'Pyotr Ilyich Tchaikovsky',
  key: 'C',
  bpm: BEAUTY_BPM,
  timeSignature: [3, 4],
  notes: [...voice(beautyRight, 'right', BEAUTY_BPM), ...voice(beautyLeft, 'left', BEAUTY_BPM)],
})

// ---------------------------------------------------------------------------
// 23. Dance of the Sugar Plum Fairy: Tchaikovsky, The Nutcracker (1892), in
//     Fantasia. Moved from E minor to A minor; each 2/4 bar of the original is
//     one 4/4 bar here. Two bars of plucked left hand, the 16-bar celesta tune,
//     then a two-bar close. The left hand plucks: short bass and chord notes.

const SUGAR_BPM = 110

/** Plucked bass and chord on alternate beats, 2 or 4 beats long. */
const pizz = (chord: DisneyChord, beats: 2 | 4): Step[] => {
  const [bass, upper] = DISNEY_SHAPES[chord]
  const half: Step[] = [[bass, 1, undefined, chord, 0.5], [upper, 1, undefined, undefined, 0.5]]
  return beats === 4
    ? [...half, [bass, 1, undefined, undefined, 0.5], [upper, 1, undefined, undefined, 0.5]]
    : half
}

const sugarPhrase: Step[] = [
  ['r', 1], ['C6', 0.5], ['A5', 0.5], ['C6', 1], ['B5', 1],
  ['G#5', 1], ['A5', 1], ['G5', 0.5], ['G5', 0.5], ['G5', 1],
  ['F#5', 0.5], ['F#5', 0.5], ['F#5', 1], ['F5', 0.5], ['F5', 0.5], ['F5', 1],
  ['E5', 0.5], ['A5', 0.5], ['F5', 0.5], ['A5', 0.5], ['E5', 1], ['r', 1],
]

const sugarRight: Step[] = [
  ['r', 8],
  ...sugarPhrase,
  ['r', 1], ['C5', 0.5], ['A4', 0.5], ['C5', 1], ['B4', 1],
  ['F5', 1], ['E5', 1], ['C6', 0.5], ['C6', 0.5], ['C6', 1],
  ['B5', 0.5], ['B5', 0.5], ['B5', 1], ['A5', 0.5], ['A5', 0.5], ['A5', 1],
  ['G#5', 0.5], ['B5', 0.5], ['A5', 0.5], ['B5', 0.5], ['G#5', 1], ['r', 1],
  ...sugarPhrase,
  ['r', 1], ['A5', 0.5], ['F#5', 0.5], ['A5', 1], ['G#5', 1],
  ['r', 1], ['G5', 0.5], ['E5', 0.5], ['G5', 1], ['F#5', 1],
  ['r', 1], ['F5', 0.5], ['D5', 0.5], ['F5', 1], ['E5', 1],
  ['r', 1], ['E5', 0.5], ['B5', 0.5], ['A5', 2],
  ['r', 2], ['B5', 0.5], ['G#5', 0.5], ['E5', 0.5], ['D5', 0.5],
  ['A4 C5 E5', 1], ['r', 3],
]

const sugarPhraseLeft: Step[] = [
  ...pizz('Am', 4), ...pizz('Am', 2), ...pizz('Am7', 2), ...pizz('D7', 2), ...pizz('Dm', 2), ...pizz('E7', 4),
]

const sugarLeft: Step[] = [
  ...pizz('Am', 4), ...pizz('Am', 4),
  ...sugarPhraseLeft,
  ...pizz('Am', 4), ...pizz('Dm', 2), ...pizz('Am', 2), ...pizz('B7', 4), ...pizz('E', 4),
  ...sugarPhraseLeft,
  ...pizz('B7', 4), ...pizz('Em', 4), ...pizz('Dm', 4), ...pizz('E7', 2), ...pizz('Am', 2),
  ...pizz('E7', 4),
  ['A2 C3 E3', 1, undefined, 'Am', 0.5], ['r', 3],
]

export const sugarPlumFairy: Song = parseSong({
  id: 'starter-sugar-plum-fairy',
  title: 'Dance of the Sugar Plum Fairy',
  artist: 'Pyotr Ilyich Tchaikovsky',
  key: 'Am',
  bpm: SUGAR_BPM,
  timeSignature: [4, 4],
  notes: [...voice(sugarRight, 'right', SUGAR_BPM), ...voice(sugarLeft, 'left', SUGAR_BPM)],
})

// ---------------------------------------------------------------------------
// 24. Waltz of the Flowers: Tchaikovsky, The Nutcracker (1892), in Fantasia.
//     Moved from D to C: the horn melody (8 bars), the sweeping string tune
//     (16 bars, its trills written out as plain notes) and a 4-bar close.

const FLOWERS_BPM = 120

const flowersHorn: Step[] = [
  ['G4', 1], ['C5', 1], ['E5', 1], ['F5', 3], ['E5', 6],
  ['G4', 1], ['C5', 1], ['E5', 1], ['F5', 1], ['E5', 1.5], ['D5', 0.5], ['G5', 2], ['C5', 1],
  ['r', 1], ['G4', 0.5], ['A4', 0.5], ['B4', 0.5], ['C5', 0.5],
]

const flowersStrings: Step[] = [
  ['E5', 2], ['B4', 1], ['D5', 2], ['A4', 1], ['C5', 2], ['F4', 1], ['B5', 1], ['Bb5', 1], ['B5', 1],
  ['F5', 2], ['C5', 1], ['E5', 2], ['B4', 1], ['D5', 2], ['G4', 1], ['C6', 1], ['B5', 1], ['C6', 1],
  ['E5', 2], ['B4', 1], ['D5', 2], ['A4', 1], ['C5', 2], ['F4', 1], ['B5', 1], ['Bb5', 1], ['B5', 1],
  ['F5', 2], ['C5', 1], ['F5', 2], ['C#5', 1], ['F5', 2], ['D5', 1], ['G5', 3],
]

const flowersRight: Step[] = [
  ...flowersHorn,
  ...flowersStrings,
  ['G4', 1], ['C5', 1], ['E5', 1], ['F5', 1], ['E5', 1.5], ['D5', 0.5], ['G5', 2], ['B4', 1], ['C5', 3],
]

const flowersLeft: Step[] = [
  ...waltzBars(['C', 'F/C', 'C', 'C', 'C', 'G7', 'C', 'G7']),
  ...waltzBars(['Em', 'Dm', 'F', 'G7', 'F', 'Em', 'G7', 'C']),
  ...waltzBars(['Em', 'Dm', 'F', 'G7', 'F', 'F+', 'Dm', 'G7']),
  ...waltzBars(['C', 'G7', 'G7']),
  ...disneyEnd('C', 3),
]

export const waltzOfTheFlowers: Song = parseSong({
  id: 'starter-waltz-of-the-flowers',
  title: 'Waltz of the Flowers (Theme)',
  artist: 'Pyotr Ilyich Tchaikovsky',
  key: 'C',
  bpm: FLOWERS_BPM,
  timeSignature: [3, 4],
  notes: [...voice(flowersRight, 'right', FLOWERS_BPM), ...voice(flowersLeft, 'left', FLOWERS_BPM)],
})

// ---------------------------------------------------------------------------
// 25. Ave Maria: Franz Schubert, "Ellens dritter Gesang" (1825), the closing
//     piece of Fantasia. Moved from B-flat to C, with each bar of the song as two
//     bars here and the ornaments smoothed into eighth notes. The left hand turns
//     Schubert's harp-like triplets into a broken chord in quarter notes.

const AVE_BPM = 68

type AveChord =
  | 'C' | 'C/G' | 'G' | 'G7' | 'Am' | 'Am/C' | 'B7' | 'G#dim7' | 'A7' | 'D7' | 'Dm' | 'E7' | 'F#dim7'

const AVE_SHAPES: Readonly<Record<AveChord, [bass: string, middle: string, top: string]>> = {
  C: ['C3', 'E3', 'G3'],
  'C/G': ['G2', 'C3', 'E3'],
  G: ['G2', 'B2', 'D3'],
  G7: ['G2', 'B2', 'F3'],
  Am: ['A2', 'C3', 'E3'],
  'Am/C': ['C3', 'E3', 'A3'],
  B7: ['B2', 'D#3', 'A3'],
  'G#dim7': ['G#2', 'B2', 'F3'],
  A7: ['A2', 'C#3', 'G3'],
  D7: ['D2', 'C3', 'F#3'],
  Dm: ['D3', 'F3', 'A3'],
  E7: ['E2', 'D3', 'G#3'],
  'F#dim7': ['F#2', 'C3', 'D#3'],
}

/** Broken chord in quarters with the bass held: bass, top, middle, top (or bass, top). */
const harp = (chord: AveChord, beats: 2 | 4 = 4): Step[] => {
  const [bass, middle, top] = AVE_SHAPES[chord]
  return beats === 4
    ? [[bass, 1, undefined, chord, 4], [top, 1], [middle, 1], [top, 1]]
    : [[bass, 1, undefined, chord, 2], [top, 1]]
}

const aveOpening: Step[] = [['C5', 3], ['B4', 0.5], ['C5', 0.5], ['E5', 3.5], ['D5', 0.5]]

const aveRight: Step[] = [
  ...aveOpening,
  ['C5', 2], ['r', 2], ['D5', 2], ['C5', 0.5], ['B4', 0.5], ['A4', 0.5], ['B4', 0.5],
  ['C5', 2], ['r', 1], ['E5', 1], ['E5', 1.5], ['D5', 0.5], ['B4', 0.5], ['A4', 0.5], ['E5', 0.5], ['F#5', 0.5],
  ['E5', 2], ['D#5', 1.5], ['B4', 0.5], ['D5', 1.5], ['C5', 0.5], ['B4', 0.5], ['D5', 0.5], ['F5', 0.5], ['D5', 0.5],
  ['C5', 3], ['E5', 0.5], ['D5', 0.5], ['D5', 1.5], ['B4', 0.5], ['A4', 0.5], ['C#5', 0.5], ['E5', 0.5], ['C#5', 0.5],
  ['D5', 2], ['B4', 0.5], ['C5', 0.5], ['B4', 0.5], ['A4', 0.5], ['G4', 2], ['r', 1], ['G4', 1],
  ['D5', 1.5], ['D5', 0.5], ['D5', 0.5], ['C#5', 0.5], ['D5', 0.5], ['E5', 0.5], ['D5', 1], ['C5', 1], ['r', 1], ['C5', 1],
  ['D5', 1.5], ['D5', 0.5], ['D5', 0.5], ['C#5', 0.5], ['F5', 0.5], ['E5', 0.5], ['C5', 2], ['r', 1], ['C5', 1],
  ['D5', 1.5], ['D5', 0.5], ['E5', 1], ['D5', 0.5], ['E5', 0.5], ['F5', 1], ['F5', 1], ['r', 1.5], ['A4', 0.5],
  ['D5', 1.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5], ['C5', 0.5], ['D#5', 0.5], ['D5', 3], ['r', 1],
  ...aveOpening,
  ['C5', 8],
]

const aveLeft: Step[] = [
  ...harp('C'), ...harp('C/G', 2), ...harp('G7', 2), ...harp('Am'), ...harp('G7'),
  ...harp('C'), ...harp('Am/C'), ...harp('B7'), ...harp('G#dim7'),
  ...harp('Am'), ...harp('A7'), ...harp('D7'), ...harp('G'),
  ...harp('G7'), ...harp('C/G'), ...harp('G7'), ...harp('Am'),
  ...harp('G', 2), ...harp('E7', 2), ...harp('Dm'), ...harp('Dm', 2), ...harp('F#dim7', 2), ...harp('G7'),
  ...harp('C'), ...harp('C/G', 2), ...harp('G7', 2), ...harp('C'),
  ['C3 E3 G3', 4, undefined, 'C'],
]

export const aveMaria: Song = parseSong({
  id: 'starter-ave-maria',
  title: 'Ave Maria (Theme)',
  artist: 'Franz Schubert',
  key: 'C',
  bpm: AVE_BPM,
  timeSignature: [4, 4],
  notes: [...voice(aveRight, 'right', AVE_BPM), ...voice(aveLeft, 'left', AVE_BPM)],
})

// ---------------------------------------------------------------------------
// 26. The Sorcerer's Apprentice: Paul Dukas (1897), the bassoon theme Mickey
//     sweeps to in Fantasia. Moved from F minor to A minor, 3/8: Song.bpm counts
//     eighth notes, as in Für Elise. Short, detached notes; the left hand plays
//     in the right hand's gaps, and takes over for the two-bar scale down.

const SORCERER_BPM = 116

/** Detached eighth notes; 'r' is an eighth rest. */
const staccato = (...pitches: string[]): Step[] =>
  pitches.map((p): Step => (p === 'r' ? ['r', 1] : [p, 1, undefined, undefined, 0.6]))

const sorcererRight: Step[] = [
  ...staccato(
    'A4', 'r', 'r', 'E5', 'r', 'r', 'E4', 'F#4', 'G#4',
    'A4', 'r', 'C5', 'A4', 'r', 'C5', 'B4', 'A4', 'G#4',
    'A4', 'r', 'C5', 'A4', 'r', 'C5', 'B4', 'A4', 'G#4',
    'A4', 'r', 'C5', 'A4', 'C5', 'B4', 'A4', 'B4', 'C5',
    'B4', 'D5', 'C5', 'B4', 'r', 'D#5', 'A4', 'r', 'C5',
    'B4', 'D5', 'C5', 'B4', 'r', 'D#5', 'A4', 'r', 'C5',
    'B4', 'C5', 'D5', 'E5', 'E5', 'E5', 'E5', 'E5', 'E5',
    'E5', 'D5', 'C5', 'B4', 'D5', 'C5', 'B4', 'A4', 'G4',
    'G4', 'F#4', 'E4', 'r', 'r', 'r', 'r', 'r', 'r',
    'E4', 'r', 'r', 'D#5', 'r', 'r', 'E5', 'r', 'r',
  ),
  ['A4', 2], ['r', 1],
]

/** One 3/8 bar: bass with the right hand, the chord in its gap, then a rest. */
const apprentice = (chord: DisneyChord): Step[] => {
  const [bass, upper] = DISNEY_SHAPES[chord]
  return [[bass, 1, undefined, chord, 0.6], [upper, 1, undefined, undefined, 0.6], ['r', 1]]
}

const sorcererLeft: Step[] = [
  ...(['Am', 'E', 'E', 'Am', 'Am', 'E', 'Am', 'Am', 'E', 'Am', 'Am', 'Am'] as const).flatMap(apprentice),
  ...(['E7', 'B7', 'Am', 'E7', 'B7', 'Am', 'E7', 'Am', 'E', 'Am', 'E7', 'G', 'Em'] as const).flatMap(apprentice),
  ...staccato('D4', 'C4', 'B3', 'A3', 'G3', 'F#3'),
  ...(['E', 'B7', 'E'] as const).flatMap(apprentice),
  ['A2 C3 E3', 2, undefined, 'Am'], ['r', 1],
]

export const sorcerersApprentice: Song = parseSong({
  id: 'starter-sorcerers-apprentice',
  title: 'The Sorcerer’s Apprentice (Main Theme)',
  artist: 'Paul Dukas',
  key: 'Am',
  bpm: SORCERER_BPM,
  timeSignature: [3, 8],
  notes: [
    ...voice(sorcererRight, 'right', SORCERER_BPM),
    ...voice(sorcererLeft, 'left', SORCERER_BPM),
  ],
})

// ---------------------------------------------------------------------------
// Pop practice grooves (27–29): original drills written for this app, one
// progression each, looped so the pattern sinks in. Chord badges sit on every
// change; the Anthem's opening stabs carry their counts as lyrics.

// ---------------------------------------------------------------------------
// 27. 4-Chord Pop Anthem Groove: C–G–Am–F. Both hands work the 3 + 3 + 2
//     syncopation (beats 1, the "and" of 2, and 4): chord stabs, a hook over a
//     syncopated bass, the stabs again with the bass, and the hook to finish.

const ANTHEM_BPM = 118

type AnthemChord = 'C' | 'G' | 'Am' | 'F'
const ANTHEM_LOOP: readonly AnthemChord[] = ['C', 'G', 'Am', 'F']
const ANTHEM_SHAPES: Readonly<Record<AnthemChord, [stab: string, root: string, fifth: string]>> = {
  C: ['E4 G4 C5', 'C3', 'G2'],
  G: ['D4 G4 B4', 'G2', 'D3'],
  Am: ['E4 A4 C5', 'A2', 'E3'],
  F: ['F4 A4 C5', 'F2', 'C3'],
}

/** Right-hand chord on 1, the "and" of 2, and 4. */
const anthemStabs = (chord: AnthemChord): Step[] => {
  const [stab] = ANTHEM_SHAPES[chord]
  return [[stab, 1.5, '1'], [stab, 1.5, '2&'], [stab, 1, '4']]
}
/** Left-hand root on 1 and the "and" of 2, fifth on 4. */
const anthemBass = (chord: AnthemChord): Step[] => {
  const [, root, fifth] = ANTHEM_SHAPES[chord]
  return [[root, 1.5, undefined, chord], [root, 1.5], [fifth, 1]]
}

const anthemHook: Step[] = [
  ['E5', 1], ['E5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 1],
  ['D5', 1.5], ['B4', 1.5], ['G4', 1],
  ['C5', 1], ['C5', 0.5], ['E5', 1], ['C5', 0.5], ['B4', 1],
  ['A4', 1.5], ['C5', 1.5], ['A4', 1],
  ['E5', 1], ['E5', 0.5], ['G5', 1], ['A5', 0.5], ['G5', 1],
  ['D5', 1.5], ['G5', 1.5], ['F5', 1],
  ['E5', 1], ['E5', 0.5], ['C5', 1], ['B4', 0.5], ['A4', 1],
  ['A4', 1.5], ['B4', 1.5], ['C5', 1],
]

const anthemRight: Step[] = [
  ...ANTHEM_LOOP.flatMap(anthemStabs), ...anthemHook,
  ...ANTHEM_LOOP.flatMap(anthemStabs), ...anthemHook,
  ['E4 G4 C5', 4],
]

const anthemLeft: Step[] = [
  ...ANTHEM_LOOP.map((chord): Step => [ANTHEM_SHAPES[chord][1], 4, undefined, chord]),
  ...ANTHEM_LOOP.flatMap(anthemBass), ...ANTHEM_LOOP.flatMap(anthemBass),
  ...ANTHEM_LOOP.flatMap(anthemBass),
  ...ANTHEM_LOOP.flatMap(anthemBass), ...ANTHEM_LOOP.flatMap(anthemBass),
  ['C3 G3', 4, undefined, 'C'],
]

export const popAnthemGroove: Song = parseSong({
  id: 'starter-pop-anthem-groove',
  title: '4-Chord Pop Anthem Groove',
  artist: 'Piano Web Original',
  key: 'C',
  bpm: ANTHEM_BPM,
  timeSignature: [4, 4],
  notes: [...voice(anthemRight, 'right', ANTHEM_BPM), ...voice(anthemLeft, 'left', ANTHEM_BPM)],
})

// ---------------------------------------------------------------------------
// 28. Emotional Piano Ballad: Am–F–C–G. The left hand rolls a broken chord in
//     eighths (root held, then fifth and octave); it plays one round alone, then
//     the right hand sings a slow melody over four more.

const BALLAD_BPM = 76

type BalladChord = 'Am' | 'F' | 'C' | 'G'
const BALLAD_LOOP: readonly BalladChord[] = ['Am', 'F', 'C', 'G']
const BALLAD_SHAPES: Readonly<Record<BalladChord, [root: string, fifth: string, upper: string]>> = {
  Am: ['A2', 'E3', 'A3'],
  F: ['F2', 'C3', 'F3'],
  C: ['C3', 'G3', 'E3'],
  G: ['G2', 'D3', 'G3'],
}

/** One bar of eighths: root (held), then fifth and upper note back and forth. */
const balladArpeggio = (chord: BalladChord): Step[] => {
  const [root, fifth, upper] = BALLAD_SHAPES[chord]
  return [
    [root, 0.5, undefined, chord, 4], [fifth, 0.5], [upper, 0.5], [fifth, 0.5],
    [upper, 0.5], [fifth, 0.5], [upper, 0.5], [fifth, 0.5],
  ]
}

const balladRight: Step[] = [
  ['r', 16],
  ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['B4', 1], ['A4', 2], ['C5', 1], ['A4', 1],
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
  ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['E5', 1], ['F5', 2], ['E5', 1], ['C5', 1],
  ['E5', 1.5], ['D5', 0.5], ['C5', 1], ['G4', 1], ['B4', 2], ['D5', 2],
  ['A5', 1.5], ['G5', 0.5], ['E5', 1], ['C5', 1], ['F5', 1.5], ['E5', 0.5], ['C5', 1], ['A4', 1],
  ['G5', 1.5], ['E5', 0.5], ['C5', 1], ['E5', 1], ['D5', 3], ['B4', 1],
  ['C5', 1.5], ['B4', 0.5], ['A4', 1], ['E5', 1], ['F5', 1.5], ['E5', 0.5], ['C5', 1], ['A4', 1],
  ['G4', 1.5], ['C5', 0.5], ['E5', 1], ['D5', 1], ['D5', 2], ['B4', 2],
  ['A4', 4],
]

const balladLeft: Step[] = [
  ...BALLAD_LOOP.flatMap(balladArpeggio), ...BALLAD_LOOP.flatMap(balladArpeggio),
  ...BALLAD_LOOP.flatMap(balladArpeggio), ...BALLAD_LOOP.flatMap(balladArpeggio),
  ...BALLAD_LOOP.flatMap(balladArpeggio),
  ['A2 E3 A3', 4, undefined, 'Am'],
]

export const pianoBallad: Song = parseSong({
  id: 'starter-piano-ballad',
  title: 'Emotional Piano Ballad',
  artist: 'Piano Web Original',
  key: 'Am',
  bpm: BALLAD_BPM,
  timeSignature: [4, 4],
  notes: [...voice(balladRight, 'right', BALLAD_BPM), ...voice(balladLeft, 'left', BALLAD_BPM)],
})

// ---------------------------------------------------------------------------
// 29. Upbeat Synth-Pop Hook: C–Am–Dm–G. Four-on-the-floor roots in the left
//     hand; the right hand opens with off-beat stabs, then plays a two-bar hook
//     with a skipped beat ("da-da . da-da-da-daa"), and a higher answer.

const SYNTH_BPM = 124

type SynthChord = 'C' | 'Am' | 'Dm' | 'G'
const SYNTH_LOOP: readonly SynthChord[] = ['C', 'Am', 'Dm', 'G']
const SYNTH_SHAPES: Readonly<Record<SynthChord, [root: string, stab: string]>> = {
  C: ['C3', 'E4 G4'],
  Am: ['A2', 'E4 A4'],
  Dm: ['D3', 'F4 A4'],
  G: ['G2', 'D4 G4'],
}

/** A root on every beat, slightly short so each one pulses. */
const synthPulse = (chord: SynthChord): Step[] => {
  const [root] = SYNTH_SHAPES[chord]
  return [
    [root, 1, undefined, chord, 0.8], [root, 1, undefined, undefined, 0.8],
    [root, 1, undefined, undefined, 0.8], [root, 1, undefined, undefined, 0.8],
  ]
}
/** Right-hand two-note stabs on the "and" of every beat. */
const synthOffbeats = (chord: SynthChord): Step[] => {
  const [, stab] = SYNTH_SHAPES[chord]
  return Array.from({ length: 4 }, (): Step[] => [['r', 0.5], [stab, 0.5]]).flat()
}

/** One hook bar: two eighths, an eighth rest, three eighths and a quarter. */
const hookBar = (a: string, b: string, c: string, d: string, e: string, end: string): Step[] => [
  [a, 0.5], [b, 0.5], ['r', 0.5], [c, 0.5], [d, 0.5], [e, 0.5], [end, 1],
]

const synthHook: Step[] = [
  ...hookBar('G5', 'E5', 'G5', 'A5', 'G5', 'E5'),
  ...hookBar('C5', 'E5', 'E5', 'D5', 'C5', 'A4'),
  ...hookBar('D5', 'F5', 'F5', 'A5', 'F5', 'D5'),
  ...hookBar('B4', 'D5', 'G5', 'F5', 'D5', 'B4'),
]
const synthAnswer = (end: string): Step[] => [
  ...hookBar('E5', 'G5', 'C6', 'B5', 'G5', 'E5'),
  ...hookBar('E5', 'A5', 'A5', 'G5', 'E5', 'C5'),
  ...hookBar('F5', 'A5', 'A5', 'C6', 'A5', 'F5'),
  ...hookBar('D5', 'G5', 'B5', 'A5', 'G5', end),
]

const synthRight: Step[] = [
  ...SYNTH_LOOP.flatMap(synthOffbeats),
  ...synthHook, ...synthHook,
  ...synthAnswer('D5'), ...synthAnswer('F5'),
  ['C5 E5 G5', 4],
]

const synthLeft: Step[] = [
  ...Array.from({ length: 5 }, () => SYNTH_LOOP.flatMap(synthPulse)).flat(),
  ['C3 G3', 4, undefined, 'C'],
]

export const synthPopHook: Song = parseSong({
  id: 'starter-synth-pop-hook',
  title: 'Upbeat Synth-Pop Hook',
  artist: 'Piano Web Original',
  key: 'C',
  bpm: SYNTH_BPM,
  timeSignature: [4, 4],
  notes: [...voice(synthRight, 'right', SYNTH_BPM), ...voice(synthLeft, 'left', SYNTH_BPM)],
})

/**
 * Library order: beginner pieces, classical, the Disney classical themes, pop,
 * warm-ups, then the holiday songs.
 */
export const starterSongs: readonly Song[] = [
  odeToJoy,
  twinkleTwinkle,
  saints,
  amazingGrace,
  furElise,
  canonInD,
  sleepingBeautyWaltz,
  sugarPlumFairy,
  waltzOfTheFlowers,
  aveMaria,
  sorcerersApprentice,
  openRoad,
  paperLanterns,
  popAnthemGroove,
  pianoBallad,
  synthPopHook,
  warmUp,
  handsTogether,
  jingleBells,
  weWishYou,
  silentNight,
  deckTheHalls,
  joyToTheWorld,
  oChristmasTree,
  awayInAManger,
  firstNoel,
  goodKingWenceslas,
  carolOfTheBells,
  auldLangSyne,
]
