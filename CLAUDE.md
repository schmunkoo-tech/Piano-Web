# Piano Web — Project Rules

Tablet-first, dark-mode, Apple-inspired piano learning web app (think GarageBand and
Apple Music on iPadOS). Stack: React 19 + TypeScript + Vite + Tailwind CSS v4, with
`tone`, `@tonejs/midi`, `opensheetmusicdisplay` and `lucide-react`.

Commands: `npm run dev` (dev server), `npm run build` (type check + production build),
`npm run lint` (oxlint).

## 1. Design: Apple Human Interface Guidelines (strict)

These rules come from Apple's HIG. The `/apple-design` skill was requested but is not
installed on this account, so this section is the source of truth until it is.

- **Instant pointer-down feedback.** Piano keys and transport controls react on
  `pointerdown`, never on `click`. No tap delay: keep `touch-action: manipulation`
  (or `none` on the keyboard surface), no 300 ms waits, no hover-only states. Visual
  pressed state and audio both start in the same `pointerdown` handler.
- **Touch targets ≥ 44×44 px** for every tablet control (buttons, toggles, segmented
  controls, sliders' thumbs). Keep ≥ 8 px between adjacent targets. Use the
  `.hit-44` utility or `min-h-11 min-w-11` when the visible glyph is smaller.
  The one exception is the full 61-key strip: 36 white keys across a tablet leaves
  ~32 px per key, offset by very tall keys. Any zoomed/partial keyboard view must
  keep white keys ≥ 44 px wide.
- **Pressed states:** use the `pressable` utility or `IconButton` (`onPress` fires
  on pointerdown, and on click only for keyboard activation).
- **High contrast.** Text ≥ 4.5:1 against its background, large text and icons
  ≥ 3:1. Use the semantic tokens in `src/index.css` (`label`, `label-secondary`,
  `accent`, etc.), never raw hex in components. Never convey state by color alone
  (pair it with an icon, label or shape).
- **Subtle glassmorphism.** Only on floating chrome (toolbars, sheets, popovers,
  modals) via the `.glass` utility: translucent dark fill + `backdrop-blur` + 1 px
  hairline border. Content surfaces (falling notes, sheet music) stay opaque.
- **Fluid spring animations.** Use the `--ease-spring` / `--ease-spring-bouncy`
  tokens (CSS `linear()` springs) for transforms and opacity only; never animate
  layout properties. Exits are faster than entrances. Always honor
  `prefers-reduced-motion` (already globally handled in `src/index.css`).
- **Typography:** the system stack (`-apple-system`, SF Pro on Apple devices). Use
  Apple's type ramp (Large Title 34, Title 28/22/20, Headline 17 semibold, Body 17,
  Callout 16, Subheadline 15, Footnote 13, Caption 12). Nothing below 12 px.
- **Icons:** `lucide-react` only, 1.75–2 px stroke. No emoji as icons. Icon-only
  buttons need an `aria-label`.
- **Color:** Apple system dark palette (systemBackground #000, secondary #1C1C1E,
  tertiary #2C2C2E, systemBlue #0A84FF accent). Left hand = systemTeal-ish cyan,
  right hand = systemOrange, consistently everywhere (keys, falling notes, staff).
- Popovers use `ui/Popover` (portaled, fixed, closes on outside tap / Escape), so a
  toolbar's overflow can't clip them. App settings live in the gear popover at the
  right end of the practice toolbar; "Reset Saved Progress" there asks to confirm
  first and keeps favorites.
- Respect safe areas (`env(safe-area-inset-*)`) and keep visible focus rings for
  keyboard users.
- **Home Screen web app (PWA).** `public/manifest.json` + Apple touch icons in
  `index.html`. The viewport is locked on purpose (Calvin's call, Dec 2026):
  `user-scalable=no`, `overscroll-behavior: none`, `touch-action: pan-x pan-y` on
  `html`/`body`, and `lockViewport()` cancels Safari pinch gestures, so fast playing
  never zooms or bounces the page. Scrollable panels use `overscroll-contain`.

## 2. Target hardware

- **Screen:** tablet in landscape (design at 1180×820 iPad Air; must work 1024–1366
  wide). Desktop is a bonus, phones are not a target.
- **Instrument:** 61-key keyboard, **C2 to C7, MIDI notes 36–96** (36 white + 25
  black keys). Constants live in `src/lib/notes.ts` (`KEYBOARD_MIN_MIDI`,
  `KEYBOARD_MAX_MIDI`). Anything outside that range must be octave-shifted into it
  or flagged, never silently dropped.

## 3. Unified Song Schema — `src/types/song.ts`

Every song, whether built-in, uploaded as `.mid` / `.musicxml`, or pasted as AI JSON,
**must normalize into the single `Song` interface** before any view touches it:

```ts
interface Song {
  id: string;
  title: string;
  artist: string;
  key: string;            // e.g. "C", "F#m", "Bb"
  bpm: number;
  timeSignature: [number, number]; // e.g. [4, 4]
  notes: Array<{
    pitch: string;        // scientific pitch, e.g. "C4", "F#3"
    midi: number;         // 36–96 on the target keyboard
    startTime: number;    // seconds from song start
    duration: number;     // seconds
    hand: 'left' | 'right';
    lyric?: string;
    chord?: string;
  }>;
  musicXml?: string;      // optional raw MusicXML for the Sheet Music view
}
```

- Views (Falling Notes, Sheet Music, Chords/Lyrics), Wait Mode, hand mutes, tempo and
  Transpose read only from `Song`. Never pass raw MIDI/MusicXML/JSON into a view.
- Importers live in `src/lib/importers/` and each returns a `Song` (or throws a
  readable error). Validate pasted JSON with `parseSong()` from
  `src/lib/importers/json.ts`; do not trust it.
- Notes are sorted by `startTime`. `pitch` and `midi` must agree (use the helpers in
  `src/lib/notes.ts`).
- Hand assignment when the source has none: midi < 60 → left, otherwise right.
- MIDI import (`src/lib/importers/midi.ts`, `readMidiFile()`) always drops channel 10
  (General MIDI drums) and reports how many notes it skipped. Each other track is
  listed in Add Song's Tracks group (name, instrument, channel, notes, range) and
  can be switched off; `songFromTracks()` in `midiTracks.ts` rebuilds the song from
  the tracks left on. At least one track stays on.
- `src/lib/exporters/midi.ts` turns any `Song` back into a type-1 `.mid` (one track
  per hand, tempo / meter / key in the header, lyrics and chord markers); the Library
  tab offers JSON and .MID downloads for every song.
- Starter songs (`src/data/starterSongs.ts`, 29 songs) are public domain or written
  for the app; never bundle copyrighted melodies or lyrics (users can add those for
  personal use via Add Song). The Disney filter's starter songs are the public-domain
  concert pieces Disney animated (Tchaikovsky, Schubert, Dukas), arranged from the
  composers' melodies, never Disney's own songs or lyrics; Carol of the Bells uses
  Leontovych's Ukrainian text, not Wilhousky's English words. Sung words go through
  `sing()`, which checks the syllable count (`~` holds a syllable over one more note,
  `_` joins two words on one note). Library filters (All, Disney, Pop, Holiday, Beginner,
  Classical, Warm-Up, Custom) and each starter song's difficulty (Easy / Intermediate)
  are tagged by id in `src/lib/songCategories.ts`. A song the user adds is always
  Custom plus the category picked in Add Song (kept on the library entry and in the
  cloud row's `data.category`); its difficulty is estimated from the notes. Library
  rows show category badges, difficulty, BPM and length.
- Holiday arrangements keep the left hand in one position inside C3–B3 (shared
  voicings in `starterSongs.ts`) and never share a key with the right hand.

## 4. Input: Web MIDI is optional

- The app must be fully usable with **no MIDI device and no Web MIDI support**
  (Safari/iPadOS has none). Feature-detect `navigator.requestMIDIAccess`; never call
  it at import time and never block the UI on it.
- Every feature must work with all three fallbacks on the on-screen 61-key piano:
  **touchscreen (multi-touch, glissando), mouse click, and QWERTY** (see
  `src/hooks/useQwertyKeyboard.ts`: virtual-piano layout, `Z`–`M` + `S D G H J` for the
  lower octave, `Q`–`P` + `2 3 5 6 7 9 0` for the upper octave and a third, default
  C3–E5; `-`/`=` or Left/Right arrows shift the octave; off in text fields and dialogs).
  The **QWERTY Piano** toggle (piano bar, saved per device, on by default) turns that
  mapping off; Shift+letter never plays a note.
- Desktop shortcuts (`App.tsx`), off in text fields and dialogs: `Space` play/pause,
  `R` restart, `W` Wait Mode. With QWERTY Piano on, R and W play notes, so the
  shortcuts take Shift (Shift+R / Shift+W). Buttons carry `aria-keyshortcuts`.
- All input sources feed the same `noteOn(midi, velocity)` / `noteOff(midi)` path so
  Wait Mode and scoring do not care where a note came from.
- Mic Mode (`src/audio/micInput.ts` + `pitchTracker.ts`) has a sensitivity slider
  (noise gate, 0–1, saved per device) beside the Mic segment: inline from 1260 px,
  in a popover below that. The tracker's held-note guard stops speaker wobble,
  overtones and clarity dropouts from re-firing a held key. `SongPlayer.noteOn`
  returns a `NoteVerdict` (`match` / `miss` / `none`) that drives the green / amber
  mic feedback; keep it paired with an icon and words.

- Free-play metronome (`src/audio/metronome.ts` + `MetronomeControl`, in the practice
  toolbar): its own BPM (30–240) and beats per bar, independent of song playback,
  clicks scheduled on the audio clock through the engine's click voice.

## 5. Cloud song sync (optional) and Admin PIN

- `src/lib/supabase.ts` builds a lazily imported Supabase client from
  `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`. Missing either, sync is off and the
  library is localStorage-only. Never require Supabase for any feature.
- `src/lib/cloudSongs.ts` talks to the `songs` table (schema and RLS in
  `supabase/schema.sql`): columns `id, title, artist, key, bpm, time_signature,
  data jsonb, created_at`, where `data` is the full `Song` plus `source`. Rows go
  through `parseSong()` on the way in, like every other source.
- `useSongLibrary` keeps localStorage as the offline cache. With sync on, the cloud is
  the source of truth: fetched on load, on return to the foreground and when back
  online; adds save locally then upload (`synced` flag); deletes hit the cloud first.
- Adding and deleting songs are gated by the Admin PIN (`src/lib/adminPin.ts`,
  `AdminPinDialog`): `VITE_ADMIN_PIN`, or a per-device PIN when unset. Browsing and
  playing must never ask for it. It guards against accidental taps only: the PIN and
  anon key are public in the bundle, and the table's policies are open.

## 6. Code conventions

- Function components + hooks, strict TypeScript, no `any`.
- Audio goes through `src/audio/engine.ts` (zero-lookahead Tone.js context).
  `unlockAudioOnFirstGesture()` in `main.tsx` unlocks it on the first touch/key;
  iPadOS will not start audio from a touch `pointerdown` alone.
- Piano sound is a `Tone.Sampler` with the Salamander Grand Piano samples (CC-BY 3.0,
  self-hosted in `public/audio/salamander/`, C2–C7 every minor third) → subtle reverb →
  limiter. The old `PolySynth` stays as the fallback while samples load or if they
  fail. Decoded samples are trimmed to their attack (no leading silence), and the
  context's `lookAhead` is kept at 0 on every interaction. `public/sw.js` caches the app and samples for offline use; its sample list
  must match `SAMPLE_FILES` in `engine.ts`, and bump its `VERSION` to reset caches.
- Keep heavy libraries (`opensheetmusicdisplay`, `@tonejs/midi`) lazily imported in
  the view/importer that needs them.
