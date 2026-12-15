interface SwitchProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** Hide the visible label (it stays the accessible name). */
  hideLabel?: boolean
  description?: string
  /** Shown dimmed and can't be toggled (say why in `description`). */
  disabled?: boolean
}

/** iOS-style switch row: 51×31 track inside a 44 px tall hit area, toggles on pointerdown. */
export function Switch({ label, checked, onChange, hideLabel, description, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onPointerDown={(e) => {
        if (e.button === 0 && !disabled) onChange(!checked)
      }}
      onClick={(e) => {
        if (e.detail === 0 && !disabled) onChange(!checked)
      }}
      className="flex min-h-11 w-full items-center gap-3 text-left"
    >
      <span className={hideLabel ? 'sr-only' : 'min-w-0 flex-1'}>
        <span className="block text-body">{label}</span>
        {description && (
          <span className="block text-footnote text-label-secondary">{description}</span>
        )}
      </span>
      <span
        aria-hidden
        className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
          checked ? 'bg-success' : 'bg-fill'
        } ${disabled ? 'opacity-50' : ''}`}
      >
        <span
          className={`size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.25)] transition-transform duration-[380ms] ease-spring ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  )
}
