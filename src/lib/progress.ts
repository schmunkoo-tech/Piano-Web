/**
 * Practice progress per song, persisted in localStorage: best accuracy, how many
 * full runs were completed, when it was last played, and whether it is a favorite.
 * Keyed by `Song.id`, so a transposed song shares its original's progress.
 */

export interface SongProgress {
  /** Best accuracy of a full run, 0–100. */
  bestAccuracy?: number
  /** Full runs played to the end. One or more earns the completion badge. */
  completions: number
  /** Epoch ms. */
  lastPlayedAt?: number
  favorite?: boolean
}

export type ProgressMap = Readonly<Record<string, SongProgress>>

const STORAGE_KEY = 'piano-web.progress.v1'

export const EMPTY_PROGRESS: SongProgress = { completions: 0 }

export function loadProgress(): Record<string, SongProgress> {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
  const out: Record<string, SongProgress> = {}
  for (const [id, value] of Object.entries(raw)) {
    if (typeof value !== 'object' || value === null) continue
    const v = value as Record<string, unknown>
    const entry: SongProgress = {
      completions: typeof v.completions === 'number' && v.completions > 0 ? Math.floor(v.completions) : 0,
    }
    if (typeof v.bestAccuracy === 'number' && Number.isFinite(v.bestAccuracy)) {
      entry.bestAccuracy = Math.min(100, Math.max(0, Math.round(v.bestAccuracy)))
    }
    if (typeof v.lastPlayedAt === 'number' && Number.isFinite(v.lastPlayedAt)) {
      entry.lastPlayedAt = v.lastPlayedAt
    }
    if (v.favorite === true) entry.favorite = true
    out[id] = entry
  }
  return out
}

/** Progress is a nice-to-have: if storage is full or blocked, keep going in memory. */
export function saveProgress(map: ProgressMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Private mode or full storage: progress lasts until the page closes.
  }
}

export function isProgressStorageEvent(e: StorageEvent): boolean {
  return e.key === STORAGE_KEY
}

/** "Today", "Yesterday", "3 days ago", then a short date. */
export function formatLastPlayed(at: number, now = Date.now()): string {
  const day = (t: number) => {
    const d = new Date(t)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  }
  const days = Math.round((day(now) - day(at)) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  const d = new Date(at)
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric',
  })
}
