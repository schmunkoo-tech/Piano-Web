import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SongPlayer, type PlayerSnapshot } from '../audio/songPlayer'
import type { Song } from '../types/song'

/**
 * One SongPlayer for the app's lifetime. `song` is the song after Transpose. When
 * `pieceId` is unchanged (e.g. only Transpose was toggled) the clock keeps its place;
 * a new piece starts over.
 */
export function useSongPlayer(song: Song, pieceId: string): [SongPlayer, PlayerSnapshot] {
  const [player] = useState(() => new SongPlayer(song))
  const lastPiece = useRef(pieceId)

  useEffect(() => {
    if (lastPiece.current === pieceId) player.replaceSong(song)
    else player.setSong(song)
    lastPiece.current = pieceId
  }, [player, song, pieceId])

  // Pause when the tab is hidden: rAF stops there and audio would hang.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) player.pause()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      player.dispose()
    }
  }, [player])

  const snapshot = useSyncExternalStore(player.subscribe, player.getSnapshot)
  return [player, snapshot]
}

/**
 * Derive a value from the playback clock without re-rendering every frame: the
 * component only re-renders when `select(time)` changes (compared with `isEqual`).
 * Keep `select` stable (useCallback) and include anything it reads in its deps.
 */
export function useSongTime<T>(
  player: SongPlayer,
  select: (time: number) => T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const [value, setValue] = useState(() => select(player.time))
  const eq = useRef(isEqual)
  useLayoutEffect(() => {
    eq.current = isEqual
  })

  useEffect(() => {
    const update = (t: number) => {
      const next = select(t)
      setValue((prev) => (eq.current(prev, next) ? prev : next))
    }
    update(player.time)
    return player.onTime(update)
  }, [player, select])

  return value
}
