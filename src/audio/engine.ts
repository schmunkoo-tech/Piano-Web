import * as Tone from 'tone'

/**
 * Single audio path for every input source (touch, mouse, QWERTY, Web MIDI).
 * Uses an interactive, zero-lookahead context so notes sound on pointerdown.
 */
let synth: Tone.PolySynth | null = null
let starting: Promise<void> | null = null

function build(): Tone.PolySynth {
  Tone.setContext(new Tone.Context({ latencyHint: 'interactive', lookAhead: 0 }))
  const reverb = new Tone.Reverb({ decay: 1.8, wet: 0.18 }).toDestination()
  const s = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fattriangle', count: 2, spread: 12 },
    envelope: { attack: 0.004, decay: 0.35, sustain: 0.25, release: 1.1 },
    volume: -10,
  }).connect(reverb)
  s.maxPolyphony = 32
  return s
}

/** Call inside the first user gesture (pointerdown / keydown). Safe to call repeatedly. */
export function ensureAudio(): Promise<void> {
  if (!synth) synth = build()
  if (Tone.getContext().state === 'running') return Promise.resolve()
  starting ??= Tone.start().finally(() => {
    starting = null
  })
  return starting
}

export function noteOn(midi: number, velocity = 0.8): void {
  void ensureAudio()
  synth?.triggerAttack(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now(), velocity)
}

export function noteOff(midi: number): void {
  synth?.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now())
}

export function allNotesOff(): void {
  synth?.releaseAll()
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
