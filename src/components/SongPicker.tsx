import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Piano,
  Search,
  Star,
  XCircle,
} from 'lucide-react'
import type { Song } from '../types/song'
import { SegmentedControl } from './ui/SegmentedControl'
import { EMPTY_PROGRESS, type ProgressMap, type SongProgress, formatLastPlayed } from '../lib/progress'
import {
  CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  SONG_FILTERS,
  type SongCategory,
  type SongFilter,
  songCategories,
  songDifficulty,
} from '../lib/songCategories'
import { songDuration } from '../lib/theory'
import { formatDuration } from '../lib/songTools'

export interface LibraryEntry {
  song: Song
  /** Uploaded or pasted by the user (the "Custom" filter). */
  userAdded: boolean
  /** User songs: the category picked in Add Song, besides Custom. */
  category?: SongCategory
}

interface SongPickerProps {
  /** User songs first, then the starter songs. */
  entries: readonly LibraryEntry[]
  progress: ProgressMap
  current: Song
  /** Shown under the title, e.g. "Beethoven · C · 92 BPM · 4/4". */
  subtitle: string
  onSelect: (song: Song) => void
  onToggleFavorite: (id: string) => void
}

interface Section {
  title: string
  entries: LibraryEntry[]
}

/**
 * Song title button that opens the library drawer: search, category filter,
 * favorites pinned on top, and each song's progress (completion badge, best
 * accuracy, last played).
 *
 * Rows select on click, not pointerdown: the list scrolls, and a finger that starts
 * a scroll on a row must not pick that song. `touch-action: manipulation` keeps the
 * tap instant.
 */
export function SongPicker({
  entries,
  progress,
  current,
  subtitle,
  onSelect,
  onToggleFavorite,
}: SongPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<SongFilter>('all')
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const searchId = useId()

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

  const sections = useMemo<Section[]>(() => {
    const q = query.trim().toLowerCase()
    const matches = entries.filter(({ song, userAdded, category }) => {
      if (filter !== 'all' && !songCategories(song.id, userAdded, category).includes(filter)) return false
      if (!q) return true
      return [song.title, song.artist, song.key].some((s) => s.toLowerCase().includes(q))
    })
    const fav = (e: LibraryEntry) => !!progress[e.song.id]?.favorite
    return [
      { title: 'Favorites', entries: matches.filter(fav) },
      { title: 'My Songs', entries: matches.filter((e) => e.userAdded && !fav(e)) },
      { title: 'Starter Songs', entries: matches.filter((e) => !e.userAdded && !fav(e)) },
    ].filter((s) => s.entries.length > 0)
  }, [entries, progress, query, filter])

  const choose = (song: Song) => {
    onSelect(song)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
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
          id={panelId}
          role="dialog"
          aria-label="Song library"
          className="glass-thick popover-in absolute top-full left-0 z-50 mt-2 flex max-h-[min(620px,78vh)] w-[640px] max-w-[calc(100vw-24px)] origin-top-left flex-col rounded-card"
        >
          <div className="flex flex-col gap-2 border-b border-separator p-2">
            <label htmlFor={searchId} className="sr-only">
              Search songs
            </label>
            <div className="relative flex items-center">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 size-[18px] stroke-2 text-label-secondary"
              />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, artist or key"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                className="min-h-11 w-full rounded-control bg-fill-secondary pr-11 pl-10 text-body text-label placeholder:text-label-secondary focus-visible:outline-offset-0 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="pressable hit-44 absolute right-0 inline-flex items-center justify-center text-label-secondary"
                >
                  <XCircle aria-hidden className="size-[18px] stroke-2" />
                </button>
              )}
            </div>
            <SegmentedControl
              label="Filter songs"
              segments={SONG_FILTERS}
              value={filter}
              onChange={setFilter}
              compact
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
            {sections.length === 0 ? (
              <p className="px-3 py-8 text-center text-subheadline text-label-secondary">
                {query.trim() ? `No songs match “${query.trim()}”.` : emptyCategoryText(filter)}
              </p>
            ) : (
              sections.map((section) => (
                <section key={section.title} aria-label={section.title}>
                  <h3 className="px-3 pt-2 pb-1 text-footnote font-semibold text-label-secondary">
                    {section.title}
                  </h3>
                  <ul>
                    {section.entries.map(({ song, userAdded, category }) => (
                      <SongRow
                        key={song.id}
                        song={song}
                        userAdded={userAdded}
                        category={category}
                        progress={progress[song.id] ?? EMPTY_PROGRESS}
                        selected={song.id === current.id}
                        onSelect={() => choose(song)}
                        onToggleFavorite={() => onToggleFavorite(song.id)}
                      />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function emptyCategoryText(filter: SongFilter): string {
  if (filter === 'all') return 'No songs yet.'
  if (filter === 'custom') return 'No songs of your own yet. Add one with Add Song.'
  const label = CATEGORY_LABELS[filter]
  return `No ${label} songs yet. Add one with Add Song and choose “${label}” as its category.`
}

function SongRow({
  song,
  userAdded,
  category,
  progress,
  selected,
  onSelect,
  onToggleFavorite,
}: {
  song: Song
  userAdded: boolean
  category?: SongCategory
  progress: SongProgress
  selected: boolean
  onSelect: () => void
  onToggleFavorite: () => void
}) {
  const favorite = !!progress.favorite
  const { badges, difficulty, length } = useMemo(() => {
    const all = songCategories(song.id, userAdded, category)
    // "Custom" only when it's all there is: the My Songs heading already says it.
    const shown = all.length > 1 ? all.filter((c) => c !== 'custom') : all
    return {
      badges: shown.map((c) => CATEGORY_LABELS[c]),
      difficulty: songDifficulty(song, userAdded),
      length: formatDuration(songDuration(song)),
    }
  }, [song, userAdded, category])
  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={onSelect}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control px-3 py-2 text-left transition-colors duration-150 hover:bg-fill-secondary active:bg-fill"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-callout font-semibold">{song.title}</span>
          <span className="block truncate text-footnote text-label-secondary">
            {song.artist} · {song.key} · <span className="tabular-nums">{song.bpm} BPM</span> ·{' '}
            <span className="tabular-nums">
              <span className="sr-only">length </span>
              {length}
            </span>
          </span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5">
            {badges.map((label) => (
              <span
                key={label}
                className="inline-flex h-5 shrink-0 items-center rounded-full bg-fill px-2 text-caption font-semibold text-label"
              >
                {label}
              </span>
            ))}
            {/* Outlined, unlike the filled category badges; the word carries the level. */}
            <span className="inline-flex h-5 shrink-0 items-center rounded-full px-2 text-caption font-semibold text-label-secondary ring-1 ring-separator ring-inset">
              <span className="sr-only">Difficulty: </span>
              {DIFFICULTY_LABELS[difficulty]}
            </span>
            <ProgressLine progress={progress} />
          </span>
        </span>
        <Check
          aria-hidden
          className={`size-5 shrink-0 stroke-2 text-accent ${selected ? '' : 'invisible'}`}
        />
        {selected && <span className="sr-only">(playing)</span>}
      </button>
      <button
        type="button"
        aria-pressed={favorite}
        aria-label={`Favorite ${song.title}`}
        title={favorite ? 'Remove from Favorites' : 'Add to Favorites'}
        onClick={onToggleFavorite}
        className="pressable hit-44 inline-flex shrink-0 items-center justify-center rounded-control hover:bg-fill-secondary"
      >
        {/* Filled vs outline star: state reads by shape, not just color. */}
        <Star
          aria-hidden
          className={`size-5 stroke-[1.9] ${favorite ? 'fill-warning text-warning' : 'text-label-secondary'}`}
        />
      </button>
    </li>
  )
}

/** Subtle progress, after the badges: completion badge, best accuracy, last played. */
function ProgressLine({ progress }: { progress: SongProgress }) {
  const { completions, bestAccuracy, lastPlayedAt } = progress
  if (!completions && lastPlayedAt === undefined) {
    return <span className="ml-1 truncate text-caption text-label-secondary">Not played yet</span>
  }
  return (
    <span className="ml-1 flex min-w-0 items-center gap-2 truncate text-caption text-label-secondary">
      {completions > 0 && (
        <span className="inline-flex items-center gap-1 font-semibold text-success">
          <BadgeCheck aria-hidden className="size-3.5 stroke-2" />
          Completed
        </span>
      )}
      {bestAccuracy !== undefined && (
        <span className="tabular-nums">
          Best <span className="font-semibold text-label">{bestAccuracy}%</span>
        </span>
      )}
      {lastPlayedAt !== undefined && <span>{formatLastPlayed(lastPlayedAt)}</span>}
    </span>
  )
}
