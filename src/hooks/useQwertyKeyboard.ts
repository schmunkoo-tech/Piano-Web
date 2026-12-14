import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIN_MIDI } from '../lib/notes'

/** One physical key of the QWERTY piano: `KeyboardEvent.code`, its printed label, and its semitone offset. */
interface QwertyKey {
  code: string
  label: string
  offset: number
}

/**
 * Standard "virtual piano" layout (GarageBand / OnlinePianist style), two rows:
 *   lower octave  Z X C V B N M   with  S D _ G H J  as the sharps (base … base+11)
 *   upper octave  Q W E R T Y U I O P  with  2 3 _ 5 6 7 _ 9 0  (base+12 … base+28)
 * Matched by `code`, so it sits on the same physical keys on AZERTY / QWERTZ boards.
 */
export const QWERTY_LAYOUT: readonly QwertyKey[] = [
  // Lower octave
  { code: 'KeyZ', label: 'Z', offset: 0 },
  { code: 'KeyS', label: 'S', offset: 1 },
  { code: 'KeyX', label: 'X', offset: 2 },
  { code: 'KeyD', label: 'D', offset: 3 },
  { code: 'KeyC', label: 'C', offset: 4 },
  { code: 'KeyV', label: 'V', offset: 5 },
  { code: 'KeyG', label: 'G', offset: 6 },
  { code: 'KeyB', label: 'B', offset: 7 },
  { code: 'KeyH', label: 'H', offset: 8 },
  { code: 'KeyN', label: 'N', offset: 9 },
  { code: 'KeyJ', label: 'J', offset: 10 },
  { code: 'KeyM', label: 'M', offset: 11 },
  // Upper octave and a third
  { code: 'KeyQ', label: 'Q', offset: 12 },
  { code: 'Digit2', label: '2', offset: 13 },
  { code: 'KeyW', label: 'W', offset: 14 },
  { code: 'Digit3', label: '3', offset: 15 },
  { code: 'KeyE', label: 'E', offset: 16 },
  { code: 'KeyR', label: 'R', offset: 17 },
  { code: 'Digit5', label: '5', offset: 18 },
  { code: 'KeyT', label: 'T', offset: 19 },
  { code: 'Digit6', label: '6', offset: 20 },
  { code: 'KeyY', label: 'Y', offset: 21 },
  { code: 'Digit7', label: '7', offset: 22 },
  { code: 'KeyU', label: 'U', offset: 23 },
  { code: 'KeyI', label: 'I', offset: 24 },
  { code: 'Digit9', label: '9', offset: 25 },
  { code: 'KeyO', label: 'O', offset: 26 },
  { code: 'Digit0', label: '0', offset: 27 },
  { code: 'KeyP', label: 'P', offset: 28 },
]

const OFFSET_BY_CODE = new Map(QWERTY_LAYOUT.map((k) => [k.code, k.offset]))
const SPAN = QWERTY_LAYOUT[QWERTY_LAYOUT.length - 1].offset

/** Lowest base is C2. Highest is C5, so Q…I reach C6–C7 (O and P fall off the top and stay silent). */
export const QWERTY_MIN_BASE = KEYBOARD_MIN_MIDI // C2
export const QWERTY_MAX_BASE = 72 // C5
const DEFAULT_BASE = 48 // C3: Z = C3, Q = C4, P = E5

const BASE_STORAGE_KEY = 'piano-web:qwerty-base'

function loadBase(): number {
  try {
    const n = Number(localStorage.getItem(BASE_STORAGE_KEY))
    return Number.isInteger(n) && n % 12 === 0 && n >= QWERTY_MIN_BASE && n <= QWERTY_MAX_BASE
      ? n
      : DEFAULT_BASE
  } catch {
    return DEFAULT_BASE
  }
}

function clampBase(n: number): number {
  return Math.min(QWERTY_MAX_BASE, Math.max(QWERTY_MIN_BASE, n))
}

/** Focus is in a text field: let the user type. */
export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
}

/** Focus is inside a modal (Add Song sheet, results, library popover): no notes. */
export function isInDialog(t: EventTarget | null): boolean {
  return t instanceof Element && !!t.closest('dialog, [role="dialog"], [aria-modal="true"]')
}

/** Controls that already use Left / Right (scrubber, sliders, segmented controls). */
function usesArrowKeys(t: EventTarget | null): boolean {
  return (
    t instanceof Element &&
    !!t.closest(
      'input, select, textarea, [role="slider"], [role="radio"], [role="radiogroup"], [role="tab"], [role="tablist"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"]',
    )
  )
}

interface Options {
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
  enabled?: boolean
}

/**
 * QWERTY fallback: a two-row virtual piano (see QWERTY_LAYOUT).
 * `-` / `=` (or Left / Right arrows when no slider or segmented control has focus)
 * shift the mapped range by an octave across C2–C7.
 *
 * Held keys sustain: auto-repeat keydowns are ignored, and each key remembers the
 * note it started so an octave shift mid-hold still releases the right note.
 */
export function useQwertyKeyboard({ onNoteOn, onNoteOff, enabled = true }: Options) {
  const [baseMidi, setBase] = useState(loadBase)
  /** Set once a mapped key is played, so the controls can appear on touch-first devices too. */
  const [used, setUsed] = useState(false)
  const baseRef = useRef(baseMidi)
  const held = useRef(new Map<string, number>())
  const handlers = useRef({ onNoteOn, onNoteOff })
  useLayoutEffect(() => {
    baseRef.current = baseMidi
    handlers.current = { onNoteOn, onNoteOff }
  })

  const setBaseMidi = useCallback((next: number | ((b: number) => number)) => {
    setBase((b) => {
      const n = clampBase(typeof next === 'function' ? next(b) : next)
      try {
        localStorage.setItem(BASE_STORAGE_KEY, String(n))
      } catch {
        // Private mode: the octave just isn't remembered.
      }
      return n
    })
  }, [])
  const shiftOctave = useCallback((dir: -1 | 1) => setBaseMidi((b) => b + dir * 12), [setBaseMidi])

  useEffect(() => {
    if (!enabled) return

    const down = (e: KeyboardEvent) => {
      // Shift is left free for app shortcuts (Shift+R restart, Shift+W Wait Mode).
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (isTypingTarget(e.target) || isInDialog(e.target)) return

      const offset = OFFSET_BY_CODE.get(e.code)
      if (offset !== undefined) {
        // Swallow auto-repeat too, so a held key neither re-triggers nor types.
        e.preventDefault()
        if (e.repeat || held.current.has(e.code)) return
        const midi = baseRef.current + offset
        if (midi > KEYBOARD_MAX_MIDI) return // above C7 at the top octave
        held.current.set(e.code, midi)
        setUsed(true)
        handlers.current.onNoteOn(midi, 0.8)
        return
      }

      const isArrow = e.code === 'ArrowLeft' || e.code === 'ArrowRight'
      if (isArrow && usesArrowKeys(e.target)) return
      const dir =
        e.code === 'Minus' || e.code === 'ArrowLeft'
          ? -1
          : e.code === 'Equal' || e.code === 'ArrowRight'
            ? 1
            : 0
      if (dir === 0) return
      e.preventDefault()
      if (e.repeat) return
      setBaseMidi((b) => b + dir * 12)
    }

    const up = (e: KeyboardEvent) => {
      const midi = held.current.get(e.code)
      if (midi === undefined) return
      held.current.delete(e.code)
      handlers.current.onNoteOff(midi)
    }

    const releaseAll = () => {
      held.current.forEach((midi) => handlers.current.onNoteOff(midi))
      held.current.clear()
    }

    // Focus moving into a text field or a dialog mid-hold ends the notes there.
    const onFocusIn = (e: FocusEvent) => {
      if (isTypingTarget(e.target) || isInDialog(e.target)) releaseAll()
    }

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', releaseAll)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', releaseAll)
      document.removeEventListener('focusin', onFocusIn)
      releaseAll()
    }
  }, [enabled, setBaseMidi])

  /** midi → printed key label, for the on-screen hints and range highlight. */
  const mapped = useMemo(() => {
    const map = new Map<number, string>()
    for (const k of QWERTY_LAYOUT) {
      const midi = baseMidi + k.offset
      if (midi <= KEYBOARD_MAX_MIDI) map.set(midi, k.label)
    }
    return map
  }, [baseMidi])

  return {
    baseMidi,
    setBaseMidi,
    shiftOctave,
    mapped,
    /** Highest mapped note (E of the octave above the upper row's C, capped at C7). */
    topMidi: Math.min(KEYBOARD_MAX_MIDI, baseMidi + SPAN),
    canShiftDown: baseMidi > QWERTY_MIN_BASE,
    canShiftUp: baseMidi < QWERTY_MAX_BASE,
    used,
  }
}
