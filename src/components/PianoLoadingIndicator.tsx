import { LoaderCircle } from 'lucide-react'
import { usePianoStatus } from '../hooks/usePianoStatus'

/**
 * Subtle top-bar note while the grand piano samples download. Gone once they are
 * ready (or once the app has settled on the synth fallback). Keys still play
 * meanwhile, on the synth.
 */
export function PianoLoadingIndicator() {
  const status = usePianoStatus()
  if (status !== 'loading') return null
  return (
    <p
      role="status"
      className="chrome-in flex shrink-0 items-center gap-1.5 text-footnote whitespace-nowrap text-label-secondary"
    >
      <LoaderCircle aria-hidden className="size-4 animate-spin" strokeWidth={2} />
      {/* Shorter on narrow tablets so the song title keeps its room. */}
      <span className="hidden min-[1180px]:inline">Loading Piano Samples…</span>
      <span className="min-[1180px]:hidden">Loading Piano…</span>
    </p>
  )
}
