import * as Tone from 'tone'

/**
 * Single audio path for every input source (touch, mouse, QWERTY, Web MIDI).
 * Uses an interactive, zero-lookahead context so notes sound on pointerdown.
 */
let synth: Tone.PolySynth | null = null
/** Separate voice bank for song playback so it never steals or releases the player's notes. */
let playbackSynth: Tone.PolySynth | null = null
/** Dry, short click for the count-in metronome. */
let clickSynth: Tone.Synth | null = null
let starting: Promise<void> | null = null
/** Mic Mode silences the app so the microphone doesn't hear the tablet's speakers. */
let muted = false

/**
 * Echo guard for Mic Mode with app sound on: which notes the speakers are playing
 * right now (or still ringing out). midi -> held count / ring-out deadline (ms).
 */
const held = new Map<number, number>()
const ringingUntil = new Map<number, number>()
/** Synth release (1.1 s) plus the reverb tail, roughly. */
const RING_OUT_MS = 1400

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

function makeSynth(volume: number, out: Tone.ToneAudioNode): Tone.PolySynth {
  const s = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fattriangle', count: 2, spread: 12 },
    envelope: { attack: 0.004, decay: 0.35, sustain: 0.25, release: 1.1 },
    volume,
  }).connect(out)
  s.maxPolyphony = 32
  return s
}

function build(): void {
  Tone.setContext(new Tone.Context({ latencyHint: 'interactive', lookAhead: 0 }))
  const reverb = new Tone.Reverb({ decay: 1.8, wet: 0.18 }).toDestination()
  synth = makeSynth(-10, reverb)
  playbackSynth = makeSynth(-13, reverb)
  clickSynth = new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.03 },
    volume: -6,
  }).toDestination()
  Tone.getDestination().mute = muted
}

/** Mute or unmute everything the app plays (keys, song playback, metronome). */
export function setAppSoundMuted(on: boolean): void {
  muted = on
  if (synth) Tone.getDestination().mute = on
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

/** Call inside the first user gesture (pointerdown / keydown). Safe to call repeatedly. */
export function ensureAudio(): Promise<void> {
  if (!synth) build()
  if (Tone.getContext().state === 'running') return Promise.resolve()
  starting ??= Tone.start().finally(() => {
    starting = null
  })
  return starting
}

export function noteOn(midi: number, velocity = 0.8): void {
  void ensureAudio()
  synth?.triggerAttack(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now(), velocity)
  hold(midi)
}

export function noteOff(midi: number): void {
  synth?.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now())
  if (held.has(midi)) letRing(midi)
}

export function allNotesOff(): void {
  synth?.releaseAll()
  releaseAllHeld()
}

/** Song playback voice (auto-played notes). Silent until audio is unlocked. */
export function playbackNoteOn(midi: number, velocity = 0.7): void {
  if (!playbackSynth || Tone.getContext().state !== 'running') return
  playbackSynth.triggerAttack(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now(), velocity)
  hold(midi)
}

export function playbackNoteOff(midi: number): void {
  playbackSynth?.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now())
  if (held.has(midi)) letRing(midi)
}

export function playbackAllOff(): void {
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

/**
 * iPadOS only unlocks audio on certain gestures (touchend / pointerup), not touch
 * pointerdown. Listen for the first of any of them so the keyboard is ready.
 */
export function unlockAudioOnFirstGesture(): void {
  const events = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const
  const unlock = () => {
    void ensureAudio().then(() => {
      if (Tone.getContext().state === 'running') {
        events.forEach((ev) => window.removeEventListener(ev, unlock, true))
      }
    })
  }
  events.forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }))
}
