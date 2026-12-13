import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Required: icon-only buttons need an accessible name. */
  label: string
  icon: ReactNode
  /** Toggle state. Renders aria-pressed and a tinted fill. */
  selected?: boolean
  /** Optional tint for the selected state (Tailwind bg + text classes). */
  tint?: string
  /** Show the label next to the icon. */
  showLabel?: boolean
  /**
   * Fires on pointerdown (zero tap delay) for touch/mouse, and on click for
   * keyboard activation (Enter / Space), never both.
   */
  onPress?: () => void
}

/** 44×44 minimum, instant press feedback, spring release. */
export function IconButton({
  label,
  icon,
  selected,
  tint = 'bg-accent text-white',
  showLabel = false,
  className = '',
  onPress,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={showLabel ? undefined : label}
      aria-pressed={selected}
      title={label}
      onPointerDown={(e) => {
        if (e.button === 0) onPress?.()
      }}
      onClick={(e) => {
        if (e.detail === 0) onPress?.() // keyboard activation
      }}
      className={[
        'pressable hit-44 inline-flex items-center justify-center gap-2 rounded-control px-3',
        'text-subheadline font-medium',
        selected ? tint : 'bg-fill-secondary text-label hover:bg-fill',
        'disabled:pointer-events-none disabled:text-label-tertiary',
        className,
      ].join(' ')}
      {...rest}
    >
      <span aria-hidden className="inline-flex [&>svg]:size-5 [&>svg]:stroke-[1.9]">
        {icon}
      </span>
      {showLabel && <span>{label}</span>}
    </button>
  )
}
