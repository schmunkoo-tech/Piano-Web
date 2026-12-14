import { useEffect, useId, useRef } from 'react'
import {
  AudioLines,
  Check,
  CircleAlert,
  Mic,
  MicOff,
  Pointer,
  SlidersHorizontal,
  Usb,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { SegmentedControl } from './ui/SegmentedControl'
import { IconButton } from './ui/IconButton'
import { Popover } from './ui/Popover'
import type { MicControls } from '../hooks/useMicInput'
import type { MidiStatus } from '../hooks/useWebMidi'
import { midiToPitch } from '../lib/notes'

export type InputMode = 'touch' | 'mic' | 'midi'

/** Mic Mode's last judged note: did it match the Wait Mode target? */
export interface MicVerdict {
  midi: number
  verdict: 'match' | 'miss'
  /** performance.now() when it was heard, to restart the feedback animation. */
  at: number
}

const INPUTS = [
  { value: 'touch', label: 'Touch', icon: <Pointer /> },
  { value: 'mic', label: 'Mic', icon: <Mic /> },
  { value: 'midi', label: 'MIDI', icon: <Usb /> },
] as const

interface InputModeControlProps {
  mode: InputMode
  onModeChange: (mode: InputMode) => void
  mic: MicControls
  /** Right / wrong feedback for the note the mic is hearing. */
  micVerdict: MicVerdict | null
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
  micVerdict,
  micAppSound,
  onMicAppSoundChange,
  midiStatus,
  midiDevice,
  onMidiConnect,
}: InputModeControlProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <SegmentedControl
        label="Input"
        segments={INPUTS}
        value={mode}
        onChange={onModeChange}
        compact="narrow"
      />
      {mode === 'mic' && (
        <MicStatusChip
          mic={mic}
          verdict={micVerdict}
          appSound={micAppSound}
          onAppSoundChange={onMicAppSoundChange}
        />
      )}
      {mode === 'midi' && (
        <MidiStatusChip status={midiStatus} device={midiDevice} onConnect={onMidiConnect} />
      )}
    </div>
  )
}

/** Inline slider from this width up; below it, a button opens it in a popover. */
const INLINE_SLIDER = 'hidden min-[1260px]:flex'
const SLIDER_BUTTON = 'min-[1260px]:hidden'

function MicStatusChip({
  mic,
  verdict,
  appSound,
  onAppSoundChange,
}: {
  mic: MicControls
  verdict: MicVerdict | null
  appSound: boolean
  onAppSoundChange: (on: boolean) => void
}) {
  const { status, note } = mic
  const listening = status === 'listening'
  // Feedback for the note being heard (or the one just heard, while it lingers).
  const judged = verdict && (note === null || note === verdict.midi) ? verdict : null
  const shown = note ?? judged?.midi ?? null
  return (
    <div className="popover-in flex h-11 shrink-0 items-center gap-1 rounded-control bg-fill-secondary pl-3">
      {listening ? (
        <>
          <LevelMeter subscribe={mic.subscribeLevel} />
          <span
            role="status"
            aria-live="off"
            className="ml-1.5 inline-flex min-w-[3.25rem] items-center text-subheadline font-semibold tabular-nums min-[1180px]:min-w-[6.75rem]"
          >
            {shown === null ? (
              <>
                <span className="hidden font-medium text-label-secondary min-[1180px]:inline">
                  Listening…
                </span>
                <span className="text-label-secondary min-[1180px]:hidden">…</span>
              </>
            ) : judged ? (
              <VerdictPill key={judged.at} verdict={judged} />
            ) : (
              <>
                <span className="hidden font-medium text-label-secondary min-[1180px]:inline">
                  Listening:&nbsp;
                </span>
                {midiToPitch(shown)}
              </>
            )}
          </span>
        </>
      ) : (
        <MicProblem status={status} onRetry={mic.start} onResume={mic.resume} />
      )}
      <span className={`${INLINE_SLIDER} items-center`}>
        <SensitivitySlider mic={mic} className="w-28" />
      </span>
      <Popover
        label="Mic sensitivity"
        icon={<SlidersHorizontal />}
        width={300}
        className={SLIDER_BUTTON}
      >
        <SensitivityPanel mic={mic} />
      </Popover>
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

/**
 * Green check for the Wait Mode target, amber alert for a different note. Shape and
 * words carry the meaning too, never color alone.
 */
function VerdictPill({ verdict }: { verdict: MicVerdict }) {
  const match = verdict.verdict === 'match'
  return (
    <span
      className={`beat-pop -my-1 inline-flex h-7 items-center gap-1 rounded-full pr-2.5 pl-1.5 ${
        match ? 'bg-success/20 text-success' : 'bg-warning/20 text-warning'
      }`}
    >
      {match ? (
        <Check aria-hidden className="size-4 stroke-[2.5]" />
      ) : (
        <CircleAlert aria-hidden className="size-4 stroke-2" />
      )}
      <span className="sr-only">{match ? 'Correct: ' : 'Not the target: '}</span>
      {midiToPitch(verdict.midi)}
    </span>
  )
}

/** Shown as the slider's value, so the setting reads in words, not just a position. */
function sensitivityLabel(v: number): string {
  return v < 0.3 ? 'Low' : v < 0.7 ? 'Medium' : 'High'
}

/** The noise-gate slider: lower ignores louder sounds (speakers, a noisy room). */
function SensitivitySlider({ mic, className = '' }: { mic: MicControls; className?: string }) {
  const pct = Math.round(mic.sensitivity * 100)
  return (
    <label className="flex items-center gap-1.5" title="Mic sensitivity (noise gate)">
      <AudioLines aria-hidden className="size-[18px] shrink-0 stroke-2 text-label-secondary" />
      <span className="sr-only">Mic sensitivity</span>
      <input
        type="range"
        className={`range-slider ${className}`}
        min={0}
        max={100}
        step={5}
        value={pct}
        aria-valuetext={`${sensitivityLabel(mic.sensitivity)}, ${pct} percent`}
        style={{ ['--fill' as string]: `${pct}%` }}
        onChange={(e) => mic.setSensitivity(Number(e.currentTarget.value) / 100)}
      />
    </label>
  )
}

/** Popover version: the slider with a live meter that shows where the gate sits. */
function SensitivityPanel({ mic }: { mic: MicControls }) {
  const hintId = useId()
  return (
    <div className="flex flex-col gap-2" aria-describedby={hintId}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-headline font-semibold">Mic Sensitivity</h2>
        <span className="text-subheadline font-semibold text-label-secondary">
          {sensitivityLabel(mic.sensitivity)}
        </span>
      </div>
      <SensitivitySlider mic={mic} className="min-w-0 flex-1" />
      <GateMeter subscribe={mic.subscribeLevel} />
      <p id={hintId} className="text-footnote text-label-secondary">
        Lower it if speakers or room noise play notes you didn’t press. Raise it if soft
        notes are missed. Sound must pass the white line to count.
      </p>
    </div>
  )
}

/** A horizontal level bar with the noise-gate threshold drawn on it. */
function GateMeter({ subscribe }: { subscribe: MicControls['subscribeLevel'] }) {
  const fillRef = useRef<HTMLSpanElement>(null)
  const gateRef = useRef<HTMLSpanElement>(null)
  useEffect(
    () =>
      subscribe((frame) => {
        const fill = fillRef.current
        const gate = gateRef.current
        if (!fill || !gate) return
        fill.style.transform = `scaleX(${frame.level})`
        fill.dataset.gate = frame.gateOpen ? 'open' : 'closed'
        gate.style.transform = `translateX(${frame.gateLevel * 100}%)`
      }),
    [subscribe],
  )
  return (
    <span aria-hidden className="relative block h-2 overflow-hidden rounded-full bg-fill">
      <span
        ref={fillRef}
        data-gate="closed"
        className="absolute inset-0 origin-left scale-x-0 rounded-full bg-label-tertiary data-[gate=open]:bg-success"
      />
      <span ref={gateRef} className="absolute inset-0">
        <span className="absolute inset-y-0 left-0 w-0.5 -translate-x-1/2 bg-label" />
      </span>
    </span>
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
