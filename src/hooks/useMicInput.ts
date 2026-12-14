import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type LevelListener, MicInput, type MicStatus, isMicSupported } from '../audio/micInput'
import { DEFAULT_SENSITIVITY } from '../audio/pitchTracker'

const SENSITIVITY_STORAGE_KEY = 'piano-web:mic-sensitivity'

function loadSensitivity(): number {
  try {
    const v = Number(localStorage.getItem(SENSITIVITY_STORAGE_KEY))
    return localStorage.getItem(SENSITIVITY_STORAGE_KEY) !== null && Number.isFinite(v)
      ? Math.min(1, Math.max(0, v))
      : DEFAULT_SENSITIVITY
  } catch {
    return DEFAULT_SENSITIVITY
  }
}

interface Options {
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
  /** Drop a detected note (e.g. the app's own speakers are playing it). */
  ignore?: (midi: number) => boolean
}

/**
 * Mic Mode as a hook. The mic stays off until `start()` is called from a tap, and
 * is released on `stop()` or unmount. `note` is the note currently heard.
 * `sensitivity` (0–1, remembered on this device) sets the noise gate.
 */
export function useMicInput({ onNoteOn, onNoteOff, ignore }: Options) {
  const supported = isMicSupported()
  const [status, setStatus] = useState<MicStatus>(supported ? 'off' : 'unsupported')
  const [note, setNote] = useState<number | null>(null)
  const [sensitivity, setSensitivityState] = useState(loadSensitivity)
  const sensitivityRef = useRef(sensitivity)
  const handlers = useRef({ onNoteOn, onNoteOff, ignore })
  useLayoutEffect(() => {
    handlers.current = { onNoteOn, onNoteOff, ignore }
  })

  const micRef = useRef<MicInput | null>(null)
  const getMic = useCallback(() => {
    micRef.current ??= new MicInput({
      onNoteOn: (midi, velocity) => {
        setNote(midi)
        handlers.current.onNoteOn(midi, velocity)
      },
      onNoteOff: (midi) => {
        setNote((n) => (n === midi ? null : n))
        handlers.current.onNoteOff(midi)
      },
      onStatus: setStatus,
      ignore: (midi) => handlers.current.ignore?.(midi) ?? false,
    })
    micRef.current.setSensitivity(sensitivityRef.current)
    return micRef.current
  }, [])

  const start = useCallback(() => getMic().start(), [getMic])
  const resume = useCallback(() => getMic().resume(), [getMic])
  const stop = useCallback(() => {
    micRef.current?.stop()
    setNote(null)
  }, [])
  const subscribeLevel = useCallback(
    (listener: LevelListener) => getMic().subscribeLevel(listener),
    [getMic],
  )

  const setSensitivity = useCallback((value: number) => {
    const v = Math.min(1, Math.max(0, value))
    sensitivityRef.current = v
    setSensitivityState(v)
    micRef.current?.setSensitivity(v)
    try {
      localStorage.setItem(SENSITIVITY_STORAGE_KEY, String(v))
    } catch {
      // Private mode: the setting lasts until the page closes.
    }
  }, [])

  useEffect(() => () => micRef.current?.stop(), [])

  return {
    supported,
    status,
    note,
    sensitivity,
    setSensitivity,
    start,
    stop,
    resume,
    subscribeLevel,
  }
}

export type MicControls = ReturnType<typeof useMicInput>
