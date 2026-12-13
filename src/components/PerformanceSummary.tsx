import { useEffect, useId, useRef, type ReactNode } from 'react'
import {
  CircleCheck,
  CircleX,
  Crosshair,
  Flame,
  Hourglass,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react'
import type { SongPlayer } from '../audio/songPlayer'
import type { PracticeResult } from '../lib/scoring'

interface PerformanceSummaryProps {
  result: PracticeResult
  songTitle: string
  player: SongPlayer
  /** Best full-run accuracy before this run (0–100), if any. */
  previousBest: number | undefined
}

/**
 * End-of-song card: accuracy ring, notes hit vs missed, longest streak, and a button
 * that loops the weakest bars. Floating chrome, so it uses the glass material and
 * springs in (transform + opacity only).
 */
export function PerformanceSummary({
  result,
  songTitle,
  player,
  previousBest,
}: PerformanceSummaryProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const pct = Math.round(result.accuracy * 100)
  const newBest = result.fullRun && (previousBest === undefined || pct > previousBest)
  const weak = result.weakest

  // Move focus into the card so keyboard and VoiceOver users land on the result.
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') player.dismissResult()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player])

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-canvas/50 p-4">
      <div
        ref={cardRef}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        aria-modal="true"
        className="glass-thick sheet-dialog flex w-[min(580px,100%)] flex-col gap-5 rounded-sheet p-6 outline-none"
      >
        <header className="flex items-start gap-4">
          <span
            aria-hidden
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-accent/20 text-accent [&>svg]:size-7 [&>svg]:stroke-[1.9]"
          >
            {pct >= 90 ? <Trophy /> : <Sparkles />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-title2 font-bold">
              {headline(pct)}
            </h2>
            <p className="truncate text-subheadline text-label-secondary">
              {songTitle} · {handsLabel(result.hands)}
              {result.waitMode && (
                <>
                  {' · '}
                  <Hourglass aria-hidden className="mb-0.5 inline size-3.5 stroke-2" /> Wait Mode
                </>
              )}
            </p>
          </div>
        </header>

        <div className="flex items-center gap-6">
          <AccuracyRing pct={pct} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {newBest && (
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-success/20 px-3 py-1 text-footnote font-semibold text-success">
                <Trophy aria-hidden className="size-3.5 stroke-2" />
                New personal best
              </span>
            )}
            {!newBest && result.fullRun && previousBest !== undefined && (
              <span className="text-footnote text-label-secondary">
                Personal best <span className="font-semibold text-label tabular-nums">{previousBest}%</span>
              </span>
            )}
            {!result.fullRun && (
              <span className="text-footnote text-label-secondary">
                Started mid-song, so this run doesn’t count toward your best.
              </span>
            )}
            {weak ? (
              <p className="text-subheadline text-label-secondary">
                Weakest section:{' '}
                <span className="font-semibold text-label">
                  {weak.firstBar === weak.lastBar
                    ? `Bar ${weak.firstBar}`
                    : `Bars ${weak.firstBar}–${weak.lastBar}`}
                </span>{' '}
                <span className="tabular-nums">({Math.round(weak.accuracy * 100)}%)</span>
              </p>
            ) : (
              <p className="text-subheadline text-label-secondary">Every note on time. No weak spots.</p>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <Stat
            icon={<CircleCheck />}
            tone="text-success"
            label="Notes hit"
            value={`${result.hit}`}
            detail={`of ${result.total}`}
          />
          <Stat
            icon={<CircleX />}
            tone="text-danger"
            label="Missed"
            value={`${result.missed}`}
            detail={result.waitMode ? 'needed a retry' : 'not played'}
          />
          <Stat
            icon={<Flame />}
            tone="text-hand-right"
            label="Longest streak"
            value={`${result.longestStreak}`}
            detail={result.longestStreak === 1 ? 'note' : 'notes in a row'}
          />
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            primary
            icon={<Crosshair />}
            disabled={!weak}
            onPress={() => weak && player.loopSection(weak.start, weak.end)}
          >
            Practice Weakest Section
          </ActionButton>
          <ActionButton
            icon={<RotateCcw />}
            onPress={() => {
              player.restart()
              player.play()
            }}
          >
            Play Again
          </ActionButton>
          <span className="flex-1" />
          <ActionButton onPress={() => player.dismissResult()}>Done</ActionButton>
        </div>
      </div>
    </div>
  )
}

function headline(pct: number): string {
  if (pct >= 95) return 'Outstanding!'
  if (pct >= 85) return 'Great playing!'
  if (pct >= 70) return 'Nice work!'
  if (pct >= 50) return 'Good start'
  return 'Keep practicing'
}

function handsLabel(hands: PracticeResult['hands']): string {
  if (hands.left && hands.right) return 'Both hands'
  return hands.left ? 'Left hand' : 'Right hand'
}

const RING_R = 42
const RING_C = 2 * Math.PI * RING_R

/** Static accuracy ring with the percentage in the middle. */
function AccuracyRing({ pct }: { pct: number }) {
  return (
    <div className="relative size-28 shrink-0" role="img" aria-label={`Accuracy ${pct} percent`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={RING_R} fill="none" strokeWidth="10" className="stroke-fill" />
        <circle
          cx="50"
          cy="50"
          r={RING_R}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - pct / 100)}
          className="stroke-accent"
        />
      </svg>
      <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-title1 leading-none font-bold tabular-nums">{pct}%</span>
        <span className="mt-1 text-caption font-semibold text-label-secondary uppercase">Accuracy</span>
      </span>
    </div>
  )
}

function Stat({
  icon,
  tone,
  label,
  value,
  detail,
}: {
  icon: ReactNode
  tone: string
  label: string
  value: string
  detail: string
}) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-fill-secondary px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-footnote font-semibold text-label-secondary">
        <span aria-hidden className={`inline-flex [&>svg]:size-4 [&>svg]:stroke-2 ${tone}`}>
          {icon}
        </span>
        {label}
      </dt>
      <dd className="flex items-baseline gap-1.5">
        <span className="text-title2 font-bold tabular-nums">{value}</span>
        <span className="truncate text-footnote text-label-secondary">{detail}</span>
      </dd>
    </div>
  )
}

/** Labeled action: fires on pointerdown, and on click only for keyboard activation. */
function ActionButton({
  children,
  icon,
  primary = false,
  disabled = false,
  onPress,
}: {
  children: ReactNode
  icon?: ReactNode
  primary?: boolean
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button === 0) onPress()
      }}
      onClick={(e) => {
        if (e.detail === 0) onPress()
      }}
      className={[
        'pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-subheadline font-semibold',
        primary ? 'bg-accent text-white' : 'bg-fill-secondary text-label hover:bg-fill',
        'disabled:pointer-events-none disabled:bg-fill-secondary disabled:text-label-tertiary',
      ].join(' ')}
    >
      {icon && (
        <span aria-hidden className="inline-flex [&>svg]:size-[18px] [&>svg]:stroke-2">
          {icon}
        </span>
      )}
      {children}
    </button>
  )
}
