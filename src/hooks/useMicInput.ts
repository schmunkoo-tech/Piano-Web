import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { type LevelListener, MicInput, type MicStatus, isMicSupported } from '../audio/micInput'

interface Options {
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
  /** Drop a detected note (e.g. the app's own speakers are playing it). */
  ignore?: (midi: number) => boolean
}

/**
 * Mic Mode as a hook. The mic stays off until `start()` is called from a tap, and
 * is released on `stop()` or unmount. `note` is the note currently heard.
 */
export function useMicInput({ onNoteOn, onNoteOff, ignore }: Options) {
  const supported = isMicSupported()
  const [status, setStatus] = useState<MicStatus>(supported ? 'off' : 'unsupported')
  const [note, setNote] = useState<number | null>(null)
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

  useEffect(() => () => micRef.current?.stop(), [])

  return { supported, status, note, start, stop, resume, subscribeLevel }
}

export type MicControls = ReturnType<typeof useMicInput>
