# Piano Web

Tablet-first, dark-mode piano learning app for a 61-key keyboard (C2–C7), inspired by
GarageBand and Apple Music on iPadOS.

```bash
npm install
npm run dev     # http://localhost:5173 (also exposed on your LAN for testing on an iPad)
npm run build   # type check + production build
npm run lint
```

Stack: React 19, TypeScript, Vite, Tailwind CSS v4, Tone.js, @tonejs/midi,
OpenSheetMusicDisplay, lucide-react.

Play with touch, mouse, QWERTY (`A W S E D F T G Y H U J K O L P ;`, `Z`/`X` for octave)
or a Web MIDI keyboard (Chrome/Edge). See `CLAUDE.md` for design and data rules.

## Layout

- `src/types/song.ts`: the unified `Song` schema every source normalizes into
- `src/lib/notes.ts`: keyboard range and pitch helpers
- `src/lib/importers/`: `.mid`, `.musicxml` and JSON importers (JSON done)
- `src/lib/theory.ts`: keys, chord symbols, Transpose to C major / A minor, timing
- `src/lib/musicxml.ts`: MusicXML generated from the unified notes (grand staff,
  ties, lyrics, chord symbols, hand-colored noteheads)
- `src/audio/engine.ts`: low-latency Tone.js synth (player voice + playback voice)
- `src/audio/songPlayer.ts`: the playback clock every view follows: play / pause /
  restart, tempo 40–120%, left/right hand mute and solo, Wait Mode, hit tracking
- `src/hooks/`: QWERTY and Web MIDI input, `useSongPlayer` / `useSongTime`
- `src/components/`: `PianoKeyboard`, `PracticeToolbar`, `SongPicker`, HIG-style UI primitives
- `src/views/`: Falling Notes (canvas), Sheet Music (OSMD, lazy-loaded), Chords & Lyrics
- `src/data/starterSongs.ts`: Ode to Joy (beginner, C major) and Twinkle, Twinkle (G major)

## Practice

- **Wait Mode** (on by default) holds the clock when the next notes reach the hit
  line until you play them, from any input. Off, the song plays itself.
- **Mute / Solo** per hand: a muted hand is silent, drawn hollow and not required by
  Wait Mode. Solo keeps only that hand.
- **Transpose to C Major** shifts notes, chord badges and keyboard targets into
  C major (or A minor) by the smallest move, without losing your place.
- `Space` plays / pauses.

## Cloud song sync (optional)

Songs added with **Add Song** can be shared across devices through a Supabase table,
so a song added on a PC shows up on the tablet the next time the app opens (or comes
back to the foreground). Without the settings below, songs stay in each browser's
localStorage as before.

1. Create a Supabase project, open **SQL Editor > New query**, paste
   [`supabase/schema.sql`](supabase/schema.sql) and press **Run**.
2. Set these environment variables (Vercel: **Settings > Environment Variables**,
   local dev: `.env.local`, see `.env.example`), then redeploy:
   - `VITE_SUPABASE_URL`: the Project URL
   - `VITE_SUPABASE_ANON_KEY`: the anon or publishable key (never the secret key)
   - `VITE_ADMIN_PIN`: optional PIN for adding and deleting songs

**Admin PIN.** Playing and browsing never need it. Adding and deleting songs do. With
`VITE_ADMIN_PIN` unset, each device picks its own PIN the first time.

**Trade-off, on purpose.** This is a family-sized setup, not a secure one: the anon key
and `VITE_ADMIN_PIN` are both readable in the public JavaScript, and the table lets
anyone holding the anon key read, add and delete songs. The PIN stops accidental taps,
not a determined person. To harden it later, drop the insert/delete policies and add
songs through a Postgres function that checks a PIN stored only in the database.
