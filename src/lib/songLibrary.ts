import type { Song, SongSource } from '../types/song'
import { parseSong } from './importers/json'
import { type SongCategory, isSongCategory } from './songCategories'

/**
 * Songs the user added (uploaded or pasted), persisted in localStorage next to the
 * built-in starter songs. Stored songs are re-validated through `parseSong()` on
 * load, so a hand-edited or stale entry can't break the app.
 *
 * With cloud sync on (see `cloudSongs.ts`) this is the offline cache of the shared
 * `songs` table, plus any song still waiting to upload.
 */

export interface LibrarySong {
  song: Song
  source: Exclude<SongSource, 'builtin'>
  /** Epoch ms. */
  addedAt: number
  /**
   * True once the song is in the shared cloud table. False (or missing, for songs
   * saved before cloud sync existed) means it lives only on this device so far.
   */
  synced?: boolean
  /** Library tab picked in Add Song, besides Custom. Missing or "custom": Custom only. */
  category?: SongCategory
}

const STORAGE_KEY = 'piano-web.library.v1'

export function loadLibrary(): LibrarySong[] {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  const out: LibrarySong[] = []
  for (const entry of raw) {
    try {
      if (typeof entry !== 'object' || entry === null) continue
      const e = entry as Record<string, unknown>
      const source = e.source === 'midi' || e.source === 'musicxml' ? e.source : 'json'
      out.push({
        song: parseSong(e.song),
        source,
        addedAt: typeof e.addedAt === 'number' ? e.addedAt : 0,
        synced: e.synced === true,
        category: isSongCategory(e.category) ? e.category : undefined,
      })
    } catch {
      // Skip an unreadable entry rather than losing the whole library.
    }
  }
  return out
}

/** Throws a readable error when storage is full or unavailable. */
export function saveLibrary(list: readonly LibrarySong[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch (e) {
    const full = e instanceof DOMException && /quota/i.test(e.name + e.message)
    throw new Error(
      full
        ? 'Browser storage is full. Delete a song you no longer need, then try again.'
        : 'This browser is not letting the app save songs (private browsing?).',
    )
  }
}

export function isLibraryStorageEvent(e: StorageEvent): boolean {
  return e.key === STORAGE_KEY
}
