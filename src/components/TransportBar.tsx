import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
  ZoomIn,
} from 'lucide-react'
import { IconButton } from './ui/IconButton'
import type { PlayerSnapshot, SongPlayer } from '../audio/songPlayer'
import { useSongTime } from '../hooks/useSongPlayer'

interface TransportBarProps {
  player: SongPlayer
  snapshot: PlayerSnapshot
  /** Keyboard zoom: the range it zooms to, e.g. "C3–C6". */
  zoomLabel: string
  zoomed: boolean
  onZoomChange: (on: boolean) => void
  focusMode: boolean
  onFocusPress: () => void
  /** Runs on click, after onFocusPress: fullscreen needs a click's user activation. */
  onFocusClick: () => void
}

/** Labels that collapse to icons on narrower tablets (they keep their aria-label). */
const COLLAPSE = 'hidden min-[1180px]:inline'
const LOOP_TINT = 'bg-accent/25 text-label ring-1 ring-accent'

function formatTime(s: number): string {
  const sec = Math.max(0, Math.floor(s + 1e-6))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/**
 * Transport: play, restart, count-in, the timeline scrubber with A-B loop, keyboard
 * zoom and focus mode. Stays on screen in focus mode so playback can be paused.
 */
export function TransportBar({
  player,
  snapshot,
  zoomLabel,
  zoomed,
  onZoomChange,
  focusMode,
  onFocusPress,
  onFocusClick,
}: TransportBarProps) {
  const { playing, duration, countIn, loopStart, loopEnd } = snapshot
  const hasLoop = loopStart !== null || loopEnd !== null

  return (
    <div
      role="toolbar"
      aria-label="Transport"
      className="glass flex items-center gap-2 rounded-sheet px-3 py-1.5"
    >
      <IconButton
        label={playing ? 'Pause' : 'Play'}
        icon={playing ? <Pause /> : <Play />}
        selected={playing}
        title={`${playing ? 'Pause' : 'Play'} (Space)`}
        aria-keyshortcuts="Space"
        onPress={() => player.toggle()}
        className="w-14"
      />
      <IconButton
        label="Restart"
        title="Restart (R)"
        aria-keyshortcuts="R Shift+R"
        icon={<RotateCcw />}
        onPress={() => player.restart()}
      />
      <IconButton
        label="Count-in"
        showLabel
        labelClassName={COLLAPSE}
        title="Count in 4 beats before playing"
        icon={<Timer />}
        selected={countIn}
        onPress={() => player.setCountIn(!countIn)}
      />

      <Divider />

      <Timeline player={player} duration={duration} loopStart={loopStart} loopEnd={loopEnd} />

      <div role="group" aria-label="A-B loop" className="flex shrink-0 items-center gap-2">
        <IconButton
          label={loopStart !== null ? `Loop start ${formatTime(loopStart)}. Set again` : 'Set loop start'}
          title="Set Start (A) at the playhead"
          icon={<LoopLetter>A</LoopLetter>}
          showLabel
          labelClassName="sr-only"
          selected={loopStart !== null}
          tint={LOOP_TINT}
          onPress={() => player.setLoopStart()}
        />
        <IconButton
          label={loopEnd !== null ? `Loop end ${formatTime(loopEnd)}. Set again` : 'Set loop end'}
          title="Set End (B) at the playhead"
          icon={<LoopLetter>B</LoopLetter>}
          showLabel
          labelClassName="sr-only"
          selected={loopEnd !== null}
          tint={LOOP_TINT}
          onPress={() => player.setLoopEnd()}
        />
        <IconButton
          label="Clear Loop"
          icon={<X />}
          disabled={!hasLoop}
          onPress={() => player.clearLoop()}
        />
      </div>

      <Divider />

      <IconButton
        label={`Zoom ${zoomLabel}`}
        showLabel
        labelClassName={COLLAPSE}
        title={zoomed ? 'Show all 61 keys' : `Zoom the keyboard to ${zoomLabel}`}
        icon={<ZoomIn />}
        selected={zoomed}
        onPress={() => onZoomChange(!zoomed)}
      />
      <IconButton
        label="Focus Mode"
        showLabel
        labelClassName={COLLAPSE}
        title="Full screen, and hide everything but the music while playing"
        icon={focusMode ? <Minimize2 /> : <Maximize2 />}
        selected={focusMode}
        onPress={onFocusPress}
        onClick={onFocusClick}
      />
    </div>
  )
}

function Divider() {
  return <span aria-hidden className="mx-0.5 h-7 w-px shrink-0 bg-separator" />
}

/** "A" / "B" glyph in the icon slot: a letter, so loop state never relies on color. */
function LoopLetter({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex size-5 items-center justify-center rounded-[5px] border-[1.75px] border-current text-caption leading-none font-bold">
      {children}
    </span>
  )
}

/**
 * Timeline scrubber with the A-B loop drawn on it. Pointer-down jumps right to the
 * spot (playback pauses while dragging and resumes on release). Keyboard: arrows
 * step 5 s, Home / End jump to the ends. The playhead moves by transform only.
 */
function Timeline({
  player,
  duration,
  loopStart,
  loopEnd,
}: {
  player: SongPlayer
  duration: number
  loopStart: number | null
  loopEnd: number | null
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<HTMLSpanElement>(null)
  const headRef = useRef<HTMLSpanElement>(null)
  const scrub = useRef<{ id: number; resume: boolean } | null>(null)

  const secondsSelect = useCallback((t: number) => Math.floor(Math.max(0, t)), [])
  const seconds = useSongTime(player, secondsSelect)

  useEffect(() => {
    const paint = (t: number) => {
      const p = duration > 0 ? Math.min(1, Math.max(0, t / duration)) : 0
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${p})`
      if (headRef.current) headRef.current.style.transform = `translateX(${p * 100}%)`
    }
    paint(player.time)
    return player.onTime(paint)
  }, [player, duration])

  const seekToPointer = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const p = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    player.seek(p * duration)
  }

  const pct = (t: number) => `${(Math.min(duration, Math.max(0, t)) / (duration || 1)) * 100}%`

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span className="w-10 shrink-0 text-right text-footnote font-semibold text-label tabular-nums">
        {formatTime(Math.min(seconds, duration))}
      </span>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Song position"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={seconds}
        aria-valuetext={`${formatTime(seconds)} of ${formatTime(duration)}${
          loopEnd !== null && loopStart !== null
            ? `, looping ${formatTime(loopStart)} to ${formatTime(loopEnd)}`
            : ''
        }`}
        className="relative h-11 min-w-24 flex-1 cursor-pointer touch-none"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          const resume = player.getSnapshot().playing
          if (resume) player.pause()
          scrub.current = { id: e.pointerId, resume }
          seekToPointer(e.clientX)
        }}
        onPointerMove={(e) => {
          if (scrub.current?.id === e.pointerId) seekToPointer(e.clientX)
        }}
        onPointerUp={(e) => {
          if (scrub.current?.id !== e.pointerId) return
          const { resume } = scrub.current
          scrub.current = null
          if (resume) player.play()
        }}
        onPointerCancel={(e) => {
          if (scrub.current?.id === e.pointerId) scrub.current = null
        }}
        onKeyDown={(e) => {
          const t = Math.max(0, player.time)
          const to =
            e.key === 'ArrowLeft' || e.key === 'ArrowDown'
              ? t - 5
              : e.key === 'ArrowRight' || e.key === 'ArrowUp'
                ? t + 5
                : e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                    ? duration
                    : null
          if (to === null) return
          e.preventDefault()
          player.seek(Math.min(duration, Math.max(0, to)))
        }}
      >
        {/* Track */}
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-fill">
          <span
            ref={fillRef}
            className="block h-full w-full origin-left rounded-full bg-label-secondary"
          />
        </span>
        {/* Loop region */}
        {loopStart !== null && loopEnd !== null && (
          <span
            aria-hidden
            className="absolute top-1/2 h-4 -translate-y-1/2 rounded-full border border-accent bg-accent/30"
            style={{ left: pct(loopStart), width: `calc(${pct(loopEnd)} - ${pct(loopStart)})` }}
          />
        )}
        {loopStart !== null && <LoopFlag at={pct(loopStart)} letter="A" />}
        {loopEnd !== null && <LoopFlag at={pct(loopEnd)} letter="B" />}
        {/* Playhead */}
        <span ref={headRef} aria-hidden className="pointer-events-none absolute inset-0">
          <span className="absolute top-1/2 left-0 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-label shadow-[0_2px_6px_rgb(0_0_0/0.5)]" />
        </span>
      </div>
      <span className="w-10 shrink-0 text-footnote font-semibold text-label-secondary tabular-nums">
        {formatTime(duration)}
      </span>
    </div>
  )
}

function LoopFlag({ at, letter }: { at: string; letter: string }) {
  return (
    <span
      aria-hidden
      className="absolute top-0 flex h-4 min-w-4 -translate-x-1/2 items-center justify-center rounded-[4px] bg-accent px-1 text-caption leading-none font-bold text-canvas"
      style={{ left: at }}
    >
      {letter}
    </span>
  )
}
