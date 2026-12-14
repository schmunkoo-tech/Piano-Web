import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Optional Supabase connection for cloud song sync.
 *
 * Reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at build time. When either is
 * missing (or the URL is malformed) cloud sync is off and the song library lives in
 * this browser's localStorage only, exactly as before.
 *
 * `@supabase/supabase-js` is imported lazily, so it is never downloaded when sync is
 * off and never delays the first paint when it is on.
 */

const SUPABASE_URL = cleanUrl(import.meta.env.VITE_SUPABASE_URL)
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

export const isCloudConfigured = SUPABASE_URL !== '' && SUPABASE_KEY !== ''

let clientPromise: Promise<SupabaseClient> | null = null

/** The shared client, or null when cloud sync isn't configured. */
export async function getSupabase(): Promise<SupabaseClient | null> {
  if (!isCloudConfigured) return null
  clientPromise ??= import('@supabase/supabase-js')
    .then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_KEY, {
        // No sign-in: the app only uses the public key, so skip session storage.
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      }),
    )
    .catch((e: unknown) => {
      clientPromise = null // let the next sync try the import again (e.g. offline)
      throw e
    })
  return clientPromise
}

function cleanUrl(raw: string | undefined): string {
  const value = raw?.trim().replace(/\/+$/, '') ?? ''
  if (!value) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? value : ''
  } catch {
    console.warn('[piano-web] VITE_SUPABASE_URL is not a valid URL; cloud sync is off.')
    return ''
  }
}
