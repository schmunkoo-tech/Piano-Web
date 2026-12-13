import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown, Piano } from 'lucide-react'
import type { Song } from '../types/song'

export interface SongSection {
  title: string
  songs: readonly Song[]
}

interface SongPickerProps {
  /** Grouped library, e.g. "My Songs" then "Starter Songs". Empty sections are hidden. */
  sections: readonly SongSection[]
  current: Song
  /** Shown under the title, e.g. "Beethoven · C · 92 BPM · 4/4". */
  subtitle: string
  onSelect: (song: Song) => void
}

/** Song title button that opens a glass popover listing the library. */
export function SongPicker({ sections, current, subtitle, onSelect }: SongPickerProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onPointerDown={(e) => {
          if (e.button === 0) setOpen((o) => !o)
        }}
        onClick={(e) => {
          if (e.detail === 0) setOpen((o) => !o)
        }}
        className="pressable flex min-h-11 max-w-full items-center gap-3 rounded-[14px] pr-2 text-left hover:bg-fill-secondary"
      >
        <span
          aria-hidden
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-b from-hand-right to-[color-mix(in_srgb,var(--color-hand-right)_70%,var(--color-danger))] text-white"
        >
          <Piano className="size-6" strokeWidth={2} />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-1">
            <span className="truncate text-body font-semibold">{current.title}</span>
            <ChevronDown
              aria-hidden
              className={`size-4 shrink-0 stroke-[2.25] text-label-secondary transition-transform duration-300 ease-spring ${
                open ? 'rotate-180' : ''
              }`}
            />
          </span>
          <span className="block truncate text-footnote text-label-secondary">{subtitle}</span>
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Songs"
          className="glass popover-in absolute top-full left-0 z-50 mt-2 max-h-[min(520px,70vh)] w-80 origin-top-left overflow-y-auto overscroll-contain rounded-card p-1.5"
        >
          {sections
            .filter((section) => section.songs.length > 0)
            .map((section) => (
              <div key={section.title} role="group" aria-label={section.title}>
                <p className="px-3 pt-1.5 pb-1 text-footnote font-semibold text-label-secondary">
                  {section.title}
                </p>
                {section.songs.map((s) => {
                  const selected = s.id === current.id
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return
                        onSelect(s)
                        setOpen(false)
                      }}
                      onClick={(e) => {
                        if (e.detail !== 0) return
                        onSelect(s)
                        setOpen(false)
                      }}
                      className="flex min-h-11 w-full items-center gap-3 rounded-control px-3 py-2 text-left hover:bg-fill-secondary"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-callout font-semibold">{s.title}</span>
                        <span className="block truncate text-footnote text-label-secondary">
                          {s.artist} · {s.key} · {s.bpm} BPM
                        </span>
                      </span>
                      <Check
                        aria-hidden
                        className={`size-5 shrink-0 stroke-2 text-accent ${selected ? '' : 'invisible'}`}
                      />
                    </button>
                  )
                })}
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
