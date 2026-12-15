import type { Song } from '../types/song'
import { parseSong } from './importers/json'
import type { LibrarySong } from './songLibrary'
import { getSupabase } from './supabase'
import { isSongCategory } from './songCategories'

/**
 * The shared `songs` table in Supabase (see `supabase/schema.sql`).
 *
 * Each row keeps the searchable basics in columns and the whole unified `Song`
 * (notes, lyrics, chords, optional MusicXML) plus its import source in `data`.
 * Rows are re-validated through `parseSong()` on the way in, like localStorage
 * entries, so a hand-edited row can't break the app.
 */

const TABLE = 'songs'
const COLUMNS = 'id, title, artist, key, bpm, time_signature, data, created_at'

interface SongRow {
  id: string
  title: string
  artist: string
  key: string
  bpm: number
  time_signature: number[] | null
  data: unknown
  created_at: string
}

interface DbError {
  message: string
  code?: string
}

/** Every shared song, oldest first. Throws a readable error. */
export async function fetchCloudSongs(): Promise<LibrarySong[]> {
  const db = await requireClient()
  const { data, error } = await db.from(TABLE).select(COLUMNS).order('created_at')
  if (error) throw readable(error, 'load')
  const out: LibrarySong[] = []
  for (const row of (data ?? []) as SongRow[]) {
    const entry = rowToEntry(row)
    if (entry) out.push(entry)
  }
  return out
}

/** Adds songs that aren't in the table yet; existing ids are left alone. */
export async function uploadSongs(entries: readonly LibrarySong[]): Promise<void> {
  if (entries.length === 0) return
  const db = await requireClient()
  const { error } = await db
    .from(TABLE)
    .upsert(entries.map(entryToRow), { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw readable(error, 'save')
}

/** Deletes a shared song. Throws when the table refuses, so it can't silently come back. */
export async function deleteCloudSong(id: string): Promise<void> {
  const db = await requireClient()
  const { data, error } = await db.from(TABLE).delete().eq('id', id).select('id')
  if (error) throw readable(error, 'delete')
  if (data && data.length > 0) return

  // Nothing deleted: either another device already removed it (fine), or the
  // table has no delete policy (row still there).
  const check = await db.from(TABLE).select('id').eq('id', id).limit(1)
  if (check.error) throw readable(check.error, 'delete')
  if (check.data && check.data.length > 0) {
    throw new Error(
      'The cloud kept this song: the songs table has no delete policy yet. Run the delete policy from supabase/schema.sql, then try again.',
    )
  }
}

function rowToEntry(row: SongRow): LibrarySong | null {
  try {
    const data = isObject(row.data) ? row.data : {}
    // Columns win over the copy inside `data`, so a title fixed in the Supabase
    // table editor shows up in the app.
    const song = parseSong({
      ...data,
      id: row.id,
      title: row.title,
      artist: row.artist,
      key: row.key,
      bpm: Number(row.bpm),
      timeSignature: row.time_signature ?? data.timeSignature,
    })
    const source = data.source === 'midi' || data.source === 'musicxml' ? data.source : 'json'
    const addedAt = Date.parse(row.created_at)
    return {
      song,
      source,
      addedAt: Number.isFinite(addedAt) ? addedAt : 0,
      synced: true,
      category: isSongCategory(data.category) ? data.category : undefined,
    }
  } catch (e) {
    console.warn(`[piano-web] Skipped unreadable cloud song "${row.id}":`, e)
    return null
  }
}

function entryToRow({ song, source, addedAt, category }: LibrarySong) {
  // `category` rides along in `data`, so the table needs no new column.
  const data: Song & Pick<LibrarySong, 'source' | 'category'> = { ...song, source, category }
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    key: song.key,
    bpm: song.bpm,
    time_signature: song.timeSignature,
    data,
    created_at: new Date(addedAt || Date.now()).toISOString(),
  }
}

async function requireClient() {
  const db = await getSupabase()
  if (!db) throw new Error('Cloud sync is not set up on this build.')
  return db
}

function readable(error: DbError, action: 'load' | 'save' | 'delete'): Error {
  const msg = error.message || ''
  if (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|could not find the table/i.test(msg)) {
    return new Error('The songs table is missing. Run supabase/schema.sql in the Supabase SQL Editor.')
  }
  if (error.code === '42501' || /permission denied|row-level security/i.test(msg)) {
    return new Error(
      `The cloud refused to ${action} songs (permissions). Run supabase/schema.sql in the Supabase SQL Editor to add the grants and policies.`,
    )
  }
  if (/fetch|network|load failed/i.test(msg)) {
    return new Error('Can’t reach the cloud right now. Check the internet connection.')
  }
  return new Error(`Cloud ${action} failed: ${msg || 'unknown error'}`)
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
