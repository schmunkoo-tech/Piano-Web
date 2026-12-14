/**
 * Single audio path for every input source (touch, mouse, QWERTY, Web MIDI).
 * Uses an interactive, zero-lookahead context so notes sound on pointerdown.
 *
 * Sound: a sampled acoustic grand (Salamander Grand Piano, CC-BY 3.0) through a
 * subtle reverb and a limiter. The samples are self-hosted in public/audio/salamander/
 * and cached by the service worker (public/sw.js) so the installed iPad app works
 * offline. Until they are decoded, or if they cannot load, a lightweight synth plays
 * instead, so the keyboard is never silent.
 */
import * as Tone from 'tone'

export type PianoStatus = 'loading' | 'ready' | 'fallback'

/** C2..C7 every minor third (the keyboard's range), as Salamander names them. */
const SAMPLE_FILES = [
  ...[2, 3, 4, 5, 6].flatMap((oct) => ['C', 'Ds', 'Fs', 'A'].map((n) => `${n}${oct}`)),
  'C7',
]
/** Self-hosted copy first (same origin, works offline), then the Tone.js CDN. */
const SAMPLE_BASES = [
  `${import.meta.env.BASE_URL}audio/salamander/`,
  'https://tonejs.github.io/audio/salamander/',
]
const SAMPLE_TIMEOUT_MS = 20_000

/** Sampled piano for the player's keys, and a separate one for song playback. */
let sampler: Tone.Sampler | null = null
let playbackSampler: Tone.Sampler | null = null
/** Fallback voices: used while samples load, and if they fail (offline, blocked). */
let synth: Tone.PolySynth | null = null
/** Separate voice bank for song playback so it never steals or releases the player's notes. */
let playbackSynth: Tone.PolySynth | null = null
/** Dry, short click for the count-in metronome. */
let clickSynth: Tone.Synth | null = null
/** Reverb send that every piano voice plays into. */
let pianoOut: Tone.ToneAudioNode | null = null
/** Decoded samples ("D#4" -> buffer), shared by both samplers. */
let sampleBuffers: Record<string, AudioBuffer> | null = null
/**
 * Decodes the samples before the first gesture without creating the live audio
 * context (iPadOS and Chrome want that created inside a gesture). AudioBuffers
 * are not tied to a context, so the live one plays them as is.
 */
let decoder: OfflineAudioContext | null = null
let built = false
let starting: Promise<void> | null = null
let loading: Promise<void> | null = null
/** Mic Mode silences the app so the microphone doesn't hear the tablet's speakers. */
let muted = false

let status: PianoStatus = 'loading'
const statusListeners = new Set<() => void>()

function setStatus(next: PianoStatus): void {
  if (status === next) return
  status = next
  statusListeners.forEach((fn) => fn())
}

/** Sample loading state, for the top bar's "Loading Piano Samples…" indicator. */
export function getPianoStatus(): PianoStatus {
  return status
}

export function subscribePianoStatus(fn: () => void): () => void {
  statusListeners.add(fn)
  return () => statusListeners.delete(fn)
}

/**
 * Echo guard for Mic Mode with app sound on: which notes the speakers are playing
 * right now (or still ringing out). midi -> held count / ring-out deadline (ms).
 */
const held = new Map<number, number>()
const ringingUntil = new Map<number, number>()
/** Piano release (0.9 s) plus the audible part of the reverb tail, roughly. */
const RING_OUT_MS = 1500

function hold(midi: number): void {
  held.set(midi, (held.get(midi) ?? 0) + 1)
}

function letRing(midi: number, ms = RING_OUT_MS): void {
  const n = (held.get(midi) ?? 0) - 1
  if (n > 0) held.set(midi, n)
  else held.delete(midi)
  ringingUntil.set(midi, Math.max(ringingUntil.get(midi) ?? 0, performance.now() + ms))
}

function releaseAllHeld(): void {
  for (const midi of [...held.keys()]) {
    held.set(midi, 1)
    letRing(midi)
  }
}

function hz(midi: number): number {
  return Tone.Frequency(midi, 'midi').toFrequency()
}

function makeSynth(volume: number, out: Tone.ToneAudioNode): Tone.PolySynth {
  const s = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fattriangle', count: 2, spread: 12 },
    envelope: { attack: 0.004, decay: 0.35, sustain: 0.25, release: 1.1 },
    volume,
  }).connect(out)
  s.maxPolyphony = 32
  return s
}

/** Start a sample this far before its attack, so the trim never clips the transient. */
const ATTACK_PREROLL_S = 0.001
/** The attack starts where the waveform first reaches this fraction of its peak. */
const ATTACK_THRESHOLD = 0.004

/**
 * Drop the near-silence before the hammer strike. Depending on the browser's MP3
 * decoder, the Salamander files start 5–15 ms before the audible attack; on a key
 * press that reads as lag, so every sample starts right at its attack instead.
 */
function trimLeadingSilence(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c))
  let peak = 0
  for (const data of channels) for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  if (peak === 0) return buffer
  const threshold = peak * ATTACK_THRESHOLD
  let first = buffer.length
  for (const data of channels) {
    for (let i = 0; i < Math.min(first, data.length); i++) {
      if (Math.abs(data[i]) >= threshold) {
        first = i
        break
      }
    }
  }
  const start = Math.max(0, first - Math.round(ATTACK_PREROLL_S * buffer.sampleRate))
  if (start <= 0 || start >= buffer.length) return buffer
  const out = ctx.createBuffer(buffer.numberOfChannels, buffer.length - start, buffer.sampleRate)
  channels.forEach((data, c) => out.copyToChannel(data.subarray(start), c))
  return out
}

async function fetchSample(url: string): Promise<AudioBuffer> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), SAMPLE_TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: abort.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    decoder ??= new OfflineAudioContext(2, 1, 44_100)
    return trimLeadingSilence(decoder, await decoder.decodeAudioData(await res.arrayBuffer()))
  } finally {
    clearTimeout(timer)
  }
}

/** Every sample from the first source that serves them all, keyed "D#4" etc. */
async function fetchSamples(): Promise<Record<string, AudioBuffer>> {
  let lastError: unknown = null
  for (const base of SAMPLE_BASES) {
    try {
      const buffers = await Promise.all(SAMPLE_FILES.map((f) => fetchSample(`${base}${f}.mp3`)))
      return Object.fromEntries(SAMPLE_FILES.map((f, i) => [f.replace('s', '#'), buffers[i]]))
    } catch (err) {
      lastError = err
    }
  }
  throw lastError
}

/** Once both the samples and the audio graph exist, switch from synth to piano. */
function makeSamplers(): void {
  if (!pianoOut || !sampleBuffers || sampler) return
  const urls = sampleBuffers
  sampler = new Tone.Sampler({ urls, release: 0.9, volume: -1 }).connect(pianoOut)
  playbackSampler = new Tone.Sampler({ urls, release: 0.9, volume: -4 }).connect(pianoOut)
}

/** Load the grand piano. On failure stay on the synth, and retry once back online. */
function loadPiano(): Promise<void> {
  if (sampleBuffers) return Promise.resolve()
  loading ??= fetchSamples()
    .then((buffers) => {
      sampleBuffers = buffers
      makeSamplers()
      setStatus('ready')
    })
    .catch((err: unknown) => {
      console.warn('Piano samples unavailable, using the synth piano.', err)
      setStatus('fallback')
      window.addEventListener(
        'online',
        () => {
          setStatus('loading')
          void loadPiano()
        },
        { once: true },
      )
    })
    .finally(() => {
      loading = null
    })
  return loading
}

function build(): void {
  if (built) return
  built = true
  Tone.setContext(new Tone.Context({ latencyHint: 'interactive', lookAhead: 0 }))
  // Limiter last so stacked chords never clip on tablet speakers.
  const limiter = new Tone.Limiter(-1).toDestination()
  const reverb = new Tone.Reverb({ decay: 2.2, preDelay: 0.01, wet: 0.15 }).connect(limiter)
  pianoOut = reverb
  synth = makeSynth(-10, reverb)
  playbackSynth = makeSynth(-13, reverb)
  clickSynth = new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.03 },
    volume: -6,
  }).connect(limiter)
  Tone.getDestination().mute = muted
  makeSamplers()
  void loadPiano()
}

/**
 * Start downloading and decoding the piano samples at app start, so they are
 * usually ready before the first key press. Until then keys play on the synth.
 */
export function preloadPiano(): void {
  void loadPiano()
}

/** Mute or unmute everything the app plays (keys, song playback, metronome). */
export function setAppSoundMuted(on: boolean): void {
  muted = on
  if (built) Tone.getDestination().mute = on
}

/**
 * Whether the app's speakers are sounding `midi` (or its octave) right now. Always
 * false while muted. Mic Mode uses it to ignore the app's own notes.
 */
export function isAppSounding(midi: number): boolean {
  if (muted) return false
  const now = performance.now()
  for (const m of [midi, midi - 12, midi + 12]) {
    if (held.has(m) || (ringingUntil.get(m) ?? 0) > now) return true
  }
  return false
}

/**
 * Zero scheduling lookahead, so a key press sounds on the next audio render quantum
 * instead of ~100 ms later (Tone's default). The context is built with lookAhead 0;
 * this re-asserts it on every interaction in case anything swapped or reset it.
 */
function enforceZeroLookahead(): void {
  const ctx = Tone.getContext()
  if (ctx.lookAhead !== 0) ctx.lookAhead = 0
}

/** Call inside the first user gesture (pointerdown / keydown). Safe to call repeatedly. */
export function ensureAudio(): Promise<void> {
  build()
  enforceZeroLookahead()
  if (Tone.getContext().state === 'running') return Promise.resolve()
  starting ??= Tone.start().finally(() => {
    starting = null
  })
  return starting
}

export function noteOn(midi: number, velocity = 0.8): void {
  void ensureAudio()
  ;(sampler ?? synth)?.triggerAttack(hz(midi), Tone.now(), velocity)
  hold(midi)
}

export function noteOff(midi: number): void {
  // Release on both: the note may have started on the synth before samples loaded.
  const f = hz(midi)
  sampler?.triggerRelease(f, Tone.now())
  synth?.triggerRelease(f, Tone.now())
  if (held.has(midi)) letRing(midi)
}

export function allNotesOff(): void {
  sampler?.releaseAll()
  synth?.releaseAll()
  releaseAllHeld()
}

/** Song playback voice (auto-played notes). Silent until audio is unlocked. */
export function playbackNoteOn(midi: number, velocity = 0.7): void {
  if (!playbackSynth || Tone.getContext().state !== 'running') return
  ;(playbackSampler ?? playbackSynth).triggerAttack(hz(midi), Tone.now(), velocity)
  hold(midi)
}

export function playbackNoteOff(midi: number): void {
  const f = hz(midi)
  playbackSampler?.triggerRelease(f, Tone.now())
  playbackSynth?.triggerRelease(f, Tone.now())
  if (held.has(midi)) letRing(midi)
}

export function playbackAllOff(): void {
  playbackSampler?.releaseAll()
  playbackSynth?.releaseAll()
  releaseAllHeld()
}

/**
 * Metronome click, `delay` seconds from now (scheduled on the audio clock so the
 * count-in stays steady even when a frame is late). Beat 1 is accented higher.
 */
export function metronomeClick(accent: boolean, delay = 0): void {
  if (!clickSynth || Tone.getContext().state !== 'running') return
  // A6 / D6: inside the keyboard's range, so Mic Mode must not mistake it for a key.
  const clickMidi = accent ? 93 : 86
  hold(clickMidi)
  letRing(clickMidi, Math.max(0, delay) * 1000 + 250)
  clickSynth.triggerAttackRelease(
    accent ? 1760 : 1175,
    0.03,
    Tone.now() + Math.max(0, delay),
    accent ? 1 : 0.7,
  )
}

/** The audio clock (seconds), or null while audio is still locked or suspended. */
export function audioClock(): number | null {
  if (!built || Tone.getContext().state !== 'running') return null
  return Tone.now()
}

/**
 * iPadOS only unlocks audio on certain gestures (touchend / pointerup), not touch
 * pointerdown. Listen for the first of any of them so the keyboard is ready.
 */
export function unlockAudioOnFirstGesture(): void {
  const events = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const
  const unlock = () => {
    void ensureAudio().then(() => {
      enforceZeroLookahead()
      if (Tone.getContext().state === 'running') {
        events.forEach((ev) => window.removeEventListener(ev, unlock, true))
      }
    })
  }
  events.forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }))
}
