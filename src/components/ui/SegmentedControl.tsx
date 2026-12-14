import type { ReactNode } from 'react'

interface Segment<T extends string> {
  value: T
  label: string
  icon?: ReactNode
}

interface SegmentedControlProps<T extends string> {
  label: string
  segments: readonly Segment<T>[]
  value: T
  onChange: (value: T) => void
  /**
   * Side padding: `true` for many segments in a narrow popover, `'narrow'` to tighten
   * only below 1180 px (tablet portrait-ish widths) where the top bar is crowded.
   */
  compact?: boolean | 'narrow'
  /**
   * Classes for the visible labels, e.g. `hidden min-[1180px]:inline` to show icons
   * only on narrower screens. Each segment keeps its label as its accessible name.
   */
  labelClassName?: string
}

/** iPadOS-style segmented control with a spring-animated selection thumb. */
export function SegmentedControl<T extends string>({
  label,
  segments,
  value,
  onChange,
  compact = false,
  labelClassName,
}: SegmentedControlProps<T>) {
  const index = Math.max(
    0,
    segments.findIndex((s) => s.value === value),
  )

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative grid rounded-[12px] bg-fill-secondary p-0.5"
      style={{ gridTemplateColumns: `repeat(${segments.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0.5 left-0.5 rounded-control bg-surface-elevated shadow-[0_2px_8px_rgb(0_0_0/0.35)] transition-transform duration-[420ms] ease-spring"
        style={{
          width: `calc((100% - 4px) / ${segments.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {segments.map((s) => {
        const active = s.value === value
        return (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={labelClassName ? s.label : undefined}
            title={labelClassName ? s.label : undefined}
            // Pointer-down selection: no click delay.
            onPointerDown={(e) => {
              if (e.button === 0) onChange(s.value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onChange(s.value)
            }}
            className={[
              'relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-2',
              compact === 'narrow' ? 'px-2.5 min-[1180px]:px-4' : compact ? 'px-2' : 'px-4',
              'text-subheadline font-semibold transition-colors duration-200',
              active ? 'text-label' : 'text-label-secondary hover:text-label',
            ].join(' ')}
          >
            {s.icon && (
              <span aria-hidden className="inline-flex [&>svg]:size-[18px] [&>svg]:stroke-2">
                {s.icon}
              </span>
            )}
            {labelClassName ? <span className={labelClassName}>{s.label}</span> : s.label}
          </button>
        )
      })}
    </div>
  )
}
