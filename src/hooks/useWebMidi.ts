import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export type MidiStatus = 'unsupported' | 'idle' | 'connecting' | 'ready' | 'denied'

interface Options {
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
}

/**
 * Optional Web MIDI input. Never requests access on its own: call `connect()` from a
 * user tap. On browsers without Web MIDI (Safari / iPadOS) status is 'unsupported'
 * and the app keeps working with touch, mouse and QWERTY.
 */
export function useWebMidi({ onNoteOn, onNoteOff }: Options) {
  const supported = typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator
  const [status, setStatus] = useState<MidiStatus>(supported ? 'idle' : 'unsupported')
  const [inputs, setInputs] = useState<string[]>([])
  const access = useRef<MIDIAccess | null>(null)
  const handlers = useRef({ onNoteOn, onNoteOff })
  useLayoutEffect(() => {
    handlers.current = { onNoteOn, onNoteOff }
  })

  const onMessage = useCallback((e: MIDIMessageEvent) => {
    if (!e.data || e.data.length < 3) return
    const [statusByte, note, velocity] = e.data
    const type = statusByte & 0xf0
    if (type === 0x90 && velocity > 0) handlers.current.onNoteOn(note, velocity / 127)
    else if (type === 0x80 || (type === 0x90 && velocity === 0)) handlers.current.onNoteOff(note)
  }, [])

  const bindInputs = useCallback(() => {
    const a = access.current
    if (!a) return
    const names: string[] = []
    a.inputs.forEach((input) => {
      input.onmidimessage = onMessage
      names.push(input.name ?? 'MIDI Keyboard')
    })
    setInputs(names)
  }, [onMessage])

  const connect = useCallback(async () => {
    if (!supported) return
    setStatus('connecting')
    try {
      const a = await navigator.requestMIDIAccess()
      access.current = a
      a.onstatechange = bindInputs
      bindInputs()
      setStatus('ready')
    } catch {
      setStatus('denied')
    }
  }, [supported, bindInputs])

  /** Stop listening (when another input mode is picked). Access can be re-used later. */
  const disconnect = useCallback(() => {
    const a = access.current
    if (!a) return
    a.onstatechange = null
    a.inputs.forEach((input) => {
      input.onmidimessage = null
    })
    access.current = null
    setInputs([])
    setStatus(supported ? 'idle' : 'unsupported')
  }, [supported])

  useEffect(
    () => () => {
      access.current?.inputs.forEach((input) => {
        input.onmidimessage = null
      })
    },
    [],
  )

  return { status, inputs, connect, disconnect }
}
