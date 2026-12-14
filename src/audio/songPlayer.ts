import type { Hand, Song, SongNote } from '../types/song'
import { metronomeClick, playbackAllOff, playbackNoteOff, playbackNoteOn } from './engine'
import { secondsPerBeat, secondsPerMeasure, songDuration } from '../lib/theory'
import { type PracticeResult, scoreRun } from '../lib/scoring'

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
 * Input from every source (touch, mouse, QWERTY, Web MIDI, microphone) arrives
 * through `noteOn(midi)`, so Wait Mode does not care where a note came from. The one
 * exception is leniency for the microphone (see `noteOn`), which hears one pitch at a
 * time and can misjudge the octave.
 *
 * Practice helpers live here too, so every view sees the same clock:
 * - Count-in: four metronome beats before playback. From the top of the song the
 *   clock pre-rolls through them, so the first note lands right after "4". From the
 *   middle of a song the clock holds still while counting, then carries on.
 * - A-B loop: when the clock reaches B it jumps back to A (beat-snapped), and the
 *   played-note marks inside the loop reset for the next pass.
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
  /** Count-in is switched on. */
  countIn: boolean
  /** Beat of the count-in now sounding, 1–4; 0 when not counting. */
  countInBeat: number
  /** Loop start (A) in song seconds, or null. */
  loopStart: number | null
  /** Loop end (B) in song seconds, or null. The loop is active once B is set. */
  loopEnd: number | null
  /** Score of the run that just reached the end of the song, until dismissed or replayed. */
  result: PracticeResult | null
}

type Listener = () => void
type TimeListener = (time: number) => void
type FinishListener = (result: PracticeResult) => void

/**
 * One attempt at the song, from the first Play until the clock reaches the end.
 * Scored notes start at `from`; a run that started at the top counts as a full run.
 */
interface Run {
  from: number
  /** Keys pressed during the run. A run with none was only listened to. */
  presses: number
  /** Wait Mode: notes that needed a retry (a wrong key was pressed first). */
  fumbled: Set<number>
  waitMode: boolean
}

export const TEMPO_MIN = 0.4
export const TEMPO_MAX = 1.2
/** Song seconds shown before the first note so it can fall in from the top. */
export const LEAD_IN = 2
/** Where a note came from. Only the microphone gets pitch-detection leniency. */
export type InputSource = 'key' | 'mic'

/**
 * What a played note meant to the song: `match` credited a note that was due,
 * `miss` was a wrong note while Wait Mode held for a target, `none` had nothing to
 * judge (no target due, an overtone the mic picked up, a muted hand's note).
 */
export type NoteVerdict = 'match' | 'miss' | 'none'

/** Same note, or one or two octaves away. */
function sameOrOctave(a: number, b: number): boolean {
  const d = Math.abs(a - b)
  return d === 0 || d === 12 || d === 24
}

/** `heard` is a strong overtone of `due`: its octave, twelfth or double octave. */
function isOvertone(heard: number, due: number): boolean {
  const d = heard - due
  return d === 12 || d === 19 || d === 24 || d === 28 || d === 31
}

/** Notes closer than this (song seconds) count as one chord for Wait Mode. */
const CHORD_TOLERANCE = 0.04
/** Wait Mode accepts a key this early (song seconds) before its note reaches the line. */
const EARLY_WINDOW = 0.35
/** Free play: a key within this distance of a note's start counts as a hit. */
const HIT_WINDOW = 0.25
/** Let the last notes ring and scroll past before stopping. */
const TAIL = 1
/** Beats counted in before playback. */
export const COUNT_IN_BEATS = 4
/** Schedule each metronome click this far ahead (seconds) on the audio clock. */
const CLICK_LOOKAHEAD = 0.06

interface CountIn {
  /**
   * preroll: the clock runs from `target - 4 beats` up to `target` (from the top).
   * hold: the clock stays at `target` while counting (mid-song).
   */
  mode: 'preroll' | 'hold'
  target: number
  /** hold mode: performance.now() when counting started. */
  startPerf: number
  /** Highest beat index (0-based) whose click has been scheduled. */
  scheduled: number
  /** Beat shown in the UI, 1–4 (0 before the first). */
  beat: number
}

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
  private countInOn = false
  private countIn: CountIn | null = null
  private loopStart: number | null = null
  private loopEnd: number | null = null
  private run: Run | null = null
  private result: PracticeResult | null = null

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
  private finishListeners = new Set<FinishListener>()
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

  /** Called once each time a run reaches the end of the song with keys played. */
  onFinish(listener: FinishListener): () => void {
    this.finishListeners.add(listener)
    return () => this.finishListeners.delete(listener)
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
    // With a loop set, playback always runs inside it.
    if (
      this.loopEnd !== null &&
      (this._time < this.loopFrom - 1e-6 || this._time >= this.loopEnd - 1e-6)
    ) {
      this.seek(this.loopFrom)
    }
    this.playing = true
    this.result = null
    if (!this.run) {
      this.run = { from: this._time, presses: 0, fumbled: new Set(), waitMode: this.waitMode }
    }
    this.lastFrame = performance.now()
    if (this.countInOn) this.startCountIn(this.lastFrame)
    this.raf = requestAnimationFrame(this.tick)
    this.emit()
  }

  pause(): void {
    if (!this.playing) return
    this.playing = false
    this.waiting = false
    this.countIn = null
    cancelAnimationFrame(this.raf)
    this.releaseAll()
    this.emit()
  }

  toggle(): void {
    if (this.playing) this.pause()
    else this.play()
  }

  /** Back to the top (or to A when a loop is set). Counts in again if it was playing. */
  restart(): void {
    const wasPlaying = this.playing
    this.pause()
    this.played.clear()
    this.run = null
    this.result = null
    this.seek(this.loopEnd !== null ? this.loopFrom : -LEAD_IN)
    if (wasPlaying) this.play()
  }

  /** Jump to a song time. Keeps playing if it was playing. */
  seek(time: number): void {
    this.releaseAll()
    this._time = Math.max(-LEAD_IN, Math.min(time, this.duration))
    for (const i of this.played) if (this.song.notes[i].startTime >= this._time) this.played.delete(i)
    if (this.run) {
      // Going back re-opens those notes; the run now covers them too.
      this.run.from = Math.min(this.run.from, this._time)
      for (const i of this.run.fumbled) {
        if (this.song.notes[i].startTime >= this._time) this.run.fumbled.delete(i)
      }
    }
    this.audioCursor = this.firstNoteAtOrAfter(this._time)
    this.groupCursor = this.firstGroupAtOrAfter(this._time)
    this.waiting = false
    this.lastFrame = performance.now()
    // Seeking during a count-in counts in again from the new spot.
    if (this.countIn && this.playing) this.startCountIn(this.lastFrame)
    this.emitTime()
    this.emit()
  }

  setSong(song: Song): void {
    if (song === this.song) return
    this.pause()
    this.song = song
    this.duration = songDuration(song)
    this.played.clear()
    this.run = null
    this.result = null
    this.loopStart = null
    this.loopEnd = null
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
    // Keep a held count-in on the same beat at the new speed.
    const ci = this.countIn
    if (ci?.mode === 'hold') {
      const now = performance.now()
      const beats = this.countInBeats(now)
      ci.startPerf = now - ((beats * secondsPerBeat(this.song)) / t) * 1000
    }
    this.tempo = t
    this.emit()
  }

  // ---- Count-in ---------------------------------------------------------------

  setCountIn(on: boolean): void {
    if (on === this.countInOn) return
    this.countInOn = on
    if (!on && this.countIn) {
      // Stop counting and play on from where the count would have ended.
      if (this.countIn.mode === 'hold') this.lastFrame = performance.now()
      this.countIn = null
    }
    this.emit()
  }

  private startCountIn(now: number): void {
    const len = COUNT_IN_BEATS * secondsPerBeat(this.song)
    if (this._time <= 1e-6) {
      // From the top: pre-roll so the notes fall in during the count and the
      // first one lands on the beat after "4".
      this.releaseAll()
      this._time = -len
      this.audioCursor = 0
      this.groupCursor = this.firstGroupAtOrAfter(0)
      this.countIn = { mode: 'preroll', target: 0, startPerf: now, scheduled: -1, beat: 0 }
      this.emitTime()
    } else {
      this.countIn = { mode: 'hold', target: this._time, startPerf: now, scheduled: -1, beat: 0 }
    }
  }

  /** Beats elapsed in the current count-in (fractional). */
  private countInBeats(now: number): number {
    const ci = this.countIn
    if (!ci) return COUNT_IN_BEATS
    const spb = secondsPerBeat(this.song)
    if (ci.mode === 'preroll') return (this._time - (ci.target - COUNT_IN_BEATS * spb)) / spb
    return (((now - ci.startPerf) / 1000) * this.tempo) / spb
  }

  /** Schedule clicks, update the visible beat, and end the count. Returns true while counting. */
  private stepCountIn(now: number): boolean {
    const ci = this.countIn
    if (!ci) return false
    const beats = this.countInBeats(now)
    const spbReal = secondsPerBeat(this.song) / this.tempo
    const ahead = beats + CLICK_LOOKAHEAD / spbReal
    while (ci.scheduled + 1 < COUNT_IN_BEATS && ci.scheduled + 1 <= ahead) {
      const b = ++ci.scheduled
      metronomeClick(b === 0, (b - beats) * spbReal)
    }
    if (beats >= COUNT_IN_BEATS - 1e-6) {
      if (ci.mode === 'hold') {
        // Carry the exact remainder so the downbeat after "4" is on time.
        this.lastFrame = ci.startPerf + ((COUNT_IN_BEATS * spbReal) * 1000)
      }
      this.countIn = null
      this.emit()
      return ci.mode === 'hold' && now < this.lastFrame
    }
    const beat = Math.min(COUNT_IN_BEATS, Math.max(0, Math.floor(beats + 1e-6) + 1))
    if (beat !== ci.beat) {
      ci.beat = beat
      this.emit()
    }
    return ci.mode === 'hold'
  }

  // ---- A-B loop -----------------------------------------------------------------

  private get loopFrom(): number {
    return this.loopStart ?? 0
  }

  /** Snap to the nearest beat, so loops line up with the music. */
  private snapToBeat(t: number): number {
    const spb = secondsPerBeat(this.song)
    return Math.round(t / spb) * spb
  }

  /** Set A at `time` (default: now). Drops B if it would come before A. */
  setLoopStart(time = this._time): void {
    const spb = secondsPerBeat(this.song)
    const a = Math.min(Math.max(0, this.snapToBeat(time)), Math.max(0, this.duration - spb))
    this.loopStart = a
    if (this.loopEnd !== null && this.loopEnd <= a + 1e-6) this.loopEnd = null
    this.emit()
  }

  /** Set B at `time` (default: now). A defaults to the start of the song. */
  setLoopEnd(time = this._time): void {
    const a = this.loopFrom
    let b = Math.min(this.duration, this.snapToBeat(time))
    // Too short or before A: loop at least one bar from A.
    if (b <= a + 1e-6) b = Math.min(this.duration, a + secondsPerMeasure(this.song))
    if (b <= a + 1e-6) return
    this.loopStart = a
    this.loopEnd = b
    this.emit()
  }

  clearLoop(): void {
    if (this.loopStart === null && this.loopEnd === null) return
    this.loopStart = null
    this.loopEnd = null
    this.emit()
  }

  /** Loop A–B (beat-snapped) and park the playhead at A, ready to play. */
  loopSection(start: number, end: number): void {
    this.pause()
    this.setLoopStart(start)
    this.setLoopEnd(end)
    this.run = null
    this.result = null
    this.seek(this.loopFrom)
  }

  /** Hide the end-of-song summary. */
  dismissResult(): void {
    if (!this.result) return
    this.result = null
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

  /**
   * Every input source lands here (after it has already sounded the note).
   *
   * `source: 'mic'` turns on pitch-detection leniency, so mic mistakes don't cost the
   * player notes (a wrong key before the right one counts as a miss):
   * - A note an octave or two away from the one due counts as that note.
   * - Hearing any note of a chord counts the whole chord: one pitch at a time is all
   *   the detector can hear.
   * - A reading that is an overtone of a due note (its octave or twelfth) is ignored
   *   rather than counted as a wrong key.
   *
   * Returns the verdict, for instant right / wrong feedback (e.g. Mic Mode's chip).
   */
  noteOn(midi: number, source: InputSource = 'key'): NoteVerdict {
    const notes = this.song.notes
    const mic = source === 'mic'
    if (this.run && this.playing) this.run.presses++
    if (this.waitMode) {
      this.skipCompletedGroups()
      const g = this.groups[this.groupCursor]
      if (!g || g.time - this._time > EARLY_WINDOW) return 'none'
      const open = g.indices.filter((i) => !this.played.has(i))
      const matches = mic
        ? open.some((i) => sameOrOctave(notes[i].midi, midi))
          ? open
          : []
        : open.filter((i) => notes[i].midi === midi)
      // A key that is not in the chord at the line: the notes still to play need a retry.
      if (!matches.length) {
        const forgiven =
          this.isNearbyNote(midi, g.time, mic) ||
          (mic && open.some((i) => isOvertone(midi, notes[i].midi)))
        if (!forgiven && this.run && this.playing) {
          for (const i of open) this.run.fumbled.add(i)
        }
        return forgiven ? 'none' : 'miss'
      }
      for (const i of matches) this.played.add(i)
      if (this.groupDone(g)) {
        this.groupCursor++
        this.waiting = false
        this.lastFrame = performance.now()
      }
      this.emit()
      return 'match'
    }

    // Free play: credit the nearest unplayed note of an active hand.
    let best = -1
    let bestDist = HIT_WINDOW
    for (let i = this.firstNoteAtOrAfter(this._time - HIT_WINDOW); i < notes.length; i++) {
      const n = notes[i]
      if (n.startTime > this._time + HIT_WINDOW) break
      const dist = Math.abs(n.startTime - this._time)
      const same = mic ? sameOrOctave(n.midi, midi) : n.midi === midi
      if (same && this.active[n.hand] && !this.played.has(i) && dist <= bestDist) {
        best = i
        bestDist = dist
      }
    }
    if (best < 0) return 'none'
    this.played.add(best)
    if (mic) {
      // The rest of that chord, for the same reason as in Wait Mode.
      const t = notes[best].startTime
      for (let i = this.firstNoteAtOrAfter(t - CHORD_TOLERANCE); i < notes.length; i++) {
        const n = notes[i]
        if (n.startTime > t + CHORD_TOLERANCE) break
        if (this.active[n.hand]) this.played.add(i)
      }
    }
    return 'match'
  }

  /**
   * Whether `midi` belongs to the music around `time` in either hand: the chord at
   * the line, its neighbours, or a note still held. Playing along with a muted hand
   * is not a mistake.
   */
  private isNearbyNote(midi: number, time: number, anyOctave = false): boolean {
    const notes = this.song.notes
    for (let i = this.firstNoteAtOrAfter(time - 8); i < notes.length; i++) {
      const n = notes[i]
      if (n.startTime > time + EARLY_WINDOW) break
      if (anyOctave ? !sameOrOctave(n.midi, midi) : n.midi !== midi) continue
      if (Math.abs(n.startTime - time) <= EARLY_WINDOW) return true
      if (n.startTime <= this._time && this._time < n.startTime + n.duration) return true
    }
    return false
  }

  noteOff(midi: number): void {
    void midi // Releases do not affect Wait Mode; reserved for hold-length scoring.
  }

  // ---- Clock ----------------------------------------------------------------

  private tick = (now: number): void => {
    if (!this.playing) return
    // A held count-in keeps the clock still until "4" has passed.
    if (this.stepCountIn(now)) {
      if (this.countIn) this.lastFrame = now
      this.raf = requestAnimationFrame(this.tick)
      return
    }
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

    // A-B loop: back to A when the clock reaches B.
    if (this.loopEnd !== null && !this.countIn && next >= this.loopEnd) {
      this.seek(this.loopFrom)
      this.raf = requestAnimationFrame(this.tick)
      return
    }

    this.advanceTo(next)

    if (this._time >= this.duration + TAIL) {
      this.finishRun()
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

  /** Score the run that just reached the end. Runs with no keys pressed were only listened to. */
  private finishRun(): void {
    const run = this.run
    this.run = null
    if (!run || run.presses === 0) return
    const result = scoreRun({
      song: this.song,
      from: run.from,
      active: this.active,
      played: this.played,
      fumbled: run.fumbled,
      waitMode: run.waitMode || this.waitMode,
    })
    if (!result) return
    this.result = result
    this.finishListeners.forEach((l) => l(result))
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
      countIn: this.countInOn,
      countInBeat: this.countIn?.beat ?? 0,
      loopStart: this.loopEnd !== null ? this.loopFrom : this.loopStart,
      loopEnd: this.loopEnd,
      result: this.result,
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
