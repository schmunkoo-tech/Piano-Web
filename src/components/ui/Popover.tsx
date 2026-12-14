import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from './IconButton'

interface PopoverProps {
  /** Accessible name of the trigger and the panel. */
  label: string
  icon: ReactNode
  /** Panel width in px (capped to the viewport). */
  width?: number
  /** Extra classes for the trigger button. */
  className?: string
  /** Panel content. A function gets `close` for buttons that finish the task. */
  children: ReactNode | ((close: () => void) => ReactNode)
}

const MARGIN = 12
const GAP = 8

/**
 * Icon button that opens a small glass panel below it (iPadOS popover). The panel
 * is portaled to <body> with fixed positioning, so toolbars that scroll or clip
 * (and the containing block that backdrop-filter creates) can't cut it off.
 * Closes on a tap outside, on Escape (focus returns to the button), and on resize.
 */
export function Popover({ label, icon, width = 320, className, children }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const buttonWrap = useRef<HTMLSpanElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  const close = useCallback(() => setOpen(false), [])

  const place = useCallback(() => {
    const r = buttonWrap.current?.getBoundingClientRect()
    if (!r) return
    // Right-align with the button, but stay inside the safe margins.
    const right = Math.max(MARGIN, window.innerWidth - r.right)
    setPos({ top: r.bottom + GAP, right: Math.min(right, window.innerWidth - width - MARGIN) })
  }, [width])

  useLayoutEffect(() => {
    if (open) place()
  }, [open, place])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (panelRef.current?.contains(t) || buttonWrap.current?.contains(t)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      buttonWrap.current?.querySelector('button')?.focus()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close])

  // Move focus into the panel so Tab reaches its controls next (the panel itself
  // shows no ring).
  const shown = open && pos !== null
  useEffect(() => {
    if (shown) panelRef.current?.focus({ preventScroll: true })
  }, [shown])

  return (
    <>
      <span ref={buttonWrap} className="inline-flex shrink-0">
        <IconButton
          label={label}
          icon={icon}
          selected={open}
          tint="bg-fill text-label"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          className={className}
          onPress={() => setOpen((o) => !o)}
        />
      </span>
      {open &&
        pos &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
            className="glass-thick popover-in fixed z-50 origin-top-right rounded-card p-4 outline-none"
            style={{
              top: pos.top,
              right: pos.right,
              width: `min(${width}px, calc(100vw - ${MARGIN * 2}px))`,
            }}
          >
            {typeof children === 'function' ? children(close) : children}
          </div>,
          document.body,
        )}
    </>
  )
}
