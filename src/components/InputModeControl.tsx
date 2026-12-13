import { useEffect, useRef } from 'react'
import { Mic, MicOff, Pointer, Usb, Volume2, VolumeX } from 'lucide-react'
import { SegmentedControl } from './ui/SegmentedControl'
import { IconButton } from './ui/IconButton'
import type { MicControls } from '../hooks/useMicInput'
import type { MidiStatus } from '../hooks/useWebMidi'
import { midiToPitch } from '../lib/notes'

export type InputMode = 'touch' | 'mic' | 'midi'

const INPUTS = [
  { value: 'touch', label: 'Touch', icon: <Pointer /> },
  { value: 'mic', label: 'Mic', icon: <Mic /> },
  { value: 'midi', label: 'MIDI', icon: <Usb /> },
] as const

interface InputModeControlProps {
  mode: InputMode
  onModeChange: (mode: InputMode) => void
  mic: MicControls
  /** Mic Mode override: keep the app's own sound on while listening. */
  micAppSound: boolean
  onMicAppSoundChange: (on: boolean) => void
  midiStatus: MidiStatus
  midiDevice: string | undefined
  onMidiConnect: () => void
}

/**
 * Top-bar input picker: Touch | Mic | MIDI, plus the live state of the picked source.
 * Touch, mouse and QWERTY keep working in every mode.
 */
export function InputModeControl({
  mode,
  onModeChange,
  mic,
  micAppSound,
  onMicAppSoundChange,
  midiStatus,
  midiDevice,
  onMidiConnect,
}: InputModeControlProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <SegmentedControl label="Input" segments={INPUTS} value={mode} onChange={onModeChange} />
      {mode === 'mic' && (
        <MicStatusChip mic={mic} appSound={micAppSound} onAppSoundChange={onMicAppSoundChange} />
      )}
      {mode === 'midi' && (
        <MidiStatusChip status={midiStatus} device={midiDevice} onConnect={onMidiConnect} />
      )}
    </div>
  )
}

function MicStatusChip({
  mic,
  appSound,
  onAppSoundChange,
}: {
  mic: MicControls
  appSound: boolean
  onAppSoundChange: (on: boolean) => void
}) {
  const { status, note } = mic
  const listening = status === 'listening'
  return (
    <div className="popover-in flex h-11 shrink-0 items-center gap-1 rounded-control bg-fill-secondary pl-3">
      {listening ? (
        <>
          <LevelMeter subscribe={mic.subscribeLevel} />
          <span
            role="status"
            aria-live="off"
            className="ml-1.5 min-w-[2.75rem] text-subheadline font-semibold tabular-nums min-[1180px]:min-w-[6.75rem]"
          >
            <span className="hidden font-medium text-label-secondary min-[1180px]:inline">
              {note === null ? 'Listening…' : 'Listening: '}
            </span>
            {note === null ? (
              <span className="text-label-secondary min-[1180px]:hidden">…</span>
            ) : (
              midiToPitch(note)
            )}
          </span>
        </>
      ) : (
        <MicProblem status={status} onRetry={mic.start} onResume={mic.resume} />
      )}
      <IconButton
        label={appSound ? 'App sound on while listening' : 'App sound muted while listening'}
        icon={appSound ? <Volume2 /> : <VolumeX />}
        selected={appSound}
        tint="bg-warning/20 text-warning"
        onPress={() => onAppSoundChange(!appSound)}
      />
    </div>
  )
}

function MicProblem({
  status,
  onRetry,
  onResume,
}: {
  status: MicControls['status']
  onRetry: () => Promise<void>
  onResume: () => Promise<void>
}) {
  if (status === 'starting' || status === 'off') {
    return (
      <span role="status" className="text-subheadline text-label-secondary">
        Allow mic…
      </span>
    )
  }
  if (status === 'suspended') {
    // iOS resumes audio only from a full tap (click), not from pointerdown.
    return (
      <button
        type="button"
        className="pressable -ml-1 min-h-11 rounded-control px-1 text-subheadline font-semibold text-accent"
        onClick={() => void onResume()}
      >
        Tap to listen
      </button>
    )
  }
  const text =
    status === 'denied' ? 'Mic blocked' : status === 'unsupported' ? 'No mic here' : 'Mic stopped'
  return (
    <button
      type="button"
      title={
        status === 'denied'
          ? 'Allow the microphone for this site in Settings, then tap to try again'
          : 'Tap to try again'
      }
      className="pressable -ml-1 inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-control px-1 text-subheadline font-semibold text-danger disabled:text-label-secondary"
      disabled={status === 'unsupported'}
      onClick={() => void onRetry()}
    >
      <MicOff aria-hidden className="size-[18px] stroke-2" />
      {text}
    </button>
  )
}

const BARS = 5

/** Five bars that grow with the mic level; they brighten once the noise gate opens. */
function LevelMeter({ subscribe }: { subscribe: MicControls['subscribeLevel'] }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let lit = -1
    let open = false
    return subscribe((frame) => {
      const el = ref.current
      if (!el) return
      // Light bars by level; written straight to the DOM, no re-render per frame.
      const n = Math.round(frame.level * BARS)
      if (n === lit && frame.gateOpen === open) return
      lit = n
      open = frame.gateOpen
      el.dataset.gate = open ? 'open' : 'closed'
      Array.from(el.children).forEach((bar, i) => {
        ;(bar as HTMLElement).dataset.lit = i < n ? 'true' : 'false'
      })
    })
  }, [subscribe])

  return (
    <span
      ref={ref}
      aria-hidden
      data-gate="closed"
      className="group flex h-5 items-end gap-[3px]"
    >
      {Array.from({ length: BARS }, (_, i) => (
        <span
          key={i}
          data-lit="false"
          style={{ height: `${8 + i * 3}px` }}
          className="w-[3px] rounded-full bg-fill transition-colors duration-75 data-[lit=true]:bg-label-secondary group-data-[gate=open]:data-[lit=true]:bg-success"
        />
      ))}
    </span>
  )
}

function MidiStatusChip({
  status,
  device,
  onConnect,
}: {
  status: MidiStatus
  device: string | undefined
  onConnect: () => void
}) {
  if (status === 'ready' || status === 'connecting' || status === 'unsupported') {
    const text =
      status === 'ready'
        ? (device ?? 'No MIDI device')
        : status === 'connecting'
          ? 'Connecting…'
          : 'No Web MIDI here'
    return (
      <span
        role="status"
        title={status === 'unsupported' ? 'This browser has no Web MIDI. Try Mic instead.' : undefined}
        className="popover-in inline-flex h-11 max-w-[11rem] items-center truncate rounded-control bg-fill-secondary px-3 text-subheadline text-label-secondary"
      >
        <span className="truncate">{text}</span>
      </span>
    )
  }
  return (
    <IconButton
      label={status === 'denied' ? 'Retry MIDI' : 'Connect MIDI'}
      showLabel
      icon={<Usb />}
      onPress={onConnect}
    />
  )
}
