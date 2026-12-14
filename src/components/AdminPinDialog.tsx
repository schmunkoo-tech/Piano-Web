import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { KeyRound, TriangleAlert } from 'lucide-react'
import type { AdminPin } from '../hooks/useAdminPin'
import { MIN_PIN_LENGTH } from '../lib/adminPin'

interface AdminPinDialogProps {
  open: boolean
  admin: AdminPin
  /** What the PIN unlocks, e.g. "to add songs". */
  reason: string
  onUnlocked: () => void
  onCancel: () => void
}

/**
 * Small passcode alert for the Admin PIN. Opens above the Add Song sheet (its own
 * modal <dialog>, so focus stays inside). On a device with no PIN yet and no
 * `VITE_ADMIN_PIN`, it asks to create one instead.
 */
export function AdminPinDialog(props: AdminPinDialogProps) {
  const { open, onCancel } = props
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    else if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="admin-pin-title"
      aria-describedby="admin-pin-reason"
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onCancel()
      }}
      onPointerDown={(e) => {
        e.stopPropagation()
        if (e.target === e.currentTarget) onCancel()
      }}
      className="sheet-dialog m-auto w-[min(340px,calc(100vw-48px))] max-w-none overflow-visible bg-transparent p-0 text-label"
    >
      {open && <PinForm {...props} />}
    </dialog>
  )
}

function PinForm({ admin, reason, onUnlocked, onCancel }: AdminPinDialogProps) {
  const id = useId()
  const setup = admin.setupNeeded
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (setup) {
      if (pin.trim().length < MIN_PIN_LENGTH) {
        return setError(`Use at least ${MIN_PIN_LENGTH} digits.`)
      }
      if (pin.trim() !== confirm.trim()) return setError('The two PINs don’t match.')
      try {
        admin.createPin(pin)
      } catch (err) {
        return setError(err instanceof Error ? err.message : String(err))
      }
      return onUnlocked()
    }
    if (admin.unlock(pin)) return onUnlocked()
    setError('Wrong PIN. Try again.')
    setPin('')
    setAttempt((n) => n + 1) // remounts the field: shakes and refocuses it
  }

  return (
    <form
      onSubmit={submit}
      className="glass-thick flex flex-col items-center gap-4 rounded-sheet px-5 pt-6 pb-4 text-center"
    >
      <span
        aria-hidden
        className="inline-flex size-12 items-center justify-center rounded-full bg-accent/20 text-accent"
      >
        <KeyRound className="size-6 stroke-[1.9]" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 id="admin-pin-title" className="text-headline font-semibold">
          {setup ? 'Create Admin PIN' : 'Admin PIN'}
        </h2>
        <p id="admin-pin-reason" className="text-subheadline text-label-secondary">
          {setup
            ? `Pick a PIN for this device ${reason}. Playing songs never needs it.`
            : `Enter the PIN ${reason}.`}
        </p>
      </div>

      <div className="flex w-full flex-col gap-2">
        <PinInput
          id={`${id}-pin`}
          label={setup ? 'New PIN' : 'PIN'}
          value={pin}
          onChange={setPin}
          invalid={error !== ''}
          shakeKey={attempt}
          autoFocus
        />
        {setup && (
          <PinInput
            id={`${id}-confirm`}
            label="Confirm PIN"
            value={confirm}
            onChange={setConfirm}
            invalid={error !== ''}
          />
        )}
      </div>

      <p aria-live="assertive" className="min-h-5 text-footnote">
        {error && (
          <span className="inline-flex items-center gap-1.5 text-label">
            <TriangleAlert aria-hidden className="size-4 shrink-0 stroke-2 text-danger" />
            {error}
          </span>
        )}
      </p>

      <div className="grid w-full grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="pressable min-h-11 rounded-control bg-fill-secondary px-4 text-body font-medium hover:bg-fill"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!pin.trim() || (setup && !confirm.trim())}
          className="pressable min-h-11 rounded-control bg-accent px-4 text-body font-semibold text-white disabled:bg-fill-secondary disabled:text-label-tertiary"
        >
          {setup ? 'Save PIN' : 'Unlock'}
        </button>
      </div>
    </form>
  )
}

function PinInput({
  id,
  label,
  value,
  onChange,
  invalid,
  shakeKey,
  autoFocus,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  invalid: boolean
  shakeKey?: number
  autoFocus?: boolean
}) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-left">
      <span className="sr-only">{label}</span>
      {/* 17 px text: iPadOS zooms on inputs under 16 px. Numeric keypad, any characters allowed. */}
      <input
        key={shakeKey}
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="go"
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- a PIN alert exists to be typed into
        autoFocus={autoFocus}
        value={value}
        placeholder={label}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.currentTarget.value)}
        className={`min-h-11 w-full rounded-control bg-fill-secondary px-3 text-center text-body tracking-[0.3em] text-label placeholder:tracking-normal placeholder:text-label-tertiary ${
          invalid ? 'ring-2 ring-danger/70' : ''
        } ${shakeKey ? 'pin-shake' : ''}`}
      />
    </label>
  )
}
