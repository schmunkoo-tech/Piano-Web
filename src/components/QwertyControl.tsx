import { Keyboard, Minus, Plus, Type } from 'lucide-react'
import { IconButton } from './ui/IconButton'
import { midiToPitch } from '../lib/notes'

interface QwertyControlProps {
  /** QWERTY piano mode: letter keys play notes. Off frees R / W for shortcuts. */
  enabled: boolean
  onEnabledChange: (on: boolean) => void
  baseMidi: number
  topMidi: number
  canShiftDown: boolean
  canShiftUp: boolean
  onShift: (dir: -1 | 1) => void
  showHints: boolean
  onShowHintsChange: (on: boolean) => void
  /** Show even without a fine pointer (a QWERTY key was already played). */
  forceVisible: boolean
}

/**
 * Laptop-keyboard controls on the piano bar: the QWERTY Piano on/off toggle, octave
 * shift (also `-` / `=`), the mapped range, and the "Show QWERTY Hints" toggle.
 * With QWERTY Piano off, R and W work as Restart and Wait Mode shortcuts. Shown on devices with a mouse or
 * trackpad, or once a QWERTY key has been played (an iPad with a hardware keyboard).
 */
export function QwertyControl({
  enabled,
  onEnabledChange,
  baseMidi,
  topMidi,
  canShiftDown,
  canShiftUp,
  onShift,
  showHints,
  onShowHintsChange,
  forceVisible,
}: QwertyControlProps) {
  const range = `${midiToPitch(baseMidi)}–${midiToPitch(topMidi)}`
  return (
    <div
      role="group"
      aria-label="QWERTY keyboard"
      className={`glass absolute right-3 bottom-3 z-10 items-center gap-2 rounded-card p-1 ${
        forceVisible ? 'flex' : 'hidden any-pointer-fine:flex'
      }`}
    >
      <IconButton
        label="QWERTY Piano"
        showLabel
        labelClassName="hidden min-[1180px]:inline"
        title={
          enabled
            ? 'QWERTY Piano on: letter keys play notes (Shift+R restarts, Shift+W toggles Wait Mode)'
            : 'QWERTY Piano off: R restarts, W toggles Wait Mode'
        }
        icon={<Keyboard />}
        selected={enabled}
        onPress={() => onEnabledChange(!enabled)}
      />
      {enabled && (
        <>
          <IconButton
            label="QWERTY octave down (−)"
            icon={<Minus />}
            className="px-0"
            disabled={!canShiftDown}
            onPress={() => onShift(-1)}
          />
          <span
            className="min-w-[4.5rem] text-center text-footnote font-semibold text-label tabular-nums"
            aria-live="polite"
            title="Notes played by Z–M and Q–P"
          >
            <span className="sr-only">QWERTY keys play </span>
            {range}
          </span>
          <IconButton
            label="QWERTY octave up (=)"
            icon={<Plus />}
            className="px-0"
            disabled={!canShiftUp}
            onPress={() => onShift(1)}
          />
          <IconButton
            label="Show QWERTY Hints"
            icon={<Type />}
            selected={showHints}
            onPress={() => onShowHintsChange(!showHints)}
          />
        </>
      )}
    </div>
  )
}
