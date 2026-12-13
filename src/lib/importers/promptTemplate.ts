import type { Song } from '../../types/song'

/**
 * Example playsheet shown in the AI prompt. Typed as the unified `Song` (minus the
 * fields the app fills in), so the prompt can never drift from the schema: change
 * `Song` and this stops compiling. `parseSong()` accepts it unchanged.
 */
const EXAMPLE: Omit<Song, 'id' | 'musicXml'> = {
  title: 'Twinkle, Twinkle, Little Star',
  artist: 'Traditional',
  key: 'C',
  bpm: 100,
  timeSignature: [4, 4],
  notes: [
    { pitch: 'C4', midi: 60, startTime: 0, duration: 0.55, hand: 'right', lyric: 'Twin-' },
    { pitch: 'C3', midi: 48, startTime: 0, duration: 1.15, hand: 'left', chord: 'C' },
    { pitch: 'C4', midi: 60, startTime: 0.6, duration: 0.55, hand: 'right', lyric: 'kle,' },
    { pitch: 'G4', midi: 67, startTime: 1.2, duration: 0.55, hand: 'right', lyric: 'twin-' },
    { pitch: 'E3', midi: 52, startTime: 1.2, duration: 1.15, hand: 'left' },
    { pitch: 'G4', midi: 67, startTime: 1.8, duration: 0.55, hand: 'right', lyric: 'kle,' },
    { pitch: 'A4', midi: 69, startTime: 2.4, duration: 0.55, hand: 'right', lyric: 'lit-' },
    { pitch: 'F3', midi: 53, startTime: 2.4, duration: 1.15, hand: 'left', chord: 'F' },
    { pitch: 'A4', midi: 69, startTime: 3.0, duration: 0.55, hand: 'right', lyric: 'tle' },
    { pitch: 'G4', midi: 67, startTime: 3.6, duration: 1.15, hand: 'right', lyric: 'star,' },
    { pitch: 'C3', midi: 48, startTime: 3.6, duration: 1.15, hand: 'left', chord: 'C' },
  ],
}

/** JSON with one note object per line, the way a person would write it. */
function formatExample(): string {
  const value = (v: unknown) =>
    Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v)
  const fields = (o: object) =>
    Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${value(v)}`)
  const { notes, ...head } = EXAMPLE
  const top = fields(head).map((f) => `  ${f}`)
  const lines = notes.map((n) => `    { ${fields(n).join(', ')} }`)
  return `{\n${top.join(',\n')},\n  "notes": [\n${lines.join(',\n')}\n  ]\n}`
}

export const PROMPT_EXAMPLE_JSON = formatExample()

/**
 * The "Copy Prompt Template" text: describes the app's exact `Song` schema so any
 * AI chat can write a playsheet that pastes straight into Add Song.
 */
export function promptTemplate(songName: string): string {
  const song = songName.trim() || '[SONG TITLE] by [ARTIST]'
  return `Write "${song}" as a piano playsheet for a 61-key keyboard (C2 to C7, MIDI 36 to 96). Reply with one JSON object in exactly the format below.

Song fields:
- "title" (string), "artist" (string).
- "key" (string): the key you arranged it in, e.g. "C", "Am", "F#m", "Bb". Prefer C major ("C") or A minor ("Am").
- "bpm" (number): beats per minute.
- "timeSignature" ([number, number]): [beats per bar, beat unit], e.g. [4, 4], [3, 4], [6, 8].
- "notes" (array): every note of both hands, sorted by "startTime".
- Leave out "id" and "musicXml": the app adds them.

Note fields:
- "pitch" (string): scientific pitch notation, e.g. "C4" (middle C), "F#3", "Bb4". Must be between "C2" and "C7".
- "midi" (integer): the MIDI number of that pitch (C2 = 36, C4 = 60, C7 = 96). It must match "pitch".
- "startTime" (number): seconds from the start of the song. One beat lasts 60 / bpm seconds.
- "duration" (number): length in seconds, greater than 0.
- "hand" ("left" or "right"): right hand plays the melody, mostly C4 to C6; left hand plays bass notes or simple chords, C2 to B3.
- "lyric" (string, optional): the syllable sung on that right-hand note. End a syllable with "-" when the word continues ("Twin-", "kle").
- "chord" (string, optional): a chord symbol ("C", "Am", "G7", "F/C") on the first left-hand note where the harmony changes.
- Notes played together are separate note objects with the same "startTime".

Reply with the JSON only: no explanation and no code fences.

Format:
${PROMPT_EXAMPLE_JSON}`
}
