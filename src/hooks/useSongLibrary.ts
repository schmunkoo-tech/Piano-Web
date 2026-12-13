import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Song } from '../types/song'
import {
  type LibrarySong,
  isLibraryStorageEvent,
  loadLibrary,
  saveLibrary,
} from '../lib/songLibrary'

/** User-added songs, persisted in localStorage and kept in sync across tabs. */
export function useSongLibrary() {
  const [songs, setSongs] = useState<LibrarySong[]>(loadLibrary)
  const songsRef = useRef(songs)
  useLayoutEffect(() => {
    songsRef.current = songs
  })

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isLibraryStorageEvent(e)) setSongs(loadLibrary())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  /** Saves first, so a full-storage error leaves the visible list unchanged. */
  const commit = useCallback((next: LibrarySong[]) => {
    saveLibrary(next)
    songsRef.current = next
    setSongs(next)
  }, [])

  const add = useCallback(
    (song: Song, source: LibrarySong['source']) => {
      const entry: LibrarySong = { song, source, addedAt: Date.now() }
      commit([...songsRef.current.filter((s) => s.song.id !== song.id), entry])
      return entry
    },
    [commit],
  )

  const remove = useCallback(
    (id: string) => commit(songsRef.current.filter((s) => s.song.id !== id)),
    [commit],
  )

  return { songs, add, remove }
}

export type SongLibrary = ReturnType<typeof useSongLibrary>
