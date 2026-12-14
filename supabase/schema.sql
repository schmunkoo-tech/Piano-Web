-- Piano Web: shared song library for cloud sync.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run.
-- Safe to run again: it only creates what is missing and resets the policies.

create table if not exists public.songs (
  id             text primary key,                 -- app song id, e.g. "song-1b2c…"
  title          text not null,
  artist         text not null default 'Unknown Artist',
  key            text not null default 'C',        -- e.g. "C", "F#m", "Bb"
  bpm            numeric not null check (bpm > 0),
  time_signature smallint[] not null default '{4,4}',
  data           jsonb not null,                   -- the full Song (notes, lyrics, chords, musicXml) + source
  created_at     timestamptz not null default now()
);

create index if not exists songs_created_at_idx on public.songs (created_at);

-- Row Level Security on, then open exactly three doors for the public (anon) key.
alter table public.songs enable row level security;

drop policy if exists "Anyone can read songs" on public.songs;
create policy "Anyone can read songs"
  on public.songs for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can add songs" on public.songs;
create policy "Anyone can add songs"
  on public.songs for insert
  to anon, authenticated
  with check (true);

-- Lets a delete on one device remove the song everywhere. Without it, deleted
-- songs come back on the next sync (the app tells you so).
drop policy if exists "Anyone can delete songs" on public.songs;
create policy "Anyone can delete songs"
  on public.songs for delete
  to anon, authenticated
  using (true);

-- New Supabase projects no longer expose new tables to the API automatically,
-- so grant access explicitly. No UPDATE: songs are added or deleted, never edited.
grant select, insert, delete on public.songs to anon, authenticated;
