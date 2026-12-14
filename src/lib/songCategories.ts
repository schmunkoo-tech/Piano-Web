/**
 * Library filter categories. Kept outside the `Song` schema: starter songs are
 * tagged here by id, and every song the user added is "Custom".
 */

export type SongCategory = 'beginner' | 'pop' | 'classical' | 'warmup' | 'custom'
export type SongFilter = 'all' | SongCategory

export const SONG_FILTERS: ReadonlyArray<{ value: SongFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'beginner', label: 'Beginner' },
  { value: 'pop', label: 'Pop' },
  { value: 'classical', label: 'Classical' },
  { value: 'warmup', label: 'Warm\u2011Up' },
  { value: 'custom', label: 'Custom' },
]

const STARTER_CATEGORIES: Readonly<Record<string, readonly SongCategory[]>> = {
  'starter-ode-to-joy': ['beginner', 'classical'],
  'starter-twinkle': ['beginner'],
  'starter-saints': ['beginner'],
  'starter-amazing-grace': ['beginner'],
  'starter-fur-elise': ['classical'],
  'starter-canon-in-d': ['classical'],
  'starter-open-road': ['pop'],
  'starter-paper-lanterns': ['pop'],
  'starter-warm-up': ['warmup', 'beginner'],
  'starter-hands-together': ['warmup'],
}

export function songCategories(id: string, userAdded: boolean): readonly SongCategory[] {
  if (userAdded) return ['custom']
  return STARTER_CATEGORIES[id] ?? []
}
