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
- `src/audio/engine.ts`: low-latency Tone.js synth
- `src/hooks/`: QWERTY and Web MIDI input
- `src/components/`: `PianoKeyboard` and HIG-style UI primitives
- `src/views/`: Falling Notes, Sheet Music, Chords & Lyrics (placeholders for now)
