/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd1234.supabase.co. Optional. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase anon (legacy) or publishable key. Public by design; RLS guards the table. */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Admin PIN for adding / deleting songs. Ends up in the client bundle. Optional. */
  readonly VITE_ADMIN_PIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
