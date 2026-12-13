import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIN_MIDI } from '../lib/notes'

/** GarageBand-style "musical typing" layout: semitone offsets from the base C. */
const KEY_OFFSETS: Record<string, number> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7,
  KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16,
}

const MIN_BASE = KEYBOARD_MIN_MIDI // C2
const MAX_BASE = KEYBOARD_MAX_MIDI - 12 // C6 (so K still lands on C7)

interface Options {
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
  enabled?: boolean
}

/** QWERTY fallback. Z / X shift the octave. Ignores typing inside form fields. */
export function useQwertyKeyboard({ onNoteOn, onNoteOff, enabled = true }: Options) {
  const [baseMidi, setBaseMidi] = useState(60) // C4
  const baseRef = useRef(baseMidi)
  const held = useRef(new Map<string, number>())
  const handlers = useRef({ onNoteOn, onNoteOff })
  useLayoutEffect(() => {
    baseRef.current = baseMidi
    handlers.current = { onNoteOn, onNoteOff }
  })

  useEffect(() => {
    if (!enabled) return
    const isTyping = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
    }

    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTyping(e)) return
      if (e.code === 'KeyZ') return setBaseMidi((b) => Math.max(MIN_BASE, b - 12))
      if (e.code === 'KeyX') return setBaseMidi((b) => Math.min(MAX_BASE, b + 12))
      const offset = KEY_OFFSETS[e.code]
      if (offset === undefined || held.current.has(e.code)) return
      e.preventDefault()
      const midi = Math.min(KEYBOARD_MAX_MIDI, baseRef.current + offset)
      held.current.set(e.code, midi)
      handlers.current.onNoteOn(midi, 0.8)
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

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', releaseAll)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', releaseAll)
      releaseAll()
    }
  }, [enabled])

  return { baseMidi, setBaseMidi }
}
