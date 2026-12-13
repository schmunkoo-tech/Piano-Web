import { memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import type { Hand } from '../types/song'
import { KEYBOARD_MIDI, isBlackKey, midiToPitch, noteName } from '../lib/notes'
import { FULL_RANGE, WHITE_KEYS, whiteIndex, type KeyRange } from '../lib/keyboardRange'

interface PianoKeyboardProps {
  /** Notes currently held by the player (any input source). */
  pressed: ReadonlySet<number>
  /** Notes the song wants played next, colored by hand. */
  guide?: ReadonlyMap<number, Hand>
  showNoteNames?: boolean
  /** Visible white-key range. Omit for all 61 keys; a smaller range zooms in. */
  range?: KeyRange
  /** Keys the laptop keyboard currently plays (midi → key label). Marked with a thin accent bar. */
  qwerty?: ReadonlyMap<number, string>
  /** Print the QWERTY letter on each mapped key. */
  showQwertyHints?: boolean
  onNoteOn: (midi: number, velocity: number) => void
  onNoteOff: (midi: number) => void
}

const BLACK_KEYS = KEYBOARD_MIDI.filter(isBlackKey)
const WHITE_WIDTH = 100 / WHITE_KEYS.length // percent
const BLACK_WIDTH = WHITE_WIDTH * 0.62

/** Left edge (percent) of a black key: centered on the boundary after its lower white neighbor. */
function blackKeyLeft(midi: number): number {
  const whiteIndex = WHITE_KEYS.indexOf(midi - 1)
  return (whiteIndex + 1) * WHITE_WIDTH - BLACK_WIDTH / 2
}

/** Louder toward the front edge of the key, like GarageBand. */
function velocityFromPointer(e: PointerEvent | React.PointerEvent, el: Element): number {
  const rect = el.getBoundingClientRect()
  const t = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
  return 0.4 + 0.6 * t
}

function keyAt(x: number, y: number): { midi: number; el: Element } | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-midi]')
  if (!el) return null
  return { midi: Number((el as HTMLElement).dataset.midi), el }
}

/** Zoom animation: spring from the CSS token, with a plain ease-out where linear() is unsupported. */
function springEasing(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--ease-spring').trim()
  return v && CSS.supports('transition-timing-function', v) ? v : 'cubic-bezier(0.2, 0.8, 0.2, 1)'
}

/**
 * 61-key (C2–C7) on-screen piano. Multi-touch with glissando: each pointer tracks the
 * key under it and sounds on pointerdown with zero delay.
 *
 * Zoom: the strip is laid out wider than the screen and slid so `range` fills it.
 * Changing range animates with a FLIP transform (transform only, no layout animation).
 */
export const PianoKeyboard = memo(function PianoKeyboard({
  pressed,
  guide,
  showNoteNames = false,
  range = FULL_RANGE,
  qwerty,
  showQwertyHints = false,
  onNoteOn,
  onNoteOff,
}: PianoKeyboardProps) {
  const pointers = useRef(new Map<number, number>()) // pointerId -> midi
  const clipRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const start = Math.max(0, whiteIndex(range.lo))
  const count = Math.max(1, whiteIndex(range.hi) - start + 1)
  const prev = useRef({ start, count })

  useLayoutEffect(() => {
    const from = prev.current
    prev.current = { start, count }
    const clip = clipRef.current
    const zoom = zoomRef.current
    if (!clip || !zoom || (from.start === start && from.count === count)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Invert: make the new layout look like the old one, then play to identity.
    const scale = count / from.count
    const shift = ((start - from.start) / from.count) * clip.clientWidth
    zoom.animate(
      [{ transform: `translateX(${shift}px) scaleX(${scale})` }, { transform: 'none' }],
      { duration: 450, easing: springEasing() },
    )
  }, [start, count])

  const handleDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const hit = keyAt(e.clientX, e.clientY)
      if (!hit) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      pointers.current.set(e.pointerId, hit.midi)
      onNoteOn(hit.midi, velocityFromPointer(e, hit.el))
    },
    [onNoteOn],
  )

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const current = pointers.current.get(e.pointerId)
      if (current === undefined) return
      const hit = keyAt(e.clientX, e.clientY)
      if (hit?.midi === current) return
      onNoteOff(current)
      if (hit) {
        pointers.current.set(e.pointerId, hit.midi)
        onNoteOn(hit.midi, velocityFromPointer(e, hit.el))
      } else {
        pointers.current.delete(e.pointerId)
      }
    },
    [onNoteOn, onNoteOff],
  )

  const handleUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const current = pointers.current.get(e.pointerId)
      if (current === undefined) return
      pointers.current.delete(e.pointerId)
      onNoteOff(current)
    },
    [onNoteOff],
  )

  const whiteKeys = useMemo(
    () =>
      WHITE_KEYS.map((midi) => (
        <WhiteKey
          key={midi}
          midi={midi}
          active={pressed.has(midi)}
          guide={guide?.get(midi)}
          showName={showNoteNames}
          qwerty={qwerty?.get(midi)}
          showHint={showQwertyHints}
        />
      )),
    [pressed, guide, showNoteNames, qwerty, showQwertyHints],
  )

  const blackKeys = useMemo(
    () =>
      BLACK_KEYS.map((midi) => (
        <BlackKey
          key={midi}
          midi={midi}
          active={pressed.has(midi)}
          guide={guide?.get(midi)}
          qwerty={qwerty?.get(midi)}
          showHint={showQwertyHints}
        />
      )),
    [pressed, guide, qwerty, showQwertyHints],
  )

  return (
    <div
      ref={clipRef}
      role="group"
      aria-label={`Piano keyboard, ${midiToPitch(range.lo)} to ${midiToPitch(range.hi)}`}
      className="relative h-full w-full touch-none overflow-hidden select-none"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={zoomRef} className="h-full w-full origin-left">
        <div
          className="relative h-full"
          style={{
            width: `${(WHITE_KEYS.length / count) * 100}%`,
            transform: `translateX(${(-start / WHITE_KEYS.length) * 100}%)`,
          }}
        >
          <div className="flex h-full w-full gap-px">{whiteKeys}</div>
          {blackKeys}
        </div>
      </div>
    </div>
  )
})

const HAND_BG: Record<Hand, string> = {
  left: 'bg-hand-left',
  right: 'bg-hand-right',
}

/** Guided (target) keys light up in their hand color, like the falling notes. */
const WHITE_GUIDE_BG: Record<Hand, string> = {
  left: 'bg-[color-mix(in_srgb,var(--color-hand-left)_55%,var(--color-key-white))]',
  right: 'bg-[color-mix(in_srgb,var(--color-hand-right)_55%,var(--color-key-white))]',
}
const BLACK_GUIDE_BG: Record<Hand, string> = {
  left: 'bg-[color-mix(in_srgb,var(--color-hand-left)_70%,var(--color-key-black))]',
  right: 'bg-[color-mix(in_srgb,var(--color-hand-right)_70%,var(--color-key-black))]',
}

/** Thin accent bar under the felt: this key is on the laptop keyboard right now. */
function QwertyMark() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-[18%] top-0 h-[3px] rounded-b-full bg-accent/80"
    />
  )
}

function WhiteKey({
  midi,
  active,
  guide,
  showName,
  qwerty,
  showHint,
}: {
  midi: number
  active: boolean
  guide?: Hand
  showName: boolean
  qwerty?: string
  showHint: boolean
}) {
  const isC = midi % 12 === 0
  return (
    <div
      data-midi={midi}
      data-active={active || undefined}
      aria-label={qwerty ? `${midiToPitch(midi)}, QWERTY ${qwerty}` : midiToPitch(midi)}
      className={[
        'relative flex flex-1 origin-top flex-col items-center justify-end rounded-b-[6px] pb-2',
        active ? 'bg-key-white-pressed' : guide ? WHITE_GUIDE_BG[guide] : 'bg-key-white',
        'shadow-[inset_0_-6px_0_rgb(0_0_0/0.12)]',
        // Instant on press, spring on release.
        'transition-[transform,background-color,box-shadow] duration-300 ease-spring',
        'data-[active]:scale-y-[0.985] data-[active]:duration-0',
        'data-[active]:shadow-[inset_0_-2px_0_rgb(0_0_0/0.18)]',
      ].join(' ')}
    >
      {qwerty && <QwertyMark />}
      {qwerty && showHint && (
        <kbd
          aria-hidden
          className="mb-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] px-0.5 font-sans text-caption leading-none font-semibold text-black/80 ring-1 ring-black/25"
        >
          {qwerty}
        </kbd>
      )}
      {guide && (
        <span
          aria-hidden
          className={`mb-1 h-2.5 w-2.5 rounded-full ${HAND_BG[guide]} ring-2 ring-black/20`}
        />
      )}
      {(showName || isC) && (
        <span
          className={`text-caption font-semibold ${isC ? 'text-black/70' : 'text-black/50'}`}
          aria-hidden
        >
          {isC ? midiToPitch(midi) : noteName(midi)}
        </span>
      )}
    </div>
  )
}

function BlackKey({
  midi,
  active,
  guide,
  qwerty,
  showHint,
}: {
  midi: number
  active: boolean
  guide?: Hand
  qwerty?: string
  showHint: boolean
}) {
  return (
    <div
      data-midi={midi}
      data-active={active || undefined}
      aria-label={qwerty ? `${midiToPitch(midi)}, QWERTY ${qwerty}` : midiToPitch(midi)}
      style={{ left: `${blackKeyLeft(midi)}%`, width: `${BLACK_WIDTH}%` }}
      className={[
        'absolute top-0 z-10 flex h-[62%] origin-top flex-col items-center justify-end gap-1 rounded-b-[5px] pb-2',
        active ? 'bg-key-black-pressed' : guide ? BLACK_GUIDE_BG[guide] : 'bg-key-black',
        'shadow-[inset_0_-5px_0_rgb(255_255_255/0.08),0_3px_6px_rgb(0_0_0/0.5)]',
        'transition-[transform,background-color] duration-300 ease-spring',
        'data-[active]:scale-y-[0.98] data-[active]:duration-0',
      ].join(' ')}
    >
      {qwerty && <QwertyMark />}
      {qwerty && showHint && (
        <kbd
          aria-hidden
          className="inline-flex h-[18px] min-w-[16px] items-center justify-center rounded-[5px] px-0.5 font-sans text-caption leading-none font-semibold text-white ring-1 ring-white/45"
        >
          {qwerty}
        </kbd>
      )}
      {guide && (
        <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${HAND_BG[guide]} ring-2 ring-white/70`} />
      )}
    </div>
  )
}
