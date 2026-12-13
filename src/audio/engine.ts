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
}

export function noteOff(midi: number): void {
  synth?.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now())
}

export function allNotesOff(): void {
  synth?.releaseAll()
}

/** Song playback voice (auto-played notes). Silent until audio is unlocked. */
export function playbackNoteOn(midi: number, velocity = 0.7): void {
  if (!playbackSynth || Tone.getContext().state !== 'running') return
  playbackSynth.triggerAttack(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now(), velocity)
}

export function playbackNoteOff(midi: number): void {
  playbackSynth?.triggerRelease(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now())
}

export function playbackAllOff(): void {
  playbackSynth?.releaseAll()
}

/**
 * Metronome click, `delay` seconds from now (scheduled on the audio clock so the
 * count-in stays steady even when a frame is late). Beat 1 is accented higher.
 */
export function metronomeClick(accent: boolean, delay = 0): void {
  if (!clickSynth || Tone.getContext().state !== 'running') return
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
