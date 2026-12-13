import type { Hand, Song, SongNote } from '../../types/song'
import { midiToPitch, pitchToMidi } from '../notes'
import { newId } from '../id'

/**
 * Validate and normalize a pasted / AI-generated JSON playsheet into a `Song`.
 * Accepts `pitch` or `midi` per note (fills in the other), defaults `hand` by
 * register, and sorts notes. Throws an Error with a readable message on bad input.
 */
export function parseSong(input: unknown): Song {
  const raw = typeof input === 'string' ? safeJson(input) : input
  if (!isObject(raw)) throw new Error('Song must be a JSON object.')

  const title = str(raw.title, 'title')
  const bpm = num(raw.bpm, 'bpm')
  if (bpm <= 0) throw new Error('bpm must be greater than 0.')
  if (!Array.isArray(raw.notes) || raw.notes.length === 0) {
    throw new Error('notes must be a non-empty array.')
  }

  const notes: SongNote[] = raw.notes.map((n, i) => normalizeNote(n, i))
  notes.sort((a, b) => a.startTime - b.startTime || a.midi - b.midi)

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    title,
    artist: typeof raw.artist === 'string' ? raw.artist : 'Unknown Artist',
    key: typeof raw.key === 'string' ? raw.key : 'C',
    bpm,
    timeSignature: parseTimeSignature(raw.timeSignature),
    notes,
    musicXml: typeof raw.musicXml === 'string' ? raw.musicXml : undefined,
  }
}

function normalizeNote(n: unknown, i: number): SongNote {
  if (!isObject(n)) throw new Error(`notes[${i}] must be an object.`)
  let midi = typeof n.midi === 'number' ? n.midi : null
  if (midi === null && typeof n.pitch === 'string') midi = pitchToMidi(n.pitch)
  if (midi === null || !Number.isInteger(midi)) {
    throw new Error(`notes[${i}] needs a valid "pitch" (e.g. "C4") or integer "midi".`)
  }
  const startTime = num(n.startTime, `notes[${i}].startTime`)
  const duration = num(n.duration, `notes[${i}].duration`)
  if (startTime < 0) throw new Error(`notes[${i}].startTime can't be negative.`)
  if (duration <= 0) throw new Error(`notes[${i}].duration must be greater than 0.`)
  const hand: Hand = n.hand === 'left' || n.hand === 'right' ? n.hand : midi < 60 ? 'left' : 'right'
  return {
    pitch: midiToPitch(midi),
    midi,
    startTime,
    duration,
    hand,
    lyric: typeof n.lyric === 'string' ? n.lyric : undefined,
    chord: typeof n.chord === 'string' ? n.chord : undefined,
  }
}

function parseTimeSignature(ts: unknown): [number, number] {
  if (Array.isArray(ts) && ts.length === 2 && ts.every((v) => typeof v === 'number')) {
    return [ts[0], ts[1]]
  }
  if (typeof ts === 'string') {
    const m = /^(\d+)\s*\/\s*(\d+)$/.exec(ts)
    if (m) return [Number(m[1]), Number(m[2])]
  }
  return [4, 4]
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(extractJson(text))
  } catch (e) {
    const detail = e instanceof SyntaxError ? ` ${e.message}` : ''
    throw new Error(`That is not valid JSON.${detail}`)
  }
}

/**
 * AI chats often wrap the answer in a ```json fence or add a sentence around it.
 * Keep only the outermost {...} object.
 */
export function extractJson(text: string): string {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  const body = (fenced ? fenced[1] : text).trim()
  const first = body.indexOf('{')
  const last = body.lastIndexOf('}')
  return first >= 0 && last > first ? body.slice(first, last + 1) : body
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(v: unknown, field: string): string {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`${field} is required.`)
  return v
}

function num(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${field} must be a number.`)
  return v
}
