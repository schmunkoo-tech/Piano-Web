import type { ReactNode } from 'react'

/** Empty state for a view that is scaffolded but not built yet. */
export function StagePlaceholder({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
      <span
        aria-hidden
        className="mb-1 inline-flex size-16 items-center justify-center rounded-[18px] bg-surface-raised text-accent [&>svg]:size-8 [&>svg]:stroke-[1.75]"
      >
        {icon}
      </span>
      <h2 className="text-title2 font-semibold">{title}</h2>
      <p className="max-w-md text-callout text-label-secondary">{description}</p>
    </div>
  )
}
