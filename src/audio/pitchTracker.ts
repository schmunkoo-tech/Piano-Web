import { PitchDetector } from 'pitchy'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIN_MIDI } from '../lib/notes'

/**
 * Turns raw microphone frames into clean note-on / note-off events for one note at a
 * time (monophonic). Pure logic, no Web Audio: `micInput.ts` feeds it frames from an
 * AnalyserNode, and it can be tested with synthetic audio.
 *
 * Pipeline per frame:
 * 1. Level + noise gate. The gate sits a margin above an adaptive noise floor (and
 *    never below an absolute minimum), with hysteresis, so room noise, fans and
 *    talking at a distance don't open it.
 * 2. Pitch via the McLeod Pitch Method (`pitchy`), kept only when the waveform is
 *    clearly periodic (clarity) and inside the 61-key range.
 * 3. Debounce: a new note must hold for `debounceMs` before it is emitted, and the
 *    octave is chosen by majority vote over that window.
 * 4. Octave guard: while a note sounds, readings an octave (or two) away from it are
 *    treated as the same note unless a fresh attack (onset) was heard. Low piano
 *    notes often read an octave high for a few frames; this stops the flicker.
 * 5. Re-strikes: a sharp level jump while the same pitch is sounding re-triggers it,
 *    so repeated notes (C C G G…) each count.
 * 6. Held-note guard (external speakers): while a key is held, its overtones, level
 *    wobble from the speaker and room, and brief dropouts in clarity must not fire
 *    it again. A re-strike needs a bigger jump and a minimum gap, a different pitch
 *    without a fresh attack needs a longer, steadier read, and a note that drops out
 *    and comes straight back without an attack is not a new press.
 *
 * `sensitivity` (0–1, default 0.5) moves the noise gate and the pitch-clarity bar
 * together: lower it for loud speakers or noisy rooms, raise it for a quiet piano
 * far from the tablet.
 */

export type TrackerEvent =
  | { type: 'on'; midi: number; velocity: number }
  | { type: 'off'; midi: number }

export interface TrackerFrame {
  /** RMS level in dBFS. */
  db: number
  /** 0–1 for a level meter (-60…-10 dBFS). */
  level: number
  /** Level is above the noise gate. */
  gateOpen: boolean
  /** Where the gate opens, in dBFS, and on the meter's 0–1 scale. */
  gateDb: number
  gateLevel: number
  /** Raw (unsmoothed) detected note this frame, or null. */
  rawMidi: number | null
  /** Note currently reported as sounding, after smoothing. */
  activeMidi: number | null
}

export interface PitchTrackerOptions {
  sampleRate: number
  /** Samples per analysis frame. 2048 covers ~3 periods of C2 at 48 kHz. */
  frameSize?: number
  /** A new note must be stable this long before it fires. */
  debounceMs?: number
  /** 0 (only loud, clear notes) … 1 (picks up soft playing). Default 0.5. */
  sensitivity?: number
}

export const DEFAULT_SENSITIVITY = 0.5

/** Never open the gate below this level, however quiet the room. */
const ABS_GATE_DB = -54
/** The gate opens this far above the measured noise floor. */
const GATE_MARGIN_DB = 12
/** Hysteresis: a sounding note holds until the level drops this far below the gate. */
const GATE_HYSTERESIS_DB = 5
/** How fast the noise floor may rise (dB per second); it falls quickly. */
const FLOOR_RISE_DB_PER_S = 4
const FLOOR_INIT_DB = -62
/** MPM clarity needed to start a note (at default sensitivity) / to keep reading one. */
const CLARITY_ON = 0.88
const CLARITY_HOLD = 0.78
/** A note ends after this long below the gate… */
const RELEASE_MS = 70
/** …or after this long without a clear pitch. */
const UNCLEAR_RELEASE_MS = 220
/** A level jump this big within `ONSET_LOOKBACK_MS` is a new attack. */
const ONSET_RISE_DB = 6
const ONSET_LOOKBACK_MS = 60
/** After an attack, wait for the level to fall this far from its peak before the next. */
const ONSET_REARM_DB = 1.5
/** A candidate that disappears for longer than this starts over. */
const CANDIDATE_GAP_MS = 40
/** Accept readings up to this far outside the keyboard (semitones) before folding. */
const RANGE_SLACK = 0.5
/** A re-strike of the held note can't come sooner than this after the last one. */
const RESTRIKE_MIN_MS = 150
/** A re-strike of the held note needs a bigger jump than a fresh note (at default). */
const RESTRIKE_EXTRA_DB = 3
/** Without a fresh attack, a different pitch must hold this many times longer. */
const LEGATO_DEBOUNCE_FACTOR = 2.5
/** A level jump this recent still counts as the attack of a different note. */
const ATTACK_MEMORY_MS = 150
/** A note that dropped out comes back within this window without an attack: not a new press. */
const REFIRE_GUARD_MS = 260
/** Readings this many semitones from a held note are its overtones (or an octave-low misread). */
const PARTIAL_OFFSETS = new Set([-24, -12, 12, 19, 24, 28, 31])
/** Below C2 there is only mains hum and rumble: ignore rather than fold up. */
const MIN_FREQ_HZ = 440 * 2 ** ((KEYBOARD_MIN_MIDI - RANGE_SLACK - 69) / 12)

function octaveRelated(a: number, b: number): boolean {
  const d = Math.abs(a - b)
  return d === 12 || d === 24
}

/** `m` is the held note itself, one of its overtones, or an octave-low misread of it. */
function partOf(m: number, held: number): boolean {
  return m === held || PARTIAL_OFFSETS.has(m - held)
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x))
}

/** Most common value; ties go to the lower note (octave errors usually read high). */
function vote(values: readonly number[]): number {
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best = values[0]
  let bestCount = 0
  for (const [v, c] of counts) {
    if (c > bestCount || (c === bestCount && v < best)) {
      best = v
      bestCount = c
    }
  }
  return best
}

export class PitchTracker {
  readonly frameSize: number
  private readonly sampleRate: number
  private readonly debounceMs: number
  private readonly detector: PitchDetector<Float32Array>
  private sensitivity = DEFAULT_SENSITIVITY

  private floorDb = FLOOR_INIT_DB
  private lastTime: number | null = null
  private gateOpen = false
  private history: Array<{ t: number; db: number }> = []
  private onsetArmed = true
  private onsetPeak = -Infinity
  /** An attack was heard and not yet resolved into a note. */
  private pendingOnset = false
  /** Last level jump of any size, even one too small to re-strike the held note. */
  private lastAttackAt = -Infinity

  private active: number | null = null
  /** When the active note last (re)fired. */
  private activeSince = 0
  /** The last note released, to catch a dropout that comes straight back. */
  private lastRelease: { midi: number; at: number } | null = null
  private candidate: { since: number; lastSeen: number; votes: number[] } | null = null
  private quietSince: number | null = null
  private unclearSince: number | null = null

  constructor({
    sampleRate,
    frameSize = 2048,
    debounceMs = 45,
    sensitivity = DEFAULT_SENSITIVITY,
  }: PitchTrackerOptions) {
    this.sampleRate = sampleRate
    this.frameSize = frameSize
    this.debounceMs = debounceMs
    this.detector = PitchDetector.forFloat32Array(frameSize)
    this.setSensitivity(sensitivity)
  }

  /** 0–1. Takes effect from the next frame. */
  setSensitivity(value: number): void {
    this.sensitivity = Number.isFinite(value) ? clamp01(value) : DEFAULT_SENSITIVITY
  }

  /** Offset from the default sensitivity: +0.5 (least sensitive) … −0.5 (most). */
  private get strictness(): number {
    return DEFAULT_SENSITIVITY - this.sensitivity
  }

  /** Never open the gate below this level (−66 … −42 dBFS). */
  private get absGateDb(): number {
    return ABS_GATE_DB + this.strictness * 24
  }

  /** How far above the room's noise floor the gate sits (8 … 16 dB). */
  private get gateMarginDb(): number {
    return GATE_MARGIN_DB + this.strictness * 8
  }

  /** Clarity needed to start a note (0.84 … 0.92). */
  private get clarityOn(): number {
    return CLARITY_ON + this.strictness * 0.08
  }

  /** Level jump that re-strikes the held note (7 … 11 dB). */
  private get restrikeRiseDb(): number {
    return ONSET_RISE_DB + RESTRIKE_EXTRA_DB + this.strictness * 4
  }

  /** Note currently reported as sounding. */
  get activeMidi(): number | null {
    return this.active
  }

  /** Release whatever is sounding (e.g. when the mic stops). */
  reset(): TrackerEvent[] {
    const events: TrackerEvent[] = []
    if (this.active !== null) events.push({ type: 'off', midi: this.active })
    this.active = null
    this.lastRelease = null
    this.candidate = null
    this.pendingOnset = false
    this.quietSince = null
    this.unclearSince = null
    this.history = []
    this.lastAttackAt = -Infinity
    this.gateOpen = false
    this.onsetArmed = true
    return events
  }

  /** Analyse one frame (`frameSize` samples, newest last) captured at `now` ms. */
  process(samples: Float32Array, now: number, events: TrackerEvent[] = []): TrackerFrame {
    const dt = this.lastTime === null ? 0 : Math.max(0, (now - this.lastTime) / 1000)
    this.lastTime = now

    let sum = 0
    for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
    const db = 20 * Math.log10(Math.sqrt(sum / samples.length) + 1e-9)

    const gateOn = Math.max(this.absGateDb, this.floorDb + this.gateMarginDb)
    const gateOff = gateOn - GATE_HYSTERESIS_DB
    this.gateOpen = this.gateOpen ? db >= gateOff : db >= gateOn

    // Attack detection: level jumped well above its recent minimum.
    this.history.push({ t: now, db })
    while (this.history.length && this.history[0].t < now - ONSET_LOOKBACK_MS) this.history.shift()
    let recentMin = db
    for (const h of this.history) recentMin = Math.min(recentMin, h.db)
    if (!this.onsetArmed) {
      // One attack per strike: re-arm once the level has peaked and started to fall.
      this.onsetPeak = Math.max(this.onsetPeak, db)
      if (db <= this.onsetPeak - ONSET_REARM_DB) this.onsetArmed = true
    } else if (db >= gateOn && db - recentMin >= ONSET_RISE_DB) {
      this.lastAttackAt = now
      // While a note is held, speaker and room wobble look like small attacks: only a
      // clear jump, a moment after the last strike, counts as a new one. A smaller
      // jump leaves the detector armed, since a real attack keeps rising for a frame
      // or two.
      const held = this.active !== null
      const restrike =
        !held || (db - recentMin >= this.restrikeRiseDb && now - this.activeSince >= RESTRIKE_MIN_MS)
      if (restrike) {
        this.onsetArmed = false
        this.onsetPeak = db
        this.pendingOnset = true
        this.candidate = null
        this.lastRelease = null
      }
    }

    // Pitch, only when the gate is open (saves work and ignores the noise floor).
    let rawMidi: number | null = null
    let clarity = 0
    if (this.gateOpen) {
      const [freq, c] = this.detector.findPitch(samples, this.sampleRate)
      clarity = c
      const needed = this.active === null ? this.clarityOn : CLARITY_HOLD
      if (c >= needed && freq >= MIN_FREQ_HZ) {
        let m = Math.round(69 + 12 * Math.log2(freq / 440))
        // Above C7 can only be a harmonic or an octave-shifted keyboard: fold it down.
        while (m > KEYBOARD_MAX_MIDI) m -= 12
        rawMidi = m
      }
    }

    // Noise floor follows the room while nothing musical is happening.
    if (this.active === null && (rawMidi === null || clarity < 0.6)) {
      if (db < this.floorDb) this.floorDb += (db - this.floorDb) * Math.min(1, dt * 8)
      else this.floorDb += Math.min(db - this.floorDb, FLOOR_RISE_DB_PER_S * dt)
    }

    if (rawMidi !== null) {
      this.quietSince = null
      this.unclearSince = null
      this.track(rawMidi, db, gateOn, now, events)
    } else {
      if (this.candidate && now - this.candidate.lastSeen > CANDIDATE_GAP_MS) this.candidate = null
      if (!this.gateOpen) {
        this.quietSince ??= now
        this.unclearSince = null
        if (this.active !== null && now - this.quietSince >= RELEASE_MS) this.release(events, now)
      } else {
        this.unclearSince ??= now
        if (this.active !== null && now - this.unclearSince >= UNCLEAR_RELEASE_MS) {
          this.release(events, now)
        }
      }
    }

    return {
      db,
      level: clamp01((db + 60) / 50),
      gateOpen: this.gateOpen,
      gateDb: gateOn,
      gateLevel: clamp01((gateOn + 60) / 50),
      rawMidi,
      activeMidi: this.active,
    }
  }

  private track(m: number, db: number, gateOn: number, now: number, events: TrackerEvent[]): void {
    const active = this.active
    // Same note (or an overtone / octave misread of it) still ringing, no new attack: hold.
    if (active !== null && !this.pendingOnset && partOf(m, active)) {
      this.candidate = null
      return
    }
    // The note just dropped out (speaker distortion, a dip in clarity) and is back
    // without a new attack: the key never came up, so don't press it again.
    const last = this.lastRelease
    if (
      active === null &&
      !this.pendingOnset &&
      last &&
      now - last.at < REFIRE_GUARD_MS &&
      partOf(m, last.midi)
    ) {
      // Still the same unbroken note: keep the guard up for as long as it rings.
      last.at = now
      this.candidate = null
      return
    }

    const c = this.candidate
    if (c && c.votes.some((v) => v === m || octaveRelated(v, m))) {
      c.votes.push(m)
      c.lastSeen = now
    } else {
      this.candidate = { since: now, lastSeen: now, votes: [m] }
      return
    }
    // Changing pitch with no attack heard (legato, or a resonance under a held note)
    // needs a longer, steadier read than a struck note.
    const attacked = this.pendingOnset || now - this.lastAttackAt <= ATTACK_MEMORY_MS
    const debounce =
      active !== null && !attacked ? this.debounceMs * LEGATO_DEBOUNCE_FACTOR : this.debounceMs
    if (now - c.since < debounce || c.votes.length < 2) return

    const midi = vote(c.votes)
    this.candidate = null
    this.pendingOnset = false
    if (midi < KEYBOARD_MIN_MIDI) return
    if (active !== null) events.push({ type: 'off', midi: active })
    const velocity = Math.min(1, Math.max(0.25, 0.35 + ((db - gateOn) / 30) * 0.65))
    events.push({ type: 'on', midi, velocity })
    this.active = midi
    this.activeSince = now
    this.lastRelease = null
  }

  private release(events: TrackerEvent[], now: number): void {
    if (this.active !== null) {
      events.push({ type: 'off', midi: this.active })
      this.lastRelease = { midi: this.active, at: now }
    }
    this.active = null
    this.candidate = null
    this.pendingOnset = false
  }
}
