import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  EMPTY_PROGRESS,
  type ProgressMap,
  type SongProgress,
  isProgressStorageEvent,
  loadProgress,
  saveProgress,
} from '../lib/progress'
import type { PracticeResult } from '../lib/scoring'

/** Per-song progress and favorites, persisted in localStorage and synced across tabs. */
export function useSongProgress() {
  const [progress, setProgress] = useState<ProgressMap>(loadProgress)
  const ref = useRef(progress)
  useLayoutEffect(() => {
    ref.current = progress
  })

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isProgressStorageEvent(e)) setProgress(loadProgress())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((id: string, change: (p: SongProgress) => SongProgress) => {
    const next = { ...ref.current, [id]: change(ref.current[id] ?? EMPTY_PROGRESS) }
    ref.current = next
    saveProgress(next)
    setProgress(next)
  }, [])

  /** Playback started: stamp the last-played date. */
  const markPlayed = useCallback(
    (id: string) => update(id, (p) => ({ ...p, lastPlayedAt: Date.now() })),
    [update],
  )

  /** A run reached the end. Only full runs count toward best accuracy and the badge. */
  const recordResult = useCallback(
    (id: string, result: PracticeResult) =>
      update(id, (p) => {
        if (!result.fullRun) return { ...p, lastPlayedAt: result.finishedAt }
        const pct = Math.round(result.accuracy * 100)
        return {
          ...p,
          lastPlayedAt: result.finishedAt,
          completions: p.completions + 1,
          bestAccuracy: Math.max(p.bestAccuracy ?? 0, pct),
        }
      }),
    [update],
  )

  const toggleFavorite = useCallback(
    (id: string) => update(id, (p) => ({ ...p, favorite: !p.favorite })),
    [update],
  )

  /** Clear every song's scores, badges and last-played date. Favorites are kept. */
  const resetProgress = useCallback(() => {
    const next: Record<string, SongProgress> = {}
    for (const [id, p] of Object.entries(ref.current)) {
      if (p.favorite) next[id] = { completions: 0, favorite: true }
    }
    ref.current = next
    saveProgress(next)
    setProgress(next)
  }, [])

  return { progress, markPlayed, recordResult, toggleFavorite, resetProgress }
}

export type SongProgressStore = ReturnType<typeof useSongProgress>
