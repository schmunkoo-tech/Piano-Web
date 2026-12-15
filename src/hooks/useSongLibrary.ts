import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Song } from '../types/song'
import {
  type LibrarySong,
  isLibraryStorageEvent,
  loadLibrary,
  saveLibrary,
} from '../lib/songLibrary'
import { deleteCloudSong, fetchCloudSongs, uploadSongs } from '../lib/cloudSongs'
import { isCloudConfigured } from '../lib/supabase'

export type CloudState =
  /** No Supabase env vars: this browser only. */
  | { status: 'off' }
  | { status: 'syncing'; lastSyncedAt?: number }
  | { status: 'synced'; lastSyncedAt: number }
  | { status: 'error'; message: string; lastSyncedAt?: number }

/** Refetch when the app comes back to the foreground, at most this often. */
const RESYNC_AFTER_MS = 30_000

/**
 * User-added songs. Always cached in localStorage (and kept in sync across tabs).
 * With Supabase configured, the shared `songs` table is the source of truth: it is
 * fetched on load and whenever the app returns to the foreground, songs added here
 * are uploaded, and deletes are made in the cloud first so they reach every device.
 */
export function useSongLibrary() {
  const [songs, setSongs] = useState<LibrarySong[]>(loadLibrary)
  const [cloud, setCloud] = useState<CloudState>(() =>
    isCloudConfigured ? { status: 'syncing' } : { status: 'off' },
  )
  const songsRef = useRef(songs)
  useLayoutEffect(() => {
    songsRef.current = songs
  })

  /**
   * Updates the list and its localStorage copy. With cloud sync on, the cloud holds
   * the songs, so a full local cache is not fatal; without it, the error is thrown
   * before anything changes so the visible list stays honest.
   */
  const commit = useCallback((next: LibrarySong[]) => {
    try {
      saveLibrary(next)
    } catch (e) {
      if (!isCloudConfigured) throw e
      console.warn('[piano-web] Could not cache the song library locally:', e)
    }
    songsRef.current = next
    setSongs(next)
  }, [])

  const syncing = useRef(false)
  const lastSyncRef = useRef(0)

  const sync = useCallback(async () => {
    if (!isCloudConfigured || syncing.current) return
    syncing.current = true
    const startedAt = Date.now()
    setCloud((c) => ({ status: 'syncing', lastSyncedAt: lastSyncedAt(c) }))
    try {
      const remote = await fetchCloudSongs()
      const remoteIds = new Set(remote.map((e) => e.song.id))
      const local = songsRef.current
      // Only on this device: never uploaded (or saved before cloud sync existed).
      const pending = local.filter((e) => !e.synced && !remoteIds.has(e.song.id))
      // Uploaded from here while this fetch was in flight, so not in `remote` yet.
      const fresh = local.filter(
        (e) => e.synced && !remoteIds.has(e.song.id) && e.addedAt >= startedAt - 1000,
      )
      // Anything else that was synced but is gone from the cloud was deleted elsewhere.

      let uploadError: unknown = null
      if (pending.length > 0) {
        try {
          await uploadSongs(pending)
        } catch (e) {
          uploadError = e
        }
      }
      const uploaded = pending.map((e) => ({ ...e, synced: uploadError === null }))
      commit([...remote, ...fresh, ...uploaded])

      lastSyncRef.current = Date.now()
      setCloud(
        uploadError
          ? { status: 'error', message: errorText(uploadError), lastSyncedAt: lastSyncRef.current }
          : { status: 'synced', lastSyncedAt: lastSyncRef.current },
      )
    } catch (e) {
      // Offline or misconfigured: keep showing the cached songs.
      setCloud((c) => ({ status: 'error', message: errorText(e), lastSyncedAt: lastSyncedAt(c) }))
    } finally {
      syncing.current = false
    }
  }, [commit])

  // Fetch on load, when the app returns to the foreground, and when back online.
  useEffect(() => {
    if (!isCloudConfigured) return
    void sync()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncRef.current > RESYNC_AFTER_MS) {
        void sync()
      }
    }
    const onOnline = () => void sync()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [sync])

  // Another tab changed the cache.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isLibraryStorageEvent(e)) {
        const next = loadLibrary()
        songsRef.current = next
        setSongs(next)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  /** Saves on this device straight away, then uploads in the background. */
  const add = useCallback(
    (song: Song, source: LibrarySong['source'], category?: LibrarySong['category']) => {
      const entry: LibrarySong = {
        song,
        source,
        addedAt: Date.now(),
        synced: false,
        category: category === 'custom' ? undefined : category,
      }
      commit([...songsRef.current.filter((s) => s.song.id !== song.id), entry])
      if (isCloudConfigured) {
        uploadSongs([entry]).then(
          () => {
            commit(
              songsRef.current.map((s) => (s.song.id === song.id ? { ...s, synced: true } : s)),
            )
            setCloud({ status: 'synced', lastSyncedAt: Date.now() })
          },
          (e: unknown) =>
            setCloud((c) => ({
              status: 'error',
              message: `“${song.title}” is saved on this device and will upload on the next sync. ${errorText(e)}`,
              lastSyncedAt: lastSyncedAt(c),
            })),
        )
      }
      return entry
    },
    [commit],
  )

  /**
   * Deletes from the cloud first (so the song doesn't come back on the next sync),
   * then from this device. Throws a readable error and changes nothing on failure.
   */
  const remove = useCallback(
    async (id: string) => {
      const entry = songsRef.current.find((s) => s.song.id === id)
      if (isCloudConfigured && entry?.synced) await deleteCloudSong(id)
      commit(songsRef.current.filter((s) => s.song.id !== id))
    },
    [commit],
  )

  return { songs, add, remove, cloud, sync }
}

export type SongLibrary = ReturnType<typeof useSongLibrary>

function lastSyncedAt(c: CloudState): number | undefined {
  return c.status === 'off' ? undefined : c.lastSyncedAt
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
