import {
  DEFAULT_SENSITIVITY,
  PitchTracker,
  type TrackerEvent,
  type TrackerFrame,
} from './pitchTracker'

/**
 * Mic Mode: hear an acoustic or digital keyboard through the device microphone and
 * turn it into the same noteOn / noteOff events as touch, QWERTY and Web MIDI.
 *
 * - Nothing touches the microphone until `start()` runs from a user tap.
 * - Browser voice processing (echo cancellation, noise suppression, auto gain) is
 *   turned off: it smears pitch and pumps the level the noise gate relies on.
 * - Uses its own AudioContext, so the app's Tone.js output can be muted without
 *   affecting what the mic hears. Page capture also lifts iOS's autoplay block, so
 *   the context can resume right after permission is granted.
 * - Sensitivity (0–1) moves the noise gate: lower it when external speakers or a noisy
 *   room trigger notes, raise it for a soft acoustic piano. Changes apply live.
 * - Monophonic: one note at a time. Chords read as a single (usually the lowest or
 *   root) pitch.
 */

export type MicStatus =
  | 'off'
  | 'starting'
  | 'listening'
  /** iOS kept the audio context paused: needs one more tap. */
  | 'suspended'
  | 'denied'
  | 'unsupported'
  | 'error'

export interface MicCallbacks {
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
  onStatus: (status: MicStatus) => void
  /**
   * Return true to drop a detected note, e.g. one the app's own speakers are playing
   * (the matching note-off is dropped too).
   */
  ignore?: (midi: number) => boolean
}

export type LevelListener = (frame: TrackerFrame) => void

const FRAME_SIZE = 2048
/** Cap the analysis rate on 120 Hz displays; ~60 frames a second is plenty. */
const MIN_FRAME_MS = 14

export function isMicSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof window !== 'undefined' &&
    'AudioContext' in window
  )
}

export class MicInput {
  private readonly callbacks: MicCallbacks
  private status: MicStatus = 'off'
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private tracker: PitchTracker | null = null
  private sensitivity = DEFAULT_SENSITIVITY
  private buffer = new Float32Array(FRAME_SIZE)
  private raf = 0
  private lastFrame = 0
  /** Notes reported to the app (an ignored note-on swallows its note-off). */
  private reported = new Set<number>()
  private levelListeners = new Set<LevelListener>()
  /** Bumped on every start/stop so a slow permission prompt can't revive a stopped mic. */
  private generation = 0

  constructor(callbacks: MicCallbacks) {
    this.callbacks = callbacks
  }

  get currentStatus(): MicStatus {
    return this.status
  }

  /** 0 (only loud, clear notes) … 1 (picks up soft playing). Applies immediately. */
  setSensitivity(value: number): void {
    this.sensitivity = value
    this.tracker?.setSensitivity(value)
  }

  subscribeLevel(listener: LevelListener): () => void {
    this.levelListeners.add(listener)
    return () => this.levelListeners.delete(listener)
  }

  /** Call from a user gesture (the Mic segment's tap). */
  async start(): Promise<void> {
    if (!isMicSupported()) {
      this.setStatus('unsupported')
      return
    }
    if (this.status === 'listening' || this.status === 'starting') return
    const gen = ++this.generation
    this.setStatus('starting')
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      })
    } catch (err) {
      if (gen !== this.generation) return
      const name = err instanceof DOMException ? err.name : ''
      this.setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error')
      return
    }
    if (gen !== this.generation) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }

    const ctx = new AudioContext({ latencyHint: 'interactive' })
    const source = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = FRAME_SIZE
    analyser.smoothingTimeConstant = 0
    // WebKit only pulls audio through nodes that reach the destination: route the
    // analyser into a silent gain so it keeps running, without playing the mic back.
    const sink = ctx.createGain()
    sink.gain.value = 0
    source.connect(analyser).connect(sink).connect(ctx.destination)

    this.stream = stream
    this.ctx = ctx
    this.analyser = analyser
    this.tracker = new PitchTracker({
      sampleRate: ctx.sampleRate,
      frameSize: FRAME_SIZE,
      sensitivity: this.sensitivity,
    })
    stream.getAudioTracks().forEach((t) =>
      t.addEventListener('ended', () => {
        if (gen === this.generation) this.fail()
      }),
    )
    ctx.onstatechange = () => {
      if (gen !== this.generation) return
      if (ctx.state === 'running') this.setStatus('listening')
      else if (ctx.state === 'suspended') this.setStatus('suspended')
    }
    document.addEventListener('visibilitychange', this.onVisibility)

    await this.resume()
    if (gen !== this.generation) return
    this.setStatus(ctx.state === 'running' ? 'listening' : 'suspended')
    this.lastFrame = 0
    this.raf = requestAnimationFrame(this.loop)
  }

  /** Resume a paused context. Call from a tap when status is 'suspended'. */
  async resume(): Promise<void> {
    const ctx = this.ctx
    if (!ctx || ctx.state === 'running') return
    try {
      // iOS may never settle this promise without a gesture: don't wait forever.
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 600))])
    } catch {
      // Stays 'suspended'; the UI offers a tap to retry.
    }
  }

  stop(): void {
    this.generation++
    cancelAnimationFrame(this.raf)
    this.raf = 0
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.emit(this.tracker?.reset() ?? [])
    for (const midi of this.reported) this.callbacks.onNoteOff(midi)
    this.reported.clear()
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    if (this.ctx) {
      this.ctx.onstatechange = null
      void this.ctx.close().catch(() => undefined)
    }
    this.ctx = null
    this.analyser = null
    this.tracker = null
    this.setStatus('off')
  }

  private fail(): void {
    this.stop()
    this.setStatus('error')
  }

  private onVisibility = (): void => {
    if (document.visibilityState === 'visible') void this.resume()
    else this.emit(this.tracker?.reset() ?? [])
  }

  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop)
    const { analyser, tracker, ctx } = this
    if (!analyser || !tracker || ctx?.state !== 'running') return
    if (now - this.lastFrame < MIN_FRAME_MS) return
    this.lastFrame = now
    analyser.getFloatTimeDomainData(this.buffer)
    const events: TrackerEvent[] = []
    const frame = tracker.process(this.buffer, now, events)
    this.emit(events)
    for (const l of this.levelListeners) l(frame)
  }

  private emit(events: readonly TrackerEvent[]): void {
    for (const e of events) {
      if (e.type === 'on') {
        if (this.callbacks.ignore?.(e.midi)) continue
        this.reported.add(e.midi)
        this.callbacks.onNoteOn(e.midi, e.velocity)
      } else if (this.reported.delete(e.midi)) {
        this.callbacks.onNoteOff(e.midi)
      }
    }
  }

  private setStatus(status: MicStatus): void {
    if (status === this.status) return
    this.status = status
    this.callbacks.onStatus(status)
  }
}
