import type { Song } from '../types/song'

/**
 * Library filter categories and difficulty. Kept outside the `Song` schema: starter
 * songs are tagged here by id. A song the user added is always "Custom", plus the
 * one category they filed it under in Add Song (stored with the library entry).
 */

export type SongCategory = 'disney' | 'pop' | 'holiday' | 'beginner' | 'classical' | 'warmup' | 'custom'
export type SongFilter = 'all' | SongCategory
export type SongDifficulty = 'easy' | 'intermediate'

export const CATEGORY_LABELS: Readonly<Record<SongCategory, string>> = {
  disney: 'Disney',
  pop: 'Pop',
  holiday: 'Holiday',
  beginner: 'Beginner',
  classical: 'Classical',
  warmup: 'Warm‑Up',
  custom: 'Custom',
}

export const DIFFICULTY_LABELS: Readonly<Record<SongDifficulty, string>> = {
  easy: 'Easy',
  intermediate: 'Intermediate',
}

export const SONG_FILTERS: ReadonlyArray<{ value: SongFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...(['disney', 'pop', 'holiday', 'beginner', 'classical', 'warmup', 'custom'] as const).map(
    (value) => ({ value, label: CATEGORY_LABELS[value] }),
  ),
]

/** Categories a user can file an added song under ("custom" means Custom only). */
export const USER_CATEGORIES: readonly SongCategory[] = [
  'custom',
  'disney',
  'pop',
  'holiday',
  'beginner',
  'classical',
  'warmup',
]

export function isSongCategory(value: unknown): value is SongCategory {
  return typeof value === 'string' && value in CATEGORY_LABELS
}

const STARTER_TAGS: Readonly<
  Record<string, { categories: readonly SongCategory[]; difficulty: SongDifficulty }>
> = {
  'starter-ode-to-joy': { categories: ['beginner', 'classical'], difficulty: 'easy' },
  'starter-twinkle': { categories: ['beginner'], difficulty: 'easy' },
  'starter-saints': { categories: ['beginner'], difficulty: 'easy' },
  'starter-amazing-grace': { categories: ['beginner'], difficulty: 'easy' },
  'starter-fur-elise': { categories: ['classical'], difficulty: 'intermediate' },
  'starter-canon-in-d': { categories: ['classical'], difficulty: 'intermediate' },
  'starter-open-road': { categories: ['pop'], difficulty: 'easy' },
  'starter-paper-lanterns': { categories: ['pop'], difficulty: 'easy' },
  'starter-warm-up': { categories: ['warmup', 'beginner'], difficulty: 'easy' },
  'starter-hands-together': { categories: ['warmup'], difficulty: 'easy' },
  'starter-jingle-bells': { categories: ['holiday'], difficulty: 'easy' },
  'starter-we-wish-you': { categories: ['holiday'], difficulty: 'easy' },
  'starter-silent-night': { categories: ['holiday'], difficulty: 'easy' },
  'starter-deck-the-halls': { categories: ['holiday'], difficulty: 'easy' },
  'starter-joy-to-the-world': { categories: ['holiday'], difficulty: 'easy' },
  'starter-o-christmas-tree': { categories: ['holiday'], difficulty: 'easy' },
  'starter-away-in-a-manger': { categories: ['holiday'], difficulty: 'easy' },
  'starter-first-noel': { categories: ['holiday'], difficulty: 'easy' },
  'starter-good-king-wenceslas': { categories: ['holiday'], difficulty: 'easy' },
  'starter-carol-of-the-bells': { categories: ['holiday'], difficulty: 'intermediate' },
  'starter-auld-lang-syne': { categories: ['holiday'], difficulty: 'easy' },
  'starter-sleeping-beauty-waltz': { categories: ['disney', 'classical'], difficulty: 'easy' },
  'starter-sugar-plum-fairy': { categories: ['disney', 'classical'], difficulty: 'intermediate' },
  'starter-waltz-of-the-flowers': { categories: ['disney', 'classical'], difficulty: 'easy' },
  'starter-ave-maria': { categories: ['disney', 'classical'], difficulty: 'easy' },
  'starter-sorcerers-apprentice': { categories: ['disney', 'classical'], difficulty: 'intermediate' },
  'starter-pop-anthem-groove': { categories: ['pop'], difficulty: 'intermediate' },
  'starter-piano-ballad': { categories: ['pop'], difficulty: 'easy' },
  'starter-synth-pop-hook': { categories: ['pop'], difficulty: 'intermediate' },
}

/**
 * Every category a song shows under. User songs: the one they picked (if any),
 * then "custom".
 */
export function songCategories(
  id: string,
  userAdded: boolean,
  category?: SongCategory,
): readonly SongCategory[] {
  if (userAdded) return category && category !== 'custom' ? [category, 'custom'] : ['custom']
  return STARTER_TAGS[id]?.categories ?? []
}

/** Tagged for starter songs, estimated from the notes for anything the user added. */
export function songDifficulty(song: Song, userAdded: boolean): SongDifficulty {
  const tagged = userAdded ? undefined : STARTER_TAGS[song.id]?.difficulty
  return tagged ?? estimateDifficulty(song)
}

/**
 * Rough estimate: "intermediate" when the right hand moves fast (more than ~2.6
 * notes a second, or frequent notes under 0.2 s apart), the song leans on black
 * keys, or the right hand plays many three-note chords.
 */
export function estimateDifficulty(song: Song): SongDifficulty {
  const right = song.notes.filter((n) => n.hand === 'right')
  if (right.length === 0 || song.notes.length === 0) return 'easy'

  const onsets: number[] = []
  const perOnset = new Map<number, number>()
  for (const n of right) {
    const t = Math.round(n.startTime * 100) / 100
    if (!perOnset.has(t)) onsets.push(t)
    perOnset.set(t, (perOnset.get(t) ?? 0) + 1)
  }
  onsets.sort((a, b) => a - b)

  const span = Math.max(1, onsets[onsets.length - 1] - onsets[0])
  let quick = 0
  for (let i = 1; i < onsets.length; i++) if (onsets[i] - onsets[i - 1] < 0.2) quick++
  const black = song.notes.filter((n) => [1, 3, 6, 8, 10].includes(n.midi % 12)).length
  let chords = 0
  for (const count of perOnset.values()) if (count >= 3) chords++

  const hard =
    onsets.length / span > 2.6 ||
    quick / onsets.length > 0.05 ||
    black / song.notes.length > 0.15 ||
    chords / onsets.length > 0.1
  return hard ? 'intermediate' : 'easy'
}
