import type { Hand, Song, SongNote } from '../types/song'
import { keyFifths, parseChord, parseKey, secondsPerQuarter } from './theory'

/**
 * Generate MusicXML (partwise 3.1) from the unified note array, so songs that came
 * from MIDI or JSON also show real notation in the Sheet Music view.
 *
 * - Grand staff: right hand on the treble staff, left hand on the bass staff.
 * - Rhythm is quantized to a 16th-note grid. Within one hand, notes that start
 *   together become a chord; a note held past the next onset is shortened there.
 * - Notes crossing a barline (or a chord change) are split and tied.
 * - Chord symbols become <harmony>, lyrics become <lyric> with proper syllabics.
 * - Noteheads carry the hand colors so the staff matches the keys and falling notes.
 */

const DIV = 4 // divisions per quarter note: a 16th-note grid

interface Options {
  /** CSS hex colors for noteheads, e.g. { left: '#64d2ff', right: '#ff9f0a' }. */
  handColors?: Partial<Record<Hand, string>>
}

interface Segment {
  start: number
  len: number
  /** null for a rest */
  midis: number[] | null
  tieStart: boolean
  tieStop: boolean
  lyric?: { text: string; syllabic: string }
  harmony?: string
}

const DURATIONS: ReadonlyArray<[ticks: number, type: string, dots: number]> = [
  [24, 'whole', 1],
  [16, 'whole', 0],
  [12, 'half', 1],
  [8, 'half', 0],
  [6, 'quarter', 1],
  [4, 'quarter', 0],
  [3, 'eighth', 1],
  [2, 'eighth', 0],
  [1, '16th', 0],
]

const SHARP_SPELL: ReadonlyArray<[string, number]> = [
  ['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0],
  ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0],
]
const FLAT_SPELL: ReadonlyArray<[string, number]> = [
  ['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0],
  ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0],
]

const KIND: Record<string, string> = {
  '': 'major',
  maj: 'major',
  M: 'major',
  m: 'minor',
  min: 'minor',
  '-': 'minor',
  '7': 'dominant',
  maj7: 'major-seventh',
  M7: 'major-seventh',
  m7: 'minor-seventh',
  min7: 'minor-seventh',
  dim: 'diminished',
  dim7: 'diminished-seventh',
  m7b5: 'half-diminished',
  aug: 'augmented',
  '+': 'augmented',
  sus: 'suspended-fourth',
  sus4: 'suspended-fourth',
  sus2: 'suspended-second',
  '6': 'major-sixth',
  m6: 'minor-sixth',
  '9': 'dominant-ninth',
  maj9: 'major-ninth',
  m9: 'minor-ninth',
}

export function songToMusicXml(song: Song, options: Options = {}): string {
  const tickSec = secondsPerQuarter(song) / DIV
  const [beats, beatType] = song.timeSignature
  const measureTicks = Math.max(1, Math.round((beats * DIV * 4) / beatType))
  const toTick = (s: number) => Math.max(0, Math.round(s / tickSec))

  const lastTick = song.notes.reduce((m, n) => Math.max(m, toTick(n.startTime + n.duration)), 1)
  const measures = Math.max(1, Math.ceil(lastTick / measureTicks))
  const totalTicks = measures * measureTicks

  // Chord symbols live on the treble staff, at their own onsets.
  const harmonies = new Map<number, string>()
  for (const n of song.notes) if (n.chord && parseChord(n.chord)) harmonies.set(toTick(n.startTime), n.chord)

  const staffSegments = (hand: Hand): Segment[] => {
    const splits = new Set<number>()
    for (let m = 0; m <= measures; m++) splits.add(m * measureTicks)
    if (hand === 'right') for (const t of harmonies.keys()) splits.add(t)
    const raw = buildEvents(song.notes.filter((n) => n.hand === hand), toTick, totalTicks)
    return splitSegments(raw, [...splits].sort((a, b) => a - b), hand === 'right' ? harmonies : null)
  }

  const fifths = keyFifths(song.key)
  const spell = fifths < 0 ? FLAT_SPELL : SHARP_SPELL
  const staves: Array<[Hand, number, Segment[]]> = [
    ['right', 1, staffSegments('right')],
    ['left', 2, staffSegments('left')],
  ]

  const out: string[] = []
  out.push('<?xml version="1.0" encoding="UTF-8"?>')
  out.push('<score-partwise version="3.1">')
  out.push(`<work><work-title>${esc(song.title)}</work-title></work>`)
  out.push(
    `<identification><creator type="composer">${esc(song.artist)}</creator></identification>`,
  )
  out.push('<part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>')
  out.push('<part id="P1">')

  const beatUnit = beatType === 8 ? 'eighth' : beatType === 2 ? 'half' : 'quarter'

  for (let m = 0; m < measures; m++) {
    const mStart = m * measureTicks
    const mEnd = mStart + measureTicks
    out.push(`<measure number="${m + 1}">`)
    if (m === 0) {
      const mode = parseKey(song.key).minor ? 'minor' : 'major'
      out.push(
        `<attributes><divisions>${DIV}</divisions>` +
          `<key><fifths>${fifths}</fifths><mode>${mode}</mode></key>` +
          `<time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time>` +
          '<staves>2</staves>' +
          '<clef number="1"><sign>G</sign><line>2</line></clef>' +
          '<clef number="2"><sign>F</sign><line>4</line></clef></attributes>',
      )
      out.push(
        '<direction placement="above"><direction-type><metronome>' +
          `<beat-unit>${beatUnit}</beat-unit><per-minute>${Math.round(song.bpm)}</per-minute>` +
          `</metronome></direction-type><staff>1</staff><sound tempo="${Math.round(
            (song.bpm * 4) / beatType,
          )}"/></direction>`,
      )
    }

    staves.forEach(([hand, staff, segs], si) => {
      if (si > 0) out.push(`<backup><duration>${measureTicks}</duration></backup>`)
      const inMeasure = segs.filter((s) => s.start >= mStart && s.start < mEnd)
      const voice = staff === 1 ? 1 : 5
      const color = options.handColors?.[hand]
      if (inMeasure.length === 1 && !inMeasure[0].midis && !inMeasure[0].harmony) {
        out.push(
          `<note><rest measure="yes"/><duration>${measureTicks}</duration>` +
            `<voice>${voice}</voice><staff>${staff}</staff></note>`,
        )
        return
      }
      for (const seg of inMeasure) {
        if (seg.harmony) out.push(harmonyXml(seg.harmony))
        out.push(...noteXml(seg, voice, staff, spell, color))
      }
    })

    if (m === measures - 1) {
      out.push('<barline location="right"><bar-style>light-heavy</bar-style></barline>')
    }
    out.push('</measure>')
  }

  out.push('</part>')
  out.push('</score-partwise>')
  return out.join('\n')
}

/** One hand's notes -> non-overlapping note/rest events covering [0, total). */
function buildEvents(notes: SongNote[], toTick: (s: number) => number, total: number): Segment[] {
  const groups = new Map<number, { end: number; midis: Set<number>; lyric?: string }>()
  for (const n of notes) {
    const start = toTick(n.startTime)
    const end = Math.max(start + 1, toTick(n.startTime + n.duration))
    const g = groups.get(start)
    if (g) {
      g.end = Math.max(g.end, end)
      g.midis.add(n.midi)
      g.lyric ??= n.lyric
    } else {
      groups.set(start, { end, midis: new Set([n.midi]), lyric: n.lyric })
    }
  }
  const starts = [...groups.keys()].sort((a, b) => a - b)

  const events: Segment[] = []
  let cursor = 0
  let continuing = false
  starts.forEach((start, i) => {
    const g = groups.get(start)!
    const next = starts[i + 1] ?? total
    let end = Math.min(g.end, next, total)
    // Performed (slightly detached) notes leave tiny gaps; notate them legato
    // instead of as a dotted note plus a 16th rest.
    if (next - end <= Math.max(1, Math.round((end - start) * 0.15))) end = next
    if (start > cursor) events.push(rest(cursor, start - cursor))
    let lyric: Segment['lyric']
    if (g.lyric?.trim()) {
      const text = g.lyric.trim()
      const hyphen = text.endsWith('-')
      const syllabic = continuing ? (hyphen ? 'middle' : 'end') : hyphen ? 'begin' : 'single'
      continuing = hyphen
      lyric = { text: hyphen ? text.slice(0, -1) : text, syllabic }
    }
    events.push({
      start,
      len: end - start,
      midis: [...g.midis].sort((a, b) => a - b),
      tieStart: false,
      tieStop: false,
      lyric,
    })
    cursor = end
  })
  if (cursor < total) events.push(rest(cursor, total - cursor))
  return events
}

function rest(start: number, len: number): Segment {
  return { start, len, midis: null, tieStart: false, tieStop: false }
}

/** Split at barlines / chord changes, then into notatable lengths, tying notes. */
function splitSegments(
  events: Segment[],
  splits: number[],
  harmonies: Map<number, string> | null,
): Segment[] {
  const out: Segment[] = []
  for (const ev of events) {
    const end = ev.start + ev.len
    const cuts = [ev.start, ...splits.filter((s) => s > ev.start && s < end), end]
    const pieces: Segment[] = []
    for (let i = 0; i < cuts.length - 1; i++) {
      let pos = cuts[i]
      let left = cuts[i + 1] - cuts[i]
      while (left > 0) {
        const [d] = DURATIONS.find(([t]) => t <= left)!
        pieces.push({ ...ev, start: pos, len: d, lyric: undefined, harmony: undefined })
        pos += d
        left -= d
      }
    }
    pieces.forEach((p, i) => {
      if (i === 0) p.lyric = ev.lyric
      if (ev.midis) {
        p.tieStop = i > 0
        p.tieStart = i < pieces.length - 1
      }
      p.harmony = harmonies?.get(p.start)
    })
    out.push(...pieces)
  }
  return out
}

function noteXml(
  seg: Segment,
  voice: number,
  staff: number,
  spell: ReadonlyArray<[string, number]>,
  color: string | undefined,
): string[] {
  const [, type, dots] = DURATIONS.find(([t]) => t === seg.len) ?? [seg.len, 'quarter', 0]
  const dotXml = '<dot/>'.repeat(dots)
  if (!seg.midis) {
    return [
      `<note><rest/><duration>${seg.len}</duration><voice>${voice}</voice>` +
        `<type>${type}</type>${dotXml}<staff>${staff}</staff></note>`,
    ]
  }
  return seg.midis.map((midi, i) => {
    const pc = ((midi % 12) + 12) % 12
    const [step, alter] = spell[pc]
    let octave = Math.floor(midi / 12) - 1
    if (step === 'C' && alter === -1) octave += 1 // Cb belongs to the octave above
    const ties =
      (seg.tieStop ? '<tie type="stop"/>' : '') + (seg.tieStart ? '<tie type="start"/>' : '')
    const tied =
      seg.tieStop || seg.tieStart
        ? '<notations>' +
          (seg.tieStop ? '<tied type="stop"/>' : '') +
          (seg.tieStart ? '<tied type="start"/>' : '') +
          '</notations>'
        : ''
    const lyric =
      i === 0 && seg.lyric
        ? `<lyric number="1"><syllabic>${seg.lyric.syllabic}</syllabic>` +
          `<text>${esc(seg.lyric.text)}</text></lyric>`
        : ''
    return (
      '<note>' +
      (i > 0 ? '<chord/>' : '') +
      `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}` +
      `<octave>${octave}</octave></pitch>` +
      `<duration>${seg.len}</duration>${ties}<voice>${voice}</voice>` +
      `<type>${type}</type>${dotXml}` +
      (color ? `<notehead color="${color}">normal</notehead>` : '') +
      `<staff>${staff}</staff>${tied}${lyric}</note>`
    )
  })
}

function harmonyXml(symbol: string): string {
  const c = parseChord(symbol)
  if (!c) return ''
  const stepAlter = (name: string) => {
    const alter = name.length > 1 ? (name[1] === '#' ? 1 : -1) : 0
    return [name[0], alter] as const
  }
  const [rs, ra] = stepAlter(c.rootName)
  const kind = KIND[c.quality] ?? 'major'
  let xml =
    '<harmony print-frame="no"><root>' +
    `<root-step>${rs}</root-step>${ra ? `<root-alter>${ra}</root-alter>` : ''}</root>` +
    `<kind>${kind}</kind>`
  if (c.bassName) {
    const [bs, ba] = stepAlter(c.bassName)
    xml += `<bass><bass-step>${bs}</bass-step>${ba ? `<bass-alter>${ba}</bass-alter>` : ''}</bass>`
  }
  return xml + '<staff>1</staff></harmony>'
}

function esc(s: string): string {
  return s.replace(/[<>&"']/g, (ch) =>
    ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch === '"' ? '&quot;' : '&apos;',
  )
}
