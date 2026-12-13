import type { Hand, Song } from '../types/song'
import { secondsPerMeasure, songDuration } from './theory'

/**
 * End-of-song scoring.
 *
 * A note counts as hit when it was played in time (free play) or on the first try
 * (Wait Mode: no wrong key pressed while it was due). Only notes of the hands being
 * practiced count. Accuracy per measure finds the weakest section to loop.
 */

export interface MeasureScore {
  /** 0-based measure index. */
  index: number
  total: number
  hit: number
}

export interface WeakSection {
  /** Song seconds, on bar lines. */
  start: number
  end: number
  /** 1-based bar numbers, for display. */
  firstBar: number
  lastBar: number
  accuracy: number
}

export interface PracticeResult {
  songId: string
  /** Scored notes. */
  total: number
  hit: number
  missed: number
  /** 0–1. */
  accuracy: number
  longestStreak: number
  /** The run started at the top of the song, so it counts toward progress. */
  fullRun: boolean
  hands: Record<Hand, boolean>
  waitMode: boolean
  measures: MeasureScore[]
  /** Lowest-accuracy stretch with at least one miss, or null for a clean run. */
  weakest: WeakSection | null
  finishedAt: number
}

/** Bars in the weakest-section window (fewer when the song is shorter). */
const WEAK_WINDOW_BARS = 2

export function scoreRun({
  song,
  from,
  active,
  played,
  fumbled,
  waitMode,
}: {
  song: Song
  /** Song seconds where the run started; earlier notes are not scored. */
  from: number
  active: Record<Hand, boolean>
  played: ReadonlySet<number>
  fumbled: ReadonlySet<number>
  waitMode: boolean
}): PracticeResult | null {
  const spm = secondsPerMeasure(song)
  const measures = new Map<number, MeasureScore>()
  let total = 0
  let hit = 0
  let streak = 0
  let longestStreak = 0

  song.notes.forEach((n, i) => {
    if (!active[n.hand] || n.startTime < from - 1e-6) return
    const ok = played.has(i) && !fumbled.has(i)
    total++
    if (ok) {
      hit++
      streak++
      longestStreak = Math.max(longestStreak, streak)
    } else {
      streak = 0
    }
    const index = Math.max(0, Math.floor(n.startTime / spm + 1e-6))
    const m = measures.get(index) ?? { index, total: 0, hit: 0 }
    m.total++
    if (ok) m.hit++
    measures.set(index, m)
  })

  if (total === 0) return null
  const list = [...measures.values()].sort((a, b) => a.index - b.index)

  return {
    songId: song.id,
    total,
    hit,
    missed: total - hit,
    accuracy: hit / total,
    longestStreak,
    fullRun: from <= 1e-6,
    hands: { ...active },
    waitMode,
    measures: list,
    weakest: weakestSection(list, spm, song),
    finishedAt: Date.now(),
  }
}

/**
 * The window of up to two bars with the lowest accuracy (ties: more misses, then
 * earlier). Windows are anchored on bars that have notes.
 */
function weakestSection(measures: MeasureScore[], spm: number, song: Song): WeakSection | null {
  if (!measures.some((m) => m.hit < m.total)) return null
  const byIndex = new Map(measures.map((m) => [m.index, m]))
  const lastIndex = measures[measures.length - 1].index
  const span = Math.min(WEAK_WINDOW_BARS, lastIndex - measures[0].index + 1)

  let best: { start: number; total: number; hit: number } | null = null
  for (const m of measures) {
    // Keep the window inside the song: slide it back if it would run past the last bar.
    const start = Math.min(m.index, Math.max(measures[0].index, lastIndex - span + 1))
    let total = 0
    let hit = 0
    for (let k = start; k < start + span; k++) {
      const w = byIndex.get(k)
      if (w) {
        total += w.total
        hit += w.hit
      }
    }
    if (total === hit) continue
    const acc = hit / total
    if (
      !best ||
      acc < best.hit / best.total - 1e-9 ||
      (Math.abs(acc - best.hit / best.total) <= 1e-9 && total - hit > best.total - best.hit)
    ) {
      best = { start, total, hit }
    }
  }
  if (!best) return null
  return {
    start: best.start * spm,
    end: Math.min(songDuration(song), (best.start + span) * spm),
    firstBar: best.start + 1,
    lastBar: best.start + span,
    accuracy: best.hit / best.total,
  }
}
