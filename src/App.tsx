import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, CircleAlert, Music2, TextQuote, Upload, Waves } from 'lucide-react'
import { PianoKeyboard } from './components/PianoKeyboard'
import { PracticeToolbar } from './components/PracticeToolbar'
import { TransportBar } from './components/TransportBar'
import { type LibraryEntry, SongPicker } from './components/SongPicker'
import { PerformanceSummary } from './components/PerformanceSummary'
import { AddSongModal } from './components/AddSongModal'
import { type InputMode, InputModeControl, type MicVerdict } from './components/InputModeControl'
import { SettingsPopover } from './components/SettingsPopover'
import { MetronomeControl } from './components/MetronomeControl'
import { IconButton } from './components/ui/IconButton'
import { PianoLoadingIndicator } from './components/PianoLoadingIndicator'
import { QwertyControl } from './components/QwertyControl'
import { SegmentedControl } from './components/ui/SegmentedControl'
import { FallingNotesView } from './views/FallingNotesView'
import { ChordsLyricsView } from './views/ChordsLyricsView'
import { isInDialog, isTypingTarget, useQwertyKeyboard } from './hooks/useQwertyKeyboard'
import { useWebMidi } from './hooks/useWebMidi'
import { useMicInput } from './hooks/useMicInput'
import { useSongPlayer, useSongTime } from './hooks/useSongPlayer'
import { useSongLibrary } from './hooks/useSongLibrary'
import { useSongProgress } from './hooks/useSongProgress'
import { COUNT_IN_BEATS, activeHands } from './audio/songPlayer'
import {
  noteOff as audioOff,
  noteOn as audioOn,
  isAppSounding,
  setAppSoundMuted,
} from './audio/engine'
import { isInC, transposeToC } from './lib/theory'
import { midiToPitch } from './lib/notes'
import { FULL_RANGE, focusRange, rangeLabel } from './lib/keyboardRange'
import { enterFullscreen, exitFullscreen, fullscreenElement, onFullscreenChange } from './lib/fullscreen'
import { starterSongs } from './data/starterSongs'
import type { Hand, Song } from './types/song'

// OpenSheetMusicDisplay is heavy: load the view (and OSMD) only when it opens.
const SheetMusicView = lazy(() => import('./views/SheetMusicView'))

type View = 'falling' | 'sheet' | 'chords'

const ZOOM_STORAGE_KEY = 'piano-web:key-zoom'
const MIC_SOUND_STORAGE_KEY = 'piano-web:mic-app-sound'
const QWERTY_HINTS_STORAGE_KEY = 'piano-web:qwerty-hints'
/** QWERTY Piano mode; on unless turned off ("0"), so existing players keep it. */
const QWERTY_PIANO_STORAGE_KEY = 'piano-web:qwerty-piano'
/** Mic right / wrong feedback stays up this long after the note ends. */
const VERDICT_LINGER_MS = 900

function loadFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function loadFlagDefaultOn(key: string): boolean {
  try {
    return localStorage.getItem(key) !== '0'
  } catch {
    return true
  }
}

function saveFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0')
  } catch {
    // Private mode: the choice just isn't remembered.
  }
}

const VIEWS = [
  { value: 'falling', label: 'Falling Notes', icon: <Waves /> },
  { value: 'sheet', label: 'Sheet Music', icon: <Music2 /> },
  { value: 'chords', label: 'Chords & Lyrics', icon: <TextQuote /> },
] as const

export default function App() {
  const library = useSongLibrary()
  const [selectedSong, setBaseSong] = useState<Song>(starterSongs[0])
  const [addOpen, setAddOpen] = useState(false)
  // If the current song is deleted from the library, fall back to the first starter.
  const baseSong =
    selectedSong.id.startsWith('starter-') || library.songs.some((s) => s.song.id === selectedSong.id)
      ? selectedSong
      : starterSongs[0]
  const libraryEntries = useMemo<LibraryEntry[]>(
    () => [
      ...library.songs.map((s) => ({ song: s.song, userAdded: true, category: s.category })),
      ...starterSongs.map((song) => ({ song, userAdded: false })),
    ],
    [library.songs],
  )
  const songProgress = useSongProgress()
  const { markPlayed, recordResult } = songProgress
  const [transposed, setTransposed] = useState(false)
  const [view, setView] = useState<View>('falling')
  const [pressed, setPressed] = useState<ReadonlySet<number>>(() => new Set())
  const [showNoteNames, setShowNoteNames] = useState(false)
  const keyboardRef = useRef<HTMLElement>(null)

  // Transpose happens on the unified Song, before the player or any view sees it.
  const song = useMemo(
    () => (transposed ? transposeToC(baseSong) : baseSong),
    [baseSong, transposed],
  )
  const [player, snapshot] = useSongPlayer(song, baseSong.id)
  const active = useMemo(() => activeHands(snapshot.mix), [snapshot.mix])

  // Progress: stamp "last played" when playback starts, and record each finished run.
  // Progress is keyed by the original song, so a transposed run counts for it too.
  const baseIdRef = useRef(baseSong.id)
  const progressRef = useRef(songProgress.progress)
  useLayoutEffect(() => {
    baseIdRef.current = baseSong.id
    progressRef.current = songProgress.progress
  })
  const [previousBest, setPreviousBest] = useState<number | undefined>()
  useEffect(() => {
    if (snapshot.playing) markPlayed(baseIdRef.current)
  }, [snapshot.playing, markPlayed])
  useEffect(
    () =>
      player.onFinish((result) => {
        const id = baseIdRef.current
        setPreviousBest(progressRef.current[id]?.bestAccuracy)
        recordResult(id, result)
      }),
    [player, recordResult],
  )

  // Keyboard zoom: all 61 keys, or the 2–3 octaves the practiced hands use.
  const [zoomed, setZoomed] = useState(() => loadFlag(ZOOM_STORAGE_KEY))
  const zoomRange = useMemo(() => focusRange(song, active), [song, active])
  const keyRange = zoomed ? zoomRange : FULL_RANGE
  const changeZoom = useCallback((on: boolean) => {
    setZoomed(on)
    saveFlag(ZOOM_STORAGE_KEY, on)
  }, [])

  // Focus mode: full screen (where allowed), and while playing only the music,
  // the transport and the keyboard stay on screen.
  const [focusMode, setFocusMode] = useState(false)
  const focusRef = useRef(false)
  const setFocus = useCallback((on: boolean) => {
    focusRef.current = on
    setFocusMode(on)
  }, [])
  const chromeHidden = focusMode && snapshot.playing
  useEffect(
    () =>
      onFullscreenChange(() => {
        // Leaving fullscreen with the system control also leaves focus mode.
        if (!fullscreenElement() && focusRef.current) setFocus(false)
      }),
    [setFocus],
  )

  // One path for every input source: touch, mouse, QWERTY, Web MIDI (and the mic below).
  const noteOn = useCallback(
    (midi: number, velocity: number) => {
      audioOn(midi, velocity)
      setPressed((prev) => new Set(prev).add(midi))
      player.noteOn(midi)
    },
    [player],
  )
  const noteOff = useCallback(
    (midi: number) => {
      audioOff(midi)
      setPressed((prev) => {
        const next = new Set(prev)
        next.delete(midi)
        return next
      })
      player.noteOff(midi)
    },
    [player],
  )

  // QWERTY Piano mode: letter keys play notes. Off, R and W are free for shortcuts.
  const [qwertyOn, setQwertyOn] = useState(() => loadFlagDefaultOn(QWERTY_PIANO_STORAGE_KEY))
  const qwertyOnRef = useRef(qwertyOn)
  const changeQwertyOn = useCallback((on: boolean) => {
    qwertyOnRef.current = on
    setQwertyOn(on)
    saveFlag(QWERTY_PIANO_STORAGE_KEY, on)
  }, [])
  // Typing in the Add Song sheet must not play notes.
  const qwerty = useQwertyKeyboard({
    onNoteOn: noteOn,
    onNoteOff: noteOff,
    enabled: !addOpen && qwertyOn,
  })
  const [qwertyHints, setQwertyHints] = useState(() => loadFlag(QWERTY_HINTS_STORAGE_KEY))
  const changeQwertyHints = useCallback((on: boolean) => {
    setQwertyHints(on)
    saveFlag(QWERTY_HINTS_STORAGE_KEY, on)
  }, [])
  const midi = useWebMidi({ onNoteOn: noteOn, onNoteOff: noteOff })

  // Mic Mode: the real keyboard already makes the sound, so heard notes go straight
  // to the player (Wait Mode, scoring) and light the key, without the app's synth.
  // Each heard note is judged against the Wait Mode target: green when it matches,
  // amber when it doesn't, shown on the mic chip and over the music.
  const [micVerdict, setMicVerdict] = useState<MicVerdict | null>(null)
  const verdictTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(verdictTimer.current), [])
  const micNoteOn = useCallback(
    (m: number) => {
      const verdict = player.noteOn(m, 'mic')
      window.clearTimeout(verdictTimer.current)
      setMicVerdict(verdict === 'none' ? null : { midi: m, verdict, at: performance.now() })
    },
    [player],
  )
  const micNoteOff = useCallback(
    (m: number) => {
      player.noteOff(m)
      // Keep the feedback up a moment, so a short note still shows it.
      window.clearTimeout(verdictTimer.current)
      verdictTimer.current = window.setTimeout(
        () => setMicVerdict((v) => (v?.midi === m ? null : v)),
        VERDICT_LINGER_MS,
      )
    },
    [player],
  )
  const mic = useMicInput({ onNoteOn: micNoteOn, onNoteOff: micNoteOff, ignore: isAppSounding })
  const [inputMode, setInputMode] = useState<InputMode>('touch')
  const [micAppSound, setMicAppSound] = useState(() => loadFlag(MIC_SOUND_STORAGE_KEY))
  const changeMicAppSound = useCallback((on: boolean) => {
    setMicAppSound(on)
    saveFlag(MIC_SOUND_STORAGE_KEY, on)
  }, [])
  const changeInputMode = (next: InputMode) => {
    if (next === inputMode) {
      // Tapping the picked segment again retries a failed source.
      if (next === 'mic' && mic.status !== 'listening') void mic.start()
      if (next === 'midi' && midi.status !== 'ready') void midi.connect()
      return
    }
    if (inputMode === 'mic') {
      mic.stop()
      setMicVerdict(null)
    }
    if (inputMode === 'midi') midi.disconnect()
    if (next === 'mic') void mic.start()
    if (next === 'midi') void midi.connect()
    setInputMode(next)
  }
  // Keep the tablet's speakers quiet while listening, unless overridden.
  useEffect(() => {
    setAppSoundMuted(inputMode === 'mic' && !micAppSound)
  }, [inputMode, micAppSound])
  const keysDown = useMemo(
    () => (mic.note === null || pressed.has(mic.note) ? pressed : new Set(pressed).add(mic.note)),
    [pressed, mic.note],
  )

  // Desktop shortcuts, off while typing or in a dialog:
  //   Space  play / pause (unless a focused control uses Space itself)
  //   R      restart            W  toggle Wait Mode
  // In QWERTY Piano mode R and W play notes, so there it takes Shift+R / Shift+W.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && focusRef.current && !addOpen) {
        setFocus(false)
        exitFullscreen()
        return
      }
      if (addOpen || e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target) || isInDialog(e.target)) return
      if (e.code === 'Space') {
        if (e.repeat) return
        const t = e.target as HTMLElement | null
        if (t && t !== document.body && t.closest('button, input, select, textarea, [role]')) return
        e.preventDefault()
        player.toggle()
        return
      }
      if (e.code !== 'KeyR' && e.code !== 'KeyW') return
      if (qwertyOnRef.current && !e.shiftKey) return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'KeyR') player.restart()
      else player.setWaitMode(!player.getSnapshot().waitMode)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player, addOpen, setFocus])

  // Keyboard targets: notes of active hands sounding right now, colored by hand.
  const guideSelect = useCallback(
    (t: number) => {
      let key = ''
      for (const n of song.notes) {
        if (n.startTime > t + 0.03) break
        if (active[n.hand] && t < n.startTime + n.duration) key += `${n.midi}${n.hand[0]},`
      }
      return key
    },
    [song, active],
  )
  const guideKey = useSongTime(player, guideSelect)
  const guide = useMemo(() => {
    const map = new Map<number, Hand>()
    for (const part of guideKey.split(',')) {
      if (!part) continue
      map.set(Number(part.slice(0, -1)), part.endsWith('l') ? 'left' : 'right')
    }
    return map
  }, [guideKey])

  const heldLabel = [...keysDown]
    .sort((a, b) => a - b)
    .map(midiToPitch)
    .join('  ')

  const keyLabel =
    transposed && song.key !== baseSong.key ? `${baseSong.key} → ${song.key}` : song.key
  const alreadyInC = isInC(baseSong.key)

  return (
    <div className="flex h-full flex-col gap-3 bg-canvas p-3 pt-[max(12px,env(safe-area-inset-top))] pr-[max(12px,env(safe-area-inset-right))] pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(12px,env(safe-area-inset-left))]">
      {/* Top bar: song + view switcher + sources. Hidden while playing in focus mode. */}
      <header
        hidden={chromeHidden}
        className="glass chrome-in relative z-20 flex items-center gap-4 rounded-sheet px-3 py-1.5"
      >
        <div className="flex min-w-0 flex-1 items-center">
          <SongPicker
            entries={libraryEntries}
            progress={songProgress.progress}
            current={baseSong}
            subtitle={`${song.artist} · ${keyLabel} · ${song.bpm} BPM · ${song.timeSignature.join('/')}`}
            onSelect={setBaseSong}
            onToggleFavorite={songProgress.toggleFavorite}
          />
        </div>

        {/* Icons only on tablets, to make room for the input picker (names stay for VoiceOver). */}
        <div className="shrink-0">
          <SegmentedControl
            label="View"
            segments={VIEWS}
            value={view}
            onChange={setView}
            labelClassName="hidden min-[1500px]:inline"
          />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <PianoLoadingIndicator />
          <InputModeControl
            mode={inputMode}
            onModeChange={changeInputMode}
            mic={mic}
            micVerdict={micVerdict}
            micAppSound={micAppSound}
            onMicAppSoundChange={changeMicAppSound}
            midiStatus={midi.status}
            midiDevice={midi.inputs[0]}
            onMidiConnect={() => void midi.connect()}
          />
          <IconButton
            label="Add song"
            icon={<Upload />}
            selected={addOpen}
            aria-haspopup="dialog"
            onPress={() => setAddOpen(true)}
          />
        </div>
      </header>

      <TransportBar
        player={player}
        snapshot={snapshot}
        zoomLabel={rangeLabel(zoomRange)}
        zoomed={zoomed}
        onZoomChange={changeZoom}
        focusMode={focusMode}
        onFocusPress={() => setFocus(!focusRef.current)}
        onFocusClick={() => (focusRef.current ? enterFullscreen() : exitFullscreen())}
      />

      {!chromeHidden && (
        <PracticeToolbar
          player={player}
          snapshot={snapshot}
          transposed={transposed}
          alreadyInC={alreadyInC}
          onTransposeChange={setTransposed}
          showNoteNames={showNoteNames}
          onShowNoteNamesChange={setShowNoteNames}
          trailing={
            <>
              <MetronomeControl
                songBpm={song.bpm * snapshot.tempo}
                songBeats={song.timeSignature[0]}
              />
              <SettingsPopover
                progress={songProgress.progress}
                onResetProgress={songProgress.resetProgress}
              />
            </>
          }
        />
      )}

      {/* Stage + keyboard: one surface, so falling notes land right on the keys. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-sheet bg-surface">
        <main className="relative min-h-0 flex-1 overflow-hidden">
          {/* Keyed by view: each switch springs the new view in. */}
          <div key={view} className="view-in absolute inset-0">
            {view === 'falling' && (
              <FallingNotesView
                player={player}
                song={song}
                keyboardRef={keyboardRef}
                active={active}
                waiting={snapshot.waiting}
                showNoteNames={showNoteNames}
                layoutKey={`${keyRange.lo}-${keyRange.hi}`}
              />
            )}
            {view === 'sheet' && (
              <Suspense fallback={null}>
                <SheetMusicView player={player} song={song} showNoteNames={showNoteNames} />
              </Suspense>
            )}
            {view === 'chords' && <ChordsLyricsView player={player} song={song} />}
          </div>

          <WaitBanner waiting={snapshot.waiting} pending={snapshot.pending} />
          {inputMode === 'mic' && (
            <MicFeedback
              verdict={micVerdict}
              raised={snapshot.waiting && snapshot.pending.length > 0}
            />
          )}
          <CountInOverlay beat={snapshot.countInBeat} />
          {!chromeHidden && (
            <QwertyControl
              enabled={qwertyOn}
              onEnabledChange={changeQwertyOn}
              baseMidi={qwerty.baseMidi}
              topMidi={qwerty.topMidi}
              canShiftDown={qwerty.canShiftDown}
              canShiftUp={qwerty.canShiftUp}
              onShift={qwerty.shiftOctave}
              showHints={qwertyHints}
              onShowHintsChange={changeQwertyHints}
              forceVisible={qwerty.used}
            />
          )}
        </main>

        {/* 61-key keyboard */}
        <section
          ref={keyboardRef}
          aria-label="Keyboard"
          className="relative h-[30vh] min-h-[180px] shrink-0 bg-[#0b0b0c] px-1 pb-1.5 shadow-[inset_0_8px_12px_rgb(0_0_0/0.6)]"
        >
          <PianoKeyboard
            pressed={keysDown}
            guide={guide}
            showNoteNames={showNoteNames}
            range={keyRange}
            qwerty={qwertyOn ? qwerty.mapped : undefined}
            showQwertyHints={qwertyOn && qwertyHints}
            onNoteOn={noteOn}
            onNoteOff={noteOff}
          />
        </section>
      </div>

      {snapshot.result && (
        <PerformanceSummary
          key={snapshot.result.finishedAt}
          result={snapshot.result}
          songTitle={baseSong.title}
          player={player}
          previousBest={previousBest}
        />
      )}

      <p className="sr-only" aria-live="polite">
        {heldLabel}
      </p>

      <AddSongModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        starterSongs={starterSongs}
        library={library}
        currentId={baseSong.id}
        onAdded={setBaseSong}
        onSelect={setBaseSong}
      />
    </div>
  )
}

/** Big beat number and four dots while the count-in runs. */
function CountInOverlay({ beat }: { beat: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      {beat > 0 && (
        <div className="glass popover-in flex flex-col items-center gap-3 rounded-sheet px-8 py-5">
          <span className="text-footnote font-semibold text-label-secondary uppercase">
            Count-in
          </span>
          <span
            key={beat}
            className="beat-pop text-large-title font-bold text-label tabular-nums"
            aria-label={`Beat ${beat} of ${COUNT_IN_BEATS}`}
          >
            {beat}
          </span>
          <span aria-hidden className="flex items-center gap-2">
            {Array.from({ length: COUNT_IN_BEATS }, (_, i) => (
              <span
                key={i}
                // Passed beats fill in, the current one is bigger: size and fill, not just color.
                className={`rounded-full transition-transform duration-200 ${
                  i < beat ? 'bg-label' : 'border-[1.5px] border-label-secondary'
                } ${i === beat - 1 ? 'size-3' : 'size-2'}`}
              />
            ))}
          </span>
        </div>
      )}
    </div>
  )
}

/**
 * Mic Mode feedback over the music: a green check when the heard note is the one
 * Wait Mode wants, an amber alert (with the note heard) when it isn't.
 */
function MicFeedback({ verdict, raised }: { verdict: MicVerdict | null; raised: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none absolute inset-x-0 flex justify-center ${raised ? 'top-[60px]' : 'top-3'}`}
    >
      {verdict && (
        <div
          key={verdict.at}
          className={`glass beat-pop flex items-center gap-1.5 rounded-full py-1.5 pr-4 pl-3 text-subheadline font-semibold ${
            verdict.verdict === 'match' ? 'text-success' : 'text-warning'
          }`}
        >
          {verdict.verdict === 'match' ? (
            <>
              <Check aria-hidden className="size-[18px] stroke-[2.5]" />
              {midiToPitch(verdict.midi)}
              <span className="font-medium text-label">Correct</span>
            </>
          ) : (
            <>
              <CircleAlert aria-hidden className="size-[18px] stroke-2" />
              <span className="font-medium text-label">Heard</span>
              {midiToPitch(verdict.midi)}
              <span className="font-medium text-label-secondary">· not the target</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Floating hint while Wait Mode holds the clock: which keys to press. */
function WaitBanner({
  waiting,
  pending,
}: {
  waiting: boolean
  pending: ReadonlyArray<{ midi: number; hand: Hand; pitch: string }>
}) {
  const show = waiting && pending.length > 0
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 top-3 flex justify-center"
    >
      {show && (
        <div className="glass popover-in flex items-center gap-2 rounded-full py-1.5 pr-2 pl-4">
          <span className="text-subheadline font-semibold">Play</span>
          {pending.map((p) => (
            <span
              key={`${p.midi}-${p.hand}`}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-subheadline font-bold text-canvas ${
                p.hand === 'left' ? 'bg-hand-left' : 'bg-hand-right'
              }`}
            >
              <span className="sr-only">{p.hand === 'left' ? 'left hand' : 'right hand'}</span>
              <span aria-hidden className="text-caption opacity-75">
                {p.hand === 'left' ? 'L' : 'R'}
              </span>
              {p.pitch}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
