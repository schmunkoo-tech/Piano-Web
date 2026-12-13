import type { Hand, Song, SongNote } from '../../types/song'
import { midiToPitch } from '../notes'
import { keyFromFifths } from '../theory'
import { newId } from '../id'
import { titleFromFileName } from './midi'

/**
 * Uncompressed MusicXML (score-partwise) -> `Song`.
 *
 * - Hands: in a part with two or more staves, staff 1 (treble) is the right hand
 *   and the lower staves are the left hand. Single-staff parts split at Middle C.
 * - Tied notes merge into one held note. Grace and cue notes are skipped.
 * - Lyrics keep their syllables ("Twin-" + "kle"), <harmony> becomes chord badges.
 * - One tempo for the whole song (the first one), and repeats are played straight
 *   through, because every view lays out bars from `Song.bpm`.
 * - A pickup bar is padded to a full bar so barlines line up in every view.
 *
 * The raw XML is not kept on the Song: the Sheet Music view re-engraves from the
 * notes, so hand colors, transpose and the playback cursor all match.
 */
export function parseMusicXml(text: string, fileName = 'Untitled'): Song {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('This file is not valid MusicXML (the XML could not be read).')
  }
  const root = doc.documentElement
  if (root.tagName === 'score-timewise') {
    throw new Error('Timewise MusicXML is not supported. Export it as partwise MusicXML.')
  }
  if (root.tagName !== 'score-partwise') {
    throw new Error('This file is not a MusicXML score.')
  }

  const parts = children(root, 'part')
  if (parts.length === 0) throw new Error('This MusicXML score has no parts.')

  let tempo: number | null = null // quarter notes per minute
  let fifths: number | null = null
  let minor = false
  let timeSignature: [number, number] | null = null
  let pickup = 0 // quarters missing from the first bar

  const raw: Array<SongNote & { q: number; qLen: number }> = []
  const harmonies: Array<{ q: number; symbol: string }> = []

  parts.forEach((part, partIndex) => {
    let divisions = 1
    let staves = 1
    let measureStart = 0
    const openTies = new Map<string, (typeof raw)[number]>()

    children(part, 'measure').forEach((measure, measureIndex) => {
      let pos = measureStart
      let maxPos = measureStart
      let lastStart = measureStart

      for (const el of Array.from(measure.children)) {
        switch (el.tagName) {
          case 'attributes': {
            divisions = num(child(el, 'divisions')) ?? divisions
            staves = num(child(el, 'staves')) ?? staves
            const key = child(el, 'key')
            if (key && fifths === null && child(key, 'fifths')) {
              fifths = num(child(key, 'fifths')) ?? 0
              minor = textOf(child(key, 'mode')) === 'minor'
            }
            const time = child(el, 'time')
            if (time && !timeSignature) {
              const beats = num(child(time, 'beats'))
              const beatType = num(child(time, 'beat-type'))
              if (beats && beatType) timeSignature = [beats, beatType]
            }
            break
          }
          case 'sound':
          case 'direction': {
            const sound = el.tagName === 'sound' ? el : child(el, 'sound')
            const t = Number(sound?.getAttribute('tempo'))
            if (tempo === null && t > 0) tempo = t
            if (tempo === null && el.tagName === 'direction') tempo = metronomeTempo(el)
            break
          }
          case 'harmony': {
            const symbol = harmonySymbol(el)
            const offset = (num(child(el, 'offset')) ?? 0) / divisions
            if (symbol && partIndex === 0) harmonies.push({ q: pos + offset, symbol })
            break
          }
          case 'backup':
            pos -= (num(child(el, 'duration')) ?? 0) / divisions
            break
          case 'forward':
            pos += (num(child(el, 'duration')) ?? 0) / divisions
            maxPos = Math.max(maxPos, pos)
            break
          case 'note': {
            if (child(el, 'grace') || child(el, 'cue')) break
            const len = (num(child(el, 'duration')) ?? 0) / divisions
            const isChord = !!child(el, 'chord')
            const start = isChord ? lastStart : pos
            if (!isChord) {
              lastStart = pos
              pos += len
              maxPos = Math.max(maxPos, pos)
            }
            const pitch = child(el, 'pitch')
            if (!pitch || len <= 0) break

            const midi = pitchMidi(pitch)
            if (midi === null) break
            const staff = num(child(el, 'staff')) ?? 1
            const voice = textOf(child(el, 'voice')) || '1'
            const tieKey = `${staff}:${voice}:${midi}`
            const ties = [
              ...Array.from(el.getElementsByTagName('tie')),
              ...Array.from(el.getElementsByTagName('tied')),
            ].map((t) => t.getAttribute('type'))
            const prev = openTies.get(tieKey)
            const lyric = lyricText(el)

            let note = prev && ties.includes('stop') ? prev : undefined
            if (note) {
              note.qLen = start + len - note.q
            } else {
              const hand: Hand =
                staves >= 2 ? (staff === 1 ? 'right' : 'left') : midi < 60 ? 'left' : 'right'
              note = {
                pitch: midiToPitch(midi),
                midi,
                startTime: 0,
                duration: 0,
                hand,
                q: start,
                qLen: len,
                lyric,
              }
              raw.push(note)
            }
            if (ties.includes('start')) openTies.set(tieKey, note)
            else openTies.delete(tieKey)
            break
          }
        }
      }

      // Bar length from content, so incomplete pickups stay short until padded.
      if (partIndex === 0 && measureIndex === 0 && timeSignature) {
        const full = timeSignature[0] * (4 / timeSignature[1])
        const actual = maxPos - measureStart
        if (actual > 0 && actual < full - 1e-6) pickup = full - actual
      }
      measureStart = Math.max(pos, maxPos)
    })
  })

  if (raw.length === 0) throw new Error('This MusicXML score has no pitched notes.')

  const ts: [number, number] = (timeSignature as [number, number] | null) ?? [4, 4]
  const qpm = (tempo as number | null) ?? 120
  const secPerQuarter = 60 / qpm
  const notes: SongNote[] = raw.map(({ q, qLen, ...n }) => ({
    ...n,
    startTime: (q + pickup) * secPerQuarter,
    duration: qLen * secPerQuarter,
    lyric: n.lyric || undefined,
  }))
  notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi)

  // Chord badges sit on a note that starts with the harmony, left hand first.
  for (const h of harmonies) {
    const t = (h.q + pickup) * secPerQuarter
    const at = notes.filter((n) => Math.abs(n.startTime - t) < 1e-3)
    const target =
      at.find((n) => n.hand === 'left' && !n.chord) ??
      at.find((n) => !n.chord) ??
      notes.find((n) => n.startTime > t && !n.chord)
    if (target) target.chord = h.symbol
  }

  // Assigned inside callbacks above, which TypeScript's narrowing can't see.
  const fx = fifths as number | null
  const title =
    textOf(firstTag(root, 'work-title')) ||
    textOf(firstTag(root, 'movement-title')) ||
    titleFromFileName(fileName)
  return {
    id: newId(),
    title,
    artist: composer(root) || 'Unknown Artist',
    key: fx === null ? 'C' : keyFromFifths(fx, minor),
    bpm: Math.round(qpm * (ts[1] / 4) * 10) / 10,
    timeSignature: ts,
    notes,
  }
}

// ---------------------------------------------------------------------------

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function pitchMidi(pitch: Element): number | null {
  const step = textOf(child(pitch, 'step')).toUpperCase()
  const octave = num(child(pitch, 'octave'))
  if (!(step in STEP) || octave === null) return null
  const alter = Math.round(num(child(pitch, 'alter')) ?? 0)
  return (octave + 1) * 12 + STEP[step] + alter
}

function lyricText(note: Element): string | undefined {
  const lyric = child(note, 'lyric')
  if (!lyric) return undefined
  const text = Array.from(lyric.getElementsByTagName('text'))
    .map((t) => t.textContent ?? '')
    .join(' ')
    .trim()
  if (!text) return undefined
  const syllabic = textOf(child(lyric, 'syllabic'))
  return syllabic === 'begin' || syllabic === 'middle' ? `${text}-` : text
}

const KIND_SUFFIX: Record<string, string> = {
  major: '',
  minor: 'm',
  augmented: 'aug',
  diminished: 'dim',
  dominant: '7',
  'major-seventh': 'maj7',
  'minor-seventh': 'm7',
  'diminished-seventh': 'dim7',
  'augmented-seventh': 'aug7',
  'half-diminished': 'm7b5',
  'major-minor': 'm(maj7)',
  'major-sixth': '6',
  'minor-sixth': 'm6',
  'dominant-ninth': '9',
  'major-ninth': 'maj9',
  'minor-ninth': 'm9',
  'dominant-11th': '11',
  'dominant-13th': '13',
  'suspended-second': 'sus2',
  'suspended-fourth': 'sus4',
  power: '5',
}

function harmonySymbol(el: Element): string | null {
  const root = child(el, 'root')
  if (!root) return null
  const step = textOf(child(root, 'root-step')).toUpperCase()
  if (!(step in STEP)) return null
  const accidental = (alter: number | null) => (alter === 1 ? '#' : alter === -1 ? 'b' : '')
  const kind = textOf(child(el, 'kind')) || 'major'
  let symbol = step + accidental(num(child(root, 'root-alter'))) + (KIND_SUFFIX[kind] ?? '')
  const bass = child(el, 'bass')
  if (bass) {
    const bassStep = textOf(child(bass, 'bass-step')).toUpperCase()
    if (bassStep in STEP) symbol += `/${bassStep}${accidental(num(child(bass, 'bass-alter')))}`
  }
  return symbol
}

const BEAT_UNIT_QUARTERS: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  '16th': 0.25,
}

function metronomeTempo(direction: Element): number | null {
  const m = direction.getElementsByTagName('metronome')[0]
  if (!m) return null
  const perMinute = num(child(m, 'per-minute'))
  const unit = BEAT_UNIT_QUARTERS[textOf(child(m, 'beat-unit'))]
  if (!perMinute || !unit) return null
  const dotted = child(m, 'beat-unit-dot') ? 1.5 : 1
  return perMinute * unit * dotted
}

function composer(root: Element): string {
  const creators = Array.from(root.getElementsByTagName('creator'))
  const c = creators.find((el) => el.getAttribute('type') === 'composer') ?? creators[0]
  return textOf(c ?? null)
}

function children(el: Element, tag: string): Element[] {
  return Array.from(el.children).filter((c) => c.tagName === tag)
}

function child(el: Element, tag: string): Element | null {
  for (const c of Array.from(el.children)) if (c.tagName === tag) return c
  return null
}

function firstTag(el: Element, tag: string): Element | null {
  return el.getElementsByTagName(tag)[0] ?? null
}

function textOf(el: Element | null): string {
  return el?.textContent?.trim() ?? ''
}

function num(el: Element | null): number | null {
  if (!el) return null
  const v = Number(el.textContent)
  return Number.isFinite(v) ? v : null
}
