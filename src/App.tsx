import { useCallback, useMemo, useState } from 'react'
import {
  Hourglass,
  Minus,
  Music2,
  Pause,
  Piano,
  Play,
  Plus,
  RotateCcw,
  Tags,
  TextQuote,
  Upload,
  Usb,
  Waves,
  Wand2,
} from 'lucide-react'
import { PianoKeyboard } from './components/PianoKeyboard'
import { IconButton } from './components/ui/IconButton'
import { SegmentedControl } from './components/ui/SegmentedControl'
import { StagePlaceholder } from './views/StagePlaceholder'
import { useQwertyKeyboard } from './hooks/useQwertyKeyboard'
import { useWebMidi } from './hooks/useWebMidi'
import { noteOff as audioOff, noteOn as audioOn } from './audio/engine'
import { midiToPitch } from './lib/notes'
import { demoSong } from './data/demoSong'
import type { Hand, Song } from './types/song'

type View = 'falling' | 'sheet' | 'chords'

const VIEWS = [
  { value: 'falling', label: 'Falling Notes', icon: <Waves /> },
  { value: 'sheet', label: 'Sheet Music', icon: <Music2 /> },
  { value: 'chords', label: 'Chords & Lyrics', icon: <TextQuote /> },
] as const

const TEMPO_STEPS = [50, 60, 70, 80, 90, 100, 110, 125, 150] as const

export default function App() {
  const [song] = useState<Song>(demoSong)
  const [view, setView] = useState<View>('falling')
  const [pressed, setPressed] = useState<ReadonlySet<number>>(() => new Set())
  const [playing, setPlaying] = useState(false)
  const [waitMode, setWaitMode] = useState(true)
  const [handOn, setHandOn] = useState<Record<Hand, boolean>>({ left: true, right: true })
  const [tempoIndex, setTempoIndex] = useState(5) // 100%
  const [showNoteNames, setShowNoteNames] = useState(false)

  // One path for every input source: touch, mouse, QWERTY, Web MIDI.
  const noteOn = useCallback((midi: number, velocity: number) => {
    audioOn(midi, velocity)
    setPressed((prev) => new Set(prev).add(midi))
  }, [])
  const noteOff = useCallback((midi: number) => {
    audioOff(midi)
    setPressed((prev) => {
      const next = new Set(prev)
      next.delete(midi)
      return next
    })
  }, [])

  const qwerty = useQwertyKeyboard({ onNoteOn: noteOn, onNoteOff: noteOff })
  const midi = useWebMidi({ onNoteOn: noteOn, onNoteOff: noteOff })

  // Preview: highlight the song's first chord so the guide colors are visible.
  const guide = useMemo(() => {
    const map = new Map<number, Hand>()
    for (const n of song.notes) {
      if (n.startTime > 0) break
      if (handOn[n.hand]) map.set(n.midi, n.hand)
    }
    return map
  }, [song, handOn])

  const heldLabel = [...pressed]
    .sort((a, b) => a - b)
    .map(midiToPitch)
    .join('  ')

  const midiLabel =
    midi.status === 'ready'
      ? midi.inputs[0] ?? 'MIDI ready'
      : midi.status === 'connecting'
        ? 'Connecting…'
        : midi.status === 'denied'
          ? 'MIDI blocked'
          : midi.status === 'unsupported'
            ? 'No Web MIDI'
            : 'Connect MIDI'

  return (
    <div className="flex h-full flex-col gap-3 bg-canvas p-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))]">
      {/* Top bar: song + view switcher + sources */}
      <header className="glass flex items-center gap-4 rounded-sheet px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-b from-[#ff9f0a] to-[#ff6b00] text-white"
          >
            <Piano className="size-6" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-body font-semibold">{song.title}</h1>
            <p className="truncate text-footnote text-label-secondary">
              {song.artist} · {song.key} · {song.bpm} BPM · {song.timeSignature.join('/')}
            </p>
          </div>
        </div>

        <SegmentedControl label="View" segments={VIEWS} value={view} onChange={setView} />

        <div className="flex flex-1 items-center justify-end gap-2">
          <IconButton
            label={midiLabel}
            showLabel
            icon={<Usb />}
            selected={midi.status === 'ready'}
            tint="bg-success/20 text-success"
            disabled={midi.status === 'unsupported' || midi.status === 'connecting'}
            onPress={() => void midi.connect()}
          />
          <IconButton label="Add song" icon={<Upload />} />
        </div>
      </header>

      {/* Stage: the active learning view (opaque content surface) */}
      <main className="min-h-0 flex-1 overflow-hidden rounded-sheet bg-surface">
        {view === 'falling' && (
          <StagePlaceholder
            icon={<Waves />}
            title="Falling Notes"
            description="Notes fall toward the keys in left-hand cyan and right-hand orange. Play along on your keyboard or tap the keys below."
          />
        )}
        {view === 'sheet' && (
          <StagePlaceholder
            icon={<Music2 />}
            title="Sheet Music"
            description="Grand staff rendered with OpenSheetMusicDisplay, with optional note names under each note."
          />
        )}
        {view === 'chords' && (
          <StagePlaceholder
            icon={<TextQuote />}
            title="Chords & Lyrics"
            description="A lead sheet with chord symbols above the lyrics, following the playhead."
          />
        )}
      </main>

      {/* Transport bar */}
      <div className="glass flex items-center gap-2 rounded-sheet px-3 py-2">
        <IconButton
          label={playing ? 'Pause' : 'Play'}
          icon={playing ? <Pause /> : <Play />}
          selected={playing}
          onPress={() => setPlaying((p) => !p)}
          className="w-14"
        />
        <IconButton label="Restart" icon={<RotateCcw />} onPress={() => setPlaying(false)} />

        <Divider />

        <IconButton
          label="Wait Mode"
          showLabel
          icon={<Hourglass />}
          selected={waitMode}
          onPress={() => setWaitMode((w) => !w)}
        />
        <IconButton
          label="Left hand"
          showLabel
          icon={<HandDot hand="left" />}
          selected={handOn.left}
          tint="bg-hand-left/20 text-hand-left"
          onPress={() => setHandOn((h) => ({ ...h, left: !h.left }))}
        />
        <IconButton
          label="Right hand"
          showLabel
          icon={<HandDot hand="right" />}
          selected={handOn.right}
          tint="bg-hand-right/20 text-hand-right"
          onPress={() => setHandOn((h) => ({ ...h, right: !h.right }))}
        />

        <Divider />

        <div className="flex items-center gap-1" role="group" aria-label="Tempo">
          <IconButton
            label="Slower"
            icon={<Minus />}
            disabled={tempoIndex === 0}
            onPress={() => setTempoIndex((i) => Math.max(0, i - 1))}
          />
          <output
            aria-live="polite"
            className="w-16 text-center text-subheadline font-semibold tabular-nums"
          >
            {TEMPO_STEPS[tempoIndex]}%
          </output>
          <IconButton
            label="Faster"
            icon={<Plus />}
            disabled={tempoIndex === TEMPO_STEPS.length - 1}
            onPress={() => setTempoIndex((i) => Math.min(TEMPO_STEPS.length - 1, i + 1))}
          />
        </div>

        <Divider />

        <IconButton label="Transpose to C" showLabel icon={<Wand2 />} />
        <IconButton
          label="Note names"
          icon={<Tags />}
          selected={showNoteNames}
          onPress={() => setShowNoteNames((s) => !s)}
        />

        <div className="ml-auto flex min-w-0 items-center gap-3 pl-2 text-footnote text-label-secondary">
          <span className="truncate font-mono text-label" aria-live="polite">
            {heldLabel || ' '}
          </span>
          <span className="hidden whitespace-nowrap xl:inline">
            Keys A–; · Octave Z/X · C{Math.floor(qwerty.baseMidi / 12) - 1}
          </span>
        </div>
      </div>

      {/* 61-key keyboard */}
      <section
        aria-label="Keyboard"
        className="h-[30vh] min-h-[180px] shrink-0 overflow-hidden rounded-card bg-[#0b0b0c] p-1.5 pt-0 shadow-[inset_0_8px_12px_rgb(0_0_0/0.6)]"
      >
        <PianoKeyboard
          pressed={pressed}
          guide={guide}
          showNoteNames={showNoteNames}
          onNoteOn={noteOn}
          onNoteOff={noteOff}
        />
      </section>
    </div>
  )
}

function Divider() {
  return <span aria-hidden className="mx-1 h-7 w-px bg-separator" />
}

function HandDot({ hand }: { hand: Hand }) {
  return (
    <svg viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6" fill={`var(--color-hand-${hand})`} />
      <text
        x="10"
        y="13.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        fill="#000"
        stroke="none"
      >
        {hand === 'left' ? 'L' : 'R'}
      </text>
    </svg>
  )
}
