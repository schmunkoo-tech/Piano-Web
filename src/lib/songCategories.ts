/**
 * Library filter categories. Kept outside the `Song` schema: starter songs are
 * tagged here by id, and every song the user added is "Custom".
 */

export type SongCategory = 'beginner' | 'pop' | 'exercises' | 'custom'
export type SongFilter = 'all' | SongCategory

export const SONG_FILTERS: ReadonlyArray<{ value: SongFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'pop', label: 'Pop' },
  { value: 'exercises', label: 'Exercises' },
  { value: 'custom', label: 'Custom' },
]

const STARTER_CATEGORIES: Readonly<Record<string, readonly SongCategory[]>> = {
  'starter-ode-to-joy': ['beginner'],
  'starter-twinkle': ['beginner'],
  'starter-warm-up': ['exercises', 'beginner'],
  'starter-saints': ['beginner'],
  'starter-open-road': ['pop'],
  'starter-amazing-grace': ['beginner'],
}

export function songCategories(id: string, userAdded: boolean): readonly SongCategory[] {
  if (userAdded) return ['custom']
  return STARTER_CATEGORIES[id] ?? []
}
