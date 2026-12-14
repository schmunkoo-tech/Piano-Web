import { type ReactNode, useState } from 'react'
import { Check, RotateCcw, Settings } from 'lucide-react'
import { Popover } from './ui/Popover'
import type { ProgressMap } from '../lib/progress'

interface SettingsPopoverProps {
  progress: ProgressMap
  /** Clear best accuracy, completions and last played. Favorites are kept. */
  onResetProgress: () => void
}

/** Songs with anything a reset would clear. */
function scoredSongs(progress: ProgressMap): number {
  return Object.values(progress).filter(
    (p) => p.bestAccuracy !== undefined || p.completions > 0 || p.lastPlayedAt !== undefined,
  ).length
}

/**
 * Small gear popover with app-level settings. Holds "Reset Saved Progress" so a new
 * player can start their scores fresh; it asks first, since it can't be undone.
 */
export function SettingsPopover({ progress, onResetProgress }: SettingsPopoverProps) {
  return (
    <Popover label="Settings" icon={<Settings />} width={320}>
      <SettingsPanel progress={progress} onResetProgress={onResetProgress} />
    </Popover>
  )
}

type Step = 'idle' | 'confirm' | 'done'

function SettingsPanel({ progress, onResetProgress }: SettingsPopoverProps) {
  // Remounts with the popover, so every opening starts at the first step.
  const [step, setStep] = useState<Step>('idle')
  const count = scoredSongs(progress)

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-headline font-semibold">Settings</h2>

      <section aria-labelledby="settings-progress" className="flex flex-col gap-2">
        <h3 id="settings-progress" className="text-footnote font-semibold text-label-secondary uppercase">
          Saved Progress
        </h3>

        {step === 'done' ? (
          <p role="status" className="flex min-h-11 items-center gap-2 text-callout text-success">
            <Check aria-hidden className="size-5 shrink-0 stroke-[2.25]" />
            Progress cleared. Favorites were kept.
          </p>
        ) : step === 'confirm' ? (
          <div role="alertdialog" aria-labelledby="settings-confirm" className="flex flex-col gap-3">
            <p id="settings-confirm" className="text-callout">
              Clear best accuracy, completion badges and last-played dates for{' '}
              {count === 1 ? '1 song' : `${count} songs`} on this device? Favorites stay.
              This can’t be undone.
            </p>
            {/* Cancel sits where the first button was, so a double tap can't confirm. */}
            <div className="flex gap-2">
              <ActionButton onPress={() => setStep('idle')}>Cancel</ActionButton>
              <ActionButton
                destructive
                onPress={() => {
                  onResetProgress()
                  setStep('done')
                }}
              >
                Reset
              </ActionButton>
            </div>
          </div>
        ) : (
          <>
            <p className="text-footnote text-label-secondary">
              {count === 0
                ? 'No scores saved on this device yet.'
                : `Best scores and badges for ${count === 1 ? '1 song' : `${count} songs`} are saved on this device.`}
            </p>
            <ActionButton
              tone="danger"
              disabled={count === 0}
              onPress={() => setStep('confirm')}
            >
              <RotateCcw aria-hidden className="size-[18px] stroke-2" />
              Reset Saved Progress
            </ActionButton>
          </>
        )}
      </section>
    </div>
  )
}

/** Full-width 44 px button that acts on pointerdown (click only for the keyboard). */
function ActionButton({
  children,
  onPress,
  destructive = false,
  tone,
  disabled,
}: {
  children: ReactNode
  onPress: () => void
  /** Filled red: the confirming, destructive step (dark label keeps 4.5:1 contrast). */
  destructive?: boolean
  /** Red label on a neutral fill: the first, reversible step. */
  tone?: 'danger'
  disabled?: boolean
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
        'pressable inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-control px-4',
        'text-callout font-semibold disabled:pointer-events-none disabled:text-label-tertiary',
        destructive
          ? 'bg-danger text-canvas'
          : tone === 'danger'
            ? 'bg-fill-secondary text-danger hover:bg-fill'
            : 'bg-fill-secondary text-label hover:bg-fill',
      ].join(' ')}
    >
      {children}
    </button>
  )
}
