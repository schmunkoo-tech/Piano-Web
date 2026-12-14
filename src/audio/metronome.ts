/**
 * Free-play metronome: clicks at its own BPM whether or not a song is playing, so a
 * player can warm up or practice scales on the keyboard. Clicks are scheduled on the
 * audio clock a little ahead (like the count-in), so a late frame or a busy main
 * thread never makes the beat wobble. Uses the engine's click voice, so Mic Mode's
 * echo guard ignores it and Mic Mode's mute silences it.
 */
import { audioClock, ensureAudio, metronomeClick } from './engine'

export const METRONOME_MIN_BPM = 30
export const METRONOME_MAX_BPM = 240
export const METRONOME_BEAT_OPTIONS = [2, 3, 4, 6] as const
export type MetronomeBeats = (typeof METRONOME_BEAT_OPTIONS)[number]

export interface MetronomeState {
  running: boolean
  bpm: number
  /** Beats per bar; beat 1 is accented. */
  beats: MetronomeBeats
  /** Beat sounding now, 1-based, or 0 when stopped. */
  beat: number
  /** Counts every click, so the UI can replay its beat animation. */
  tick: number
}

const STORAGE_KEY = 'piano-web:metronome'
/** How far ahead clicks are scheduled (s), and how often the scheduler runs (ms). */
const LOOKAHEAD_S = 0.15
const TIMER_MS = 25
/** First click this long after pressing start, so it is never clipped. */
const START_DELAY_S = 0.05

export function clampBpm(bpm: number): number {
  return Math.round(Math.min(METRONOME_MAX_BPM, Math.max(METRONOME_MIN_BPM, bpm)))
}

function load(): Pick<MetronomeState, 'bpm' | 'beats'> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<MetronomeState>
    const beats = METRONOME_BEAT_OPTIONS.find((b) => b === saved.beats) ?? 4
    const bpm = typeof saved.bpm === 'number' && Number.isFinite(saved.bpm) ? clampBpm(saved.bpm) : 80
    return { bpm, beats }
  } catch {
    return { bpm: 80, beats: 4 }
  }
}

class Metronome {
  private state: MetronomeState = { running: false, ...load(), beat: 0, tick: 0 }
  private listeners = new Set<() => void>()
  private timer = 0
  /** Audio-clock time of the next click to schedule, or null to re-anchor. */
  private nextAt: number | null = null
  /** 0-based beat of the next click. */
  private nextBeat = 0
  private uiTimers = new Set<number>()

  getState = (): MetronomeState => this.state

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private set(patch: Partial<MetronomeState>): void {
    this.state = { ...this.state, ...patch }
    if ('bpm' in patch || 'beats' in patch) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ bpm: this.state.bpm, beats: this.state.beats }))
      } catch {
        // Private mode: the setting just isn't remembered.
      }
    }
    this.listeners.forEach((fn) => fn())
  }

  /** Call from a user gesture: it also unlocks audio. */
  start(): void {
    if (this.state.running) return
    void ensureAudio()
    this.nextAt = null
    this.nextBeat = 0
    this.set({ running: true, beat: 0 })
    this.timer = window.setInterval(this.schedule, TIMER_MS)
    this.schedule()
  }

  stop(): void {
    if (!this.state.running) return
    window.clearInterval(this.timer)
    this.uiTimers.forEach((t) => window.clearTimeout(t))
    this.uiTimers.clear()
    this.set({ running: false, beat: 0 })
  }

  toggle(): void {
    if (this.state.running) this.stop()
    else this.start()
  }

  setBpm(bpm: number): void {
    const next = clampBpm(bpm)
    if (next !== this.state.bpm) this.set({ bpm: next })
  }

  setBeats(beats: MetronomeBeats): void {
    if (beats === this.state.beats) return
    // Start the new bar on its downbeat.
    this.nextBeat = 0
    this.set({ beats })
  }

  private schedule = (): void => {
    const now = audioClock()
    // Audio still locked (iPadOS unlocks on touch end), or the tab is in the
    // background where timers are throttled: wait, then start a fresh bar.
    if (now === null || document.hidden) {
      this.nextAt = null
      this.nextBeat = 0
      return
    }
    if (this.nextAt === null || this.nextAt < now - 0.1) {
      this.nextAt = now + START_DELAY_S
      this.nextBeat = 0
    }
    while (this.nextAt < now + LOOKAHEAD_S) {
      const beat = this.nextBeat % this.state.beats
      const delay = this.nextAt - now
      metronomeClick(beat === 0, delay)
      const ui = window.setTimeout(() => {
        this.uiTimers.delete(ui)
        if (this.state.running) this.set({ beat: beat + 1, tick: this.state.tick + 1 })
      }, delay * 1000)
      this.uiTimers.add(ui)
      this.nextBeat = beat + 1
      this.nextAt += 60 / this.state.bpm
    }
  }
}

/** One metronome for the whole app. */
export const metronome = new Metronome()
