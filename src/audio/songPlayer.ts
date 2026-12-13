import type { Hand, Song, SongNote } from '../types/song'
import { playbackAllOff, playbackNoteOff, playbackNoteOn } from './engine'
import { songDuration } from '../lib/theory'

/**
 * Unified song playback engine.
 *
 * One clock drives every view (Falling Notes, Sheet Music, Chords & Lyrics), the
 * keyboard guide, Wait Mode and auto-playback. The clock runs in song seconds, so
 * tempo scaling never changes where a note sits in the song, only how fast we move.
 *
 * The player only reads the unified `Song` schema. Transpose is applied before the
 * song reaches the player (see `transposeToC` in `lib/theory.ts`).
 *
 * Input from every source (touch, mouse, QWERTY, Web MIDI) arrives through
 * `noteOn(midi)`, so Wait Mode does not care where a note came from.
 */

export interface HandMode {
  mute: boolean
  solo: boolean
}
export type HandMix = Record<Hand, HandMode>

export interface PendingNote {
  midi: number
  hand: Hand
  pitch: string
}

export interface PlayerSnapshot {
  song: Song
  playing: boolean
  /** Wait Mode is holding the clock until the pending notes are played. */
  waiting: boolean
  waitMode: boolean
  /** Playback rate, 0.4–1.2. */
  tempo: number
  mix: HandMix
  /** Seconds, at 100% tempo. */
  duration: number
  /** While Wait Mode holds the clock: the notes still to press. */
  pending: readonly PendingNote[]
}

type Listener = () => void
type TimeListener = (time: number) => void

export const TEMPO_MIN = 0.4
export const TEMPO_MAX = 1.2
/** Song seconds shown before the first note so it can fall in from the top. */
export const LEAD_IN = 2
/** Notes closer than this (song seconds) count as one chord for Wait Mode. */
const CHORD_TOLERANCE = 0.04
/** Wait Mode accepts a key this early (song seconds) before its note reaches the line. */
const EARLY_WINDOW = 0.35
/** Free play: a key within this distance of a note's start counts as a hit. */
const HIT_WINDOW = 0.25
/** Let the last notes ring and scroll past before stopping. */
const TAIL = 1

interface WaitGroup {
  time: number
  indices: number[]
}

export const DEFAULT_MIX: HandMix = {
  left: { mute: false, solo: false },
  right: { mute: false, solo: false },
}

/** Which hands are heard, shown at full strength and required by Wait Mode. */
export function activeHands(mix: HandMix): Record<Hand, boolean> {
  const anySolo = mix.left.solo || mix.right.solo
  return {
    left: anySolo ? mix.left.solo : !mix.left.mute,
    right: anySolo ? mix.right.solo : !mix.right.mute,
  }
}

export class SongPlayer {
  private song: Song
  private duration: number
  private _time = -LEAD_IN
  private playing = false
  private waiting = false
  private waitMode = true
  private tempo = 1
  private mix: HandMix = DEFAULT_MIX
  private active: Record<Hand, boolean> = { left: true, right: true }

  /** Indices into song.notes that the player has hit. */
  readonly played = new Set<number>()
  private groups: WaitGroup[] = []
  private groupCursor = 0
  private audioCursor = 0
  private sounding = new Map<number, number>() // note index -> midi

  private raf = 0
  private lastFrame = 0
  private listeners = new Set<Listener>()
  private timeListeners = new Set<TimeListener>()
  private snapshot: PlayerSnapshot

  constructor(song: Song) {
    this.song = song
    this.duration = songDuration(song)
    this.rebuildGroups()
    this.snapshot = this.makeSnapshot()
  }

  // ---- Subscriptions (React: useSyncExternalStore) -------------------------

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): PlayerSnapshot => this.snapshot

  /** Called on every clock change (each animation frame while playing, and on seek). */
  onTime(listener: TimeListener): () => void {
    this.timeListeners.add(listener)
    return () => this.timeListeners.delete(listener)
  }

  /** Current position in song seconds. Negative during the lead-in. */
  get time(): number {
    return this._time
  }

  get notes(): readonly SongNote[] {
    return this.song.notes
  }

  isActive(hand: Hand): boolean {
    return this.active[hand]
  }

  // ---- Transport ------------------------------------------------------------

  play(): void {
    if (this.playing) return
    if (this._time >= this.duration) this.seek(-LEAD_IN)
    this.playing = true
    this.lastFrame = performance.now()
    this.raf = requestAnimationFrame(this.tick)
    this.emit()
  }

  pause(): void {
    if (!this.playing) return
    this.playing = false
    this.waiting = false
    cancelAnimationFrame(this.raf)
    this.releaseAll()
    this.emit()
  }

  toggle(): void {
    if (this.playing) this.pause()
    else this.play()
  }

  restart(): void {
    this.played.clear()
    this.seek(-LEAD_IN)
  }

  /** Jump to a song time. Keeps playing if it was playing. */
  seek(time: number): void {
    this.releaseAll()
    this._time = Math.max(-LEAD_IN, Math.min(time, this.duration))
    for (const i of this.played) if (this.song.notes[i].startTime >= this._time) this.played.delete(i)
    this.audioCursor = this.firstNoteAtOrAfter(this._time)
    this.groupCursor = this.firstGroupAtOrAfter(this._time)
    this.waiting = false
    this.lastFrame = performance.now()
    this.emitTime()
    this.emit()
  }

  setSong(song: Song): void {
    if (song === this.song) return
    this.pause()
    this.song = song
    this.duration = songDuration(song)
    this.played.clear()
    this.rebuildGroups()
    this.seek(-LEAD_IN)
  }

  /**
   * Swap in an equivalent song (e.g. transposed) without moving the clock, so a
   * one-tap Transpose does not lose your place.
   */
  replaceSong(song: Song): void {
    if (song === this.song) return
    this.releaseAll()
    this.song = song
    this.duration = songDuration(song)
    this.rebuildGroups()
    this.audioCursor = this.firstNoteAtOrAfter(this._time)
    this.groupCursor = this.firstGroupAtOrAfter(this._time)
    this.emitTime()
    this.emit()
  }

  setTempo(tempo: number): void {
    const t = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, tempo))
    if (t === this.tempo) return
    this.tempo = t
    this.emit()
  }

  setWaitMode(on: boolean): void {
    if (on === this.waitMode) return
    this.waitMode = on
    this.waiting = false
    if (on) this.releaseAll() // the player plays active hands themselves now
    this.groupCursor = this.firstGroupAtOrAfter(this._time)
    this.emit()
  }

  setMix(mix: HandMix): void {
    this.mix = mix
    this.active = activeHands(mix)
    for (const [i, midi] of this.sounding) {
      if (!this.active[this.song.notes[i].hand]) {
        playbackNoteOff(midi)
        this.sounding.delete(i)
      }
    }
    this.rebuildGroups()
    this.groupCursor = this.firstGroupAtOrAfter(this._time)
    this.waiting = false
    this.emit()
  }

  toggleMute(hand: Hand): void {
    const h = this.mix[hand]
    this.setMix({ ...this.mix, [hand]: { mute: !h.mute, solo: false } })
  }

  /** Solo is exclusive: soloing one hand clears the other's solo. */
  toggleSolo(hand: Hand): void {
    const solo = !this.mix[hand].solo
    const next: HandMix = {
      left: { ...this.mix.left, solo: false },
      right: { ...this.mix.right, solo: false },
    }
    next[hand] = { mute: false, solo }
    this.setMix(next)
  }

  dispose(): void {
    this.pause()
  }

  // ---- Input ----------------------------------------------------------------

  /** Every input source lands here (after it has already sounded the note). */
  noteOn(midi: number): void {
    const notes = this.song.notes
    if (this.waitMode) {
      this.skipCompletedGroups()
      const g = this.groups[this.groupCursor]
      if (!g || g.time - this._time > EARLY_WINDOW) return
      let matched = false
      for (const i of g.indices) {
        if (notes[i].midi === midi && !this.played.has(i)) {
          this.played.add(i)
          matched = true
        }
      }
      if (!matched) return
      if (this.groupDone(g)) {
        this.groupCursor++
        this.waiting = false
        this.lastFrame = performance.now()
      }
      this.emit()
      return
    }

    // Free play: credit the nearest unplayed note of an active hand.
    let best = -1
    let bestDist = HIT_WINDOW
    for (let i = this.firstNoteAtOrAfter(this._time - HIT_WINDOW); i < notes.length; i++) {
      const n = notes[i]
      if (n.startTime > this._time + HIT_WINDOW) break
      const dist = Math.abs(n.startTime - this._time)
      if (n.midi === midi && this.active[n.hand] && !this.played.has(i) && dist <= bestDist) {
        best = i
        bestDist = dist
      }
    }
    if (best >= 0) this.played.add(best)
  }

  noteOff(midi: number): void {
    void midi // Releases do not affect Wait Mode; reserved for hold-length scoring.
  }

  // ---- Clock ----------------------------------------------------------------

  private tick = (now: number): void => {
    if (!this.playing) return
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000))
    this.lastFrame = now
    let next = this._time + dt * this.tempo

    if (this.waitMode) {
      this.skipCompletedGroups()
      const g = this.groups[this.groupCursor]
      const hold = !!g && next >= g.time
      if (hold) next = Math.max(this._time, g.time)
      if (hold !== this.waiting) {
        this.waiting = hold
        this.emit()
      }
    }

    this.advanceTo(next)

    if (this._time >= this.duration + TAIL) {
      this.pause()
      return
    }
    this.raf = requestAnimationFrame(this.tick)
  }

  private advanceTo(t: number): void {
    const notes = this.song.notes
    const autoPlay = !this.waitMode
    this._time = t
    while (this.audioCursor < notes.length && notes[this.audioCursor].startTime <= t) {
      const i = this.audioCursor++
      const n = notes[i]
      if (autoPlay && this.active[n.hand] && n.startTime + n.duration > t) {
        playbackNoteOn(n.midi, 0.7)
        this.sounding.set(i, n.midi)
      }
    }
    for (const [i, midi] of this.sounding) {
      const n = notes[i]
      if (n.startTime + n.duration <= t) {
        playbackNoteOff(midi)
        this.sounding.delete(i)
      }
    }
    this.emitTime()
  }

  private releaseAll(): void {
    if (this.sounding.size) playbackAllOff()
    this.sounding.clear()
  }

  // ---- Wait Mode groups -------------------------------------------------------

  private rebuildGroups(): void {
    const groups: WaitGroup[] = []
    this.song.notes.forEach((n, i) => {
      if (!this.active[n.hand]) return
      const last = groups[groups.length - 1]
      if (last && n.startTime - last.time <= CHORD_TOLERANCE) last.indices.push(i)
      else groups.push({ time: n.startTime, indices: [i] })
    })
    this.groups = groups
  }

  private groupDone(g: WaitGroup): boolean {
    return g.indices.every((i) => this.played.has(i))
  }

  private skipCompletedGroups(): void {
    while (this.groupCursor < this.groups.length && this.groupDone(this.groups[this.groupCursor])) {
      this.groupCursor++
    }
  }

  private firstGroupAtOrAfter(t: number): number {
    const i = this.groups.findIndex((g) => g.time >= t - 1e-6)
    return i === -1 ? this.groups.length : i
  }

  private firstNoteAtOrAfter(t: number): number {
    const notes = this.song.notes
    let lo = 0
    let hi = notes.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (notes[mid].startTime < t - 1e-6) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  // ---- Snapshots --------------------------------------------------------------

  private pendingNotes(): PendingNote[] {
    if (!this.waitMode || !this.waiting) return []
    const g = this.groups[this.groupCursor]
    if (!g) return []
    return g.indices
      .filter((i) => !this.played.has(i))
      .map((i) => {
        const n = this.song.notes[i]
        return { midi: n.midi, hand: n.hand, pitch: n.pitch }
      })
  }

  private makeSnapshot(): PlayerSnapshot {
    return {
      song: this.song,
      playing: this.playing,
      waiting: this.waiting,
      waitMode: this.waitMode,
      tempo: this.tempo,
      mix: this.mix,
      duration: this.duration,
      pending: this.pendingNotes(),
    }
  }

  private emit(): void {
    this.snapshot = this.makeSnapshot()
    this.listeners.forEach((l) => l())
  }

  private emitTime(): void {
    this.timeListeners.forEach((l) => l(this._time))
  }
}
