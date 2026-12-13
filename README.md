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
