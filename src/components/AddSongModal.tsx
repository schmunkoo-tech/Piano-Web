import {
  type DragEvent,
  type ReactNode,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Braces,
  Check,
  ChevronsUpDown,
  ClipboardPaste,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FileCode2,
  FileMusic,
  FolderOpen,
  LoaderCircle,
  Lock,
  LockOpen,
  Minus,
  Music2,
  Piano,
  Plus,
  RefreshCw,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react'
import type { Song } from '../types/song'
import type { CloudState, SongLibrary } from '../hooks/useSongLibrary'
import { type AdminPin, useAdminPin } from '../hooks/useAdminPin'
import type { LibrarySong } from '../lib/songLibrary'
import { parseSong } from '../lib/importers/json'
import { promptTemplate } from '../lib/importers/promptTemplate'
import { ACCEPTED_EXTENSIONS, type FileImport, importSongFile } from '../lib/importers/file'
import { type MidiTrack, songFromTracks } from '../lib/importers/midiTracks'
import {
  DEFAULT_SPLIT_MIDI,
  fileSlug,
  fitToKeyboard,
  songToJson,
  splitHands,
  swapHands,
} from '../lib/songTools'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIN_MIDI, midiToPitch } from '../lib/notes'
import { newId } from '../lib/id'
import { downloadSongMidi } from '../lib/exporters/midi'
import { CATEGORY_LABELS, type SongCategory, USER_CATEGORIES } from '../lib/songCategories'
import { IconButton } from './ui/IconButton'
import { SegmentedControl } from './ui/SegmentedControl'
import { Switch } from './ui/Switch'
import { SongPreview } from './SongPreview'
import { AdminPinDialog } from './AdminPinDialog'

type Tab = 'upload' | 'json' | 'library'

const TABS = [
  { value: 'upload', label: 'Upload File', icon: <Upload /> },
  { value: 'json', label: 'Paste AI JSON', icon: <Braces /> },
  { value: 'library', label: 'Library', icon: <Music2 /> },
] as const

interface AddSongModalProps {
  open: boolean
  onClose: () => void
  starterSongs: readonly Song[]
  library: SongLibrary
  currentId: string
  /** A song was added (and should become the current song). */
  onAdded: (song: Song) => void
  /** Pick a song from the Library tab. */
  onSelect: (song: Song) => void
}

/** Runs `then` straight away when the Admin PIN is unlocked, else asks for it first. */
type RequireAdmin = (reason: string, then: () => void) => void

/** A ready-to-add song from one of the tabs, or why it isn't ready. */
type Draft =
  | { state: 'empty' }
  | { state: 'busy' }
  | { state: 'error'; message: string }
  | { state: 'ready'; song: Song; source: LibrarySong['source'] }

/**
 * Add Song sheet: upload a .mid / .musicxml file or paste an AI-written JSON
 * playsheet, preview it against the 61-key range, and save it to the library.
 * Every path ends in the unified `Song` before anything else sees it.
 */
export function AddSongModal(props: AddSongModalProps) {
  const { open, onClose } = props
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [closing, setClosing] = useState(false)

  // Open with showModal() for focus containment and inert background.
  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) {
      setClosing(false)
      d.showModal()
    } else if (!open && d.open) {
      d.close()
    }
  }, [open])

  const requestClose = useCallback(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return onClose()
    setClosing(true)
    window.setTimeout(onClose, 190)
  }, [onClose])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="add-song-title"
      data-closing={closing ? '' : undefined}
      onCancel={(e) => {
        e.preventDefault()
        requestClose()
      }}
      onPointerDown={(e) => {
        // Tap on the dimmed backdrop (the dialog element itself) closes.
        if (e.target === e.currentTarget) requestClose()
      }}
      className="sheet-dialog m-auto h-[min(720px,calc(100dvh-48px))] w-[min(780px,calc(100vw-48px))] max-w-none overflow-visible bg-transparent p-0 text-label"
    >
      {open && <SheetBody {...props} onClose={requestClose} />}
    </dialog>
  )
}

function SheetBody({
  onClose,
  starterSongs,
  library,
  currentId,
  onAdded,
  onSelect,
}: AddSongModalProps) {
  // Adding and deleting need the Admin PIN; browsing and playing never do.
  const admin = useAdminPin()
  const [pinRequest, setPinRequest] = useState<{ reason: string; then: () => void } | null>(null)
  const requireAdmin = useCallback<RequireAdmin>(
    (reason, then) => {
      if (admin.unlocked) then()
      else setPinRequest({ reason, then })
    },
    [admin.unlocked],
  )

  // Locked: open on the Library, where everything can still be played.
  const [tab, setTab] = useState<Tab>(() => (admin.unlocked ? 'upload' : 'library'))
  const [uploadDraft, setUploadDraft] = useState<Draft>({ state: 'empty' })
  const [jsonDraft, setJsonDraft] = useState<Draft>({ state: 'empty' })
  const [saveError, setSaveError] = useState('')
  const [category, setCategory] = useState<SongCategory>('custom')
  const draft = tab === 'upload' ? uploadDraft : tab === 'json' ? jsonDraft : null
  const addLocked = tab !== 'library' && !admin.unlocked

  const save = () => {
    if (draft?.state !== 'ready' || !admin.unlocked) return
    const { song } = fitToKeyboard(draft.song)
    const stored = { ...song, id: newId() }
    try {
      library.add(stored, draft.source, category)
      onAdded(stored)
      onClose()
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="glass flex h-full flex-col overflow-hidden rounded-sheet bg-surface/95!">
      {/* iPadOS sheet navigation bar */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pt-2">
        <div>{tab !== 'library' && <TextButton onClick={onClose}>Cancel</TextButton>}</div>
        <h2 id="add-song-title" className="text-body font-semibold">
          {tab === 'library' ? 'Library' : 'Add Song'}
        </h2>
        <div className="flex justify-end">
          {tab === 'library' ? (
            <TextButton onClick={onClose} strong>
              Done
            </TextButton>
          ) : (
            <TextButton onClick={save} strong disabled={draft?.state !== 'ready' || !admin.unlocked}>
              Add
            </TextButton>
          )}
        </div>
      </header>

      <div className="flex justify-center px-4 pt-2 pb-3">
        <SegmentedControl
          label="Add song from"
          segments={TABS}
          value={tab}
          onChange={(t) => {
            setTab(t)
            setSaveError('')
          }}
        />
      </div>

      {saveError && (
        <p
          role="alert"
          className="mx-4 mb-2 flex items-center gap-2 rounded-control bg-danger/15 px-3 py-2 text-footnote text-label"
        >
          <TriangleAlert aria-hidden className="size-4 shrink-0 stroke-2 text-danger" />
          {saveError}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        {addLocked && (
          <LockedPanel
            setupNeeded={admin.setupNeeded}
            onUnlock={() => requireAdmin('to add songs', () => {})}
          />
        )}
        {/* Tabs stay mounted so switching back keeps a half-finished import. */}
        <div hidden={tab !== 'upload' || addLocked}>
          <UploadTab
            onDraft={setUploadDraft}
            categoryField={<CategoryField value={category} onChange={setCategory} />}
          />
        </div>
        <div hidden={tab !== 'json' || addLocked}>
          <JsonTab
            onDraft={setJsonDraft}
            categoryField={<CategoryField value={category} onChange={setCategory} />}
          />
        </div>
        {tab === 'library' && (
          <LibraryTab
            starterSongs={starterSongs}
            library={library}
            currentId={currentId}
            admin={admin}
            requireAdmin={requireAdmin}
            onSelect={(s) => {
              onSelect(s)
              onClose()
            }}
          />
        )}
      </div>

      <AdminPinDialog
        open={pinRequest !== null}
        admin={admin}
        reason={pinRequest?.reason ?? ''}
        onCancel={() => setPinRequest(null)}
        onUnlocked={() => {
          pinRequest?.then()
          setPinRequest(null)
        }}
      />
    </div>
  )
}

/** Shown on Upload File / Paste AI JSON while the Admin PIN is locked. */
function LockedPanel({ setupNeeded, onUnlock }: { setupNeeded: boolean; onUnlock: () => void }) {
  return (
    <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-card bg-surface-raised/50 px-6 text-center">
      <Lock aria-hidden className="size-11 stroke-[1.75] text-label-secondary" />
      <div>
        <p className="text-body font-semibold">Adding songs needs the Admin PIN</p>
        <p className="mt-1 text-subheadline text-label-secondary">
          Every song can be played without it. Browse them in the Library tab.
        </p>
      </div>
      <button
        type="button"
        onClick={onUnlock}
        className="pressable inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-5 text-subheadline font-semibold text-white"
      >
        <LockOpen aria-hidden className="size-5 stroke-[1.9]" />
        {setupNeeded ? 'Create Admin PIN' : 'Enter PIN'}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 1: Upload File

interface ImportTabProps {
  onDraft: (d: Draft) => void
  /** Where the song will show in the library, placed beside the song's details. */
  categoryField: ReactNode
}

function UploadTab({ onDraft, categoryField }: ImportTabProps) {
  const inputId = useId()
  const [loaded, setLoaded] = useState<FileImport | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [split, setSplit] = useState(DEFAULT_SPLIT_MIDI)
  const [swap, setSwap] = useState(false)
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  /** MIDI tracks switched off in the Tracks group, by track index. */
  const [mutedTracks, setMutedTracks] = useState<ReadonlySet<number>>(() => new Set())

  const load = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const result = await importSongFile(file)
      setLoaded(result)
      setTitle(result.song.title)
      setArtist(result.song.artist === 'Unknown Artist' ? '' : result.song.artist)
      setSplit(DEFAULT_SPLIT_MIDI)
      setSwap(false)
      setMutedTracks(new Set())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  // The song as it will be saved: hands re-split live as the controls change.
  const song = useMemo(() => {
    if (!loaded) return null
    const tracks = loaded.midi?.tracks ?? []
    const chosen =
      mutedTracks.size > 0
        ? songFromTracks(
            loaded.song,
            tracks,
            new Set(tracks.map((t) => t.index).filter((i) => !mutedTracks.has(i))),
          )
        : loaded.song
    const handed =
      loaded.source === 'midi'
        ? splitHands(chosen, split, swap)
        : swap
          ? swapHands(loaded.song)
          : loaded.song
    return {
      ...handed,
      title: title.trim() || loaded.song.title,
      artist: artist.trim() || 'Unknown Artist',
    }
  }, [loaded, mutedTracks, split, swap, title, artist])

  useEffect(() => {
    if (busy) onDraft({ state: 'busy' })
    else if (song && loaded) onDraft({ state: 'ready', song, source: loaded.source })
    else onDraft({ state: 'empty' })
  }, [busy, song, loaded, onDraft])

  const dropProps = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      setDragging(true)
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      setDragging(false)
      void load(e.dataTransfer.files[0])
    },
  }

  const fileInput = (
    <input
      id={inputId}
      type="file"
      accept={[...ACCEPTED_EXTENSIONS, 'audio/midi', 'audio/x-midi'].join(',')}
      className="sr-only"
      onChange={(e) => {
        void load(e.currentTarget.files?.[0])
        e.currentTarget.value = ''
      }}
    />
  )

  if (!loaded) {
    return (
      <div className="flex flex-col gap-3">
        <div
          {...dropProps}
          className={`flex h-72 flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed px-6 text-center transition-colors duration-200 ${
            dragging ? 'border-accent bg-accent/10' : 'border-separator bg-surface-raised/50'
          }`}
        >
          {busy ? (
            <LoaderCircle aria-hidden className="size-10 animate-spin text-label-secondary" />
          ) : (
            <FileMusic aria-hidden className="size-11 stroke-[1.75] text-accent" />
          )}
          <div>
            <p className="text-body font-semibold">
              {busy ? 'Reading file…' : 'Drop a MIDI or MusicXML file'}
            </p>
            <p className="mt-1 text-subheadline text-label-secondary">
              .mid or .musicxml, up to 5 MB. MIDI drums are left out, and the notes are
              split into hands at Middle C.
            </p>
          </div>
          {fileInput}
          <label
            htmlFor={inputId}
            className="pressable inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-5 text-subheadline font-semibold text-white"
          >
            <FolderOpen aria-hidden className="size-5 stroke-[1.9]" />
            Choose File
          </label>
        </div>
        {error && <ErrorNote message={error} />}
      </div>
    )
  }

  const isMidi = loaded.source === 'midi'
  return (
    <div {...dropProps} className="flex flex-col gap-4">
      {/* File row */}
      <div
        className={`flex items-center gap-3 rounded-card bg-surface-raised p-2 pl-3 transition-colors ${
          dragging ? 'ring-2 ring-accent' : ''
        }`}
      >
        {isMidi ? (
          <FileMusic aria-hidden className="size-6 shrink-0 stroke-[1.9] text-accent" />
        ) : (
          <FileCode2 aria-hidden className="size-6 shrink-0 stroke-[1.9] text-accent" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-callout font-semibold">{loaded.fileName}</p>
          <p className="text-footnote text-label-secondary">
            {isMidi ? 'MIDI file' : 'MusicXML score'} · drop another file to replace it
          </p>
        </div>
        {busy && <LoaderCircle aria-hidden className="size-5 animate-spin text-label-secondary" />}
        {fileInput}
        <label
          htmlFor={inputId}
          className="pressable inline-flex min-h-11 items-center rounded-control bg-fill-secondary px-4 text-subheadline font-medium hover:bg-fill"
        >
          Replace
        </label>
      </div>
      {error && <ErrorNote message={error} />}

      <Group title="Details">
        <Field label="Title" value={title} onChange={setTitle} />
        <Field label="Artist" value={artist} onChange={setArtist} placeholder="Unknown Artist" />
      </Group>

      {categoryField}

      {loaded.midi && (loaded.midi.tracks.length > 1 || loaded.midi.drumNotes > 0) && (
        <TracksGroup
          tracks={loaded.midi.tracks}
          drumNotes={loaded.midi.drumNotes}
          muted={mutedTracks}
          onChange={setMutedTracks}
        />
      )}

      <Group
        title="Hands"
        footer={
          isMidi
            ? `Notes below ${midiToPitch(split)} go to the left hand, ${midiToPitch(split)} and up to the right.`
            : 'Hands follow the staves: treble is the right hand, bass is the left.'
        }
      >
        {isMidi && <SplitStepper value={split} onChange={setSplit} />}
        <Switch
          label="Swap hands"
          checked={swap}
          onChange={setSwap}
          description={isMidi ? 'Low notes to the right hand, high notes to the left.' : undefined}
        />
      </Group>

      {song && <SongPreview song={song} />}
    </div>
  )
}

/**
 * One switch per melodic MIDI track, so a part (a bass line, strings, a second
 * melody) can be left out. Drum-channel notes never get this far.
 */
function TracksGroup({
  tracks,
  drumNotes,
  muted,
  onChange,
}: {
  tracks: readonly MidiTrack[]
  drumNotes: number
  muted: ReadonlySet<number>
  onChange: (muted: ReadonlySet<number>) => void
}) {
  const playing = tracks.length - muted.size
  const drums =
    drumNotes > 0
      ? `Drums on channel 10 were left out (${drumNotes.toLocaleString()} ${drumNotes === 1 ? 'note' : 'notes'}).`
      : ''
  const footer =
    tracks.length > 1 ? `Turn off any part you don’t want to play. ${drums}`.trim() : drums
  return (
    <Group title="Tracks" footer={footer}>
      {tracks.map((track) => {
        const on = !muted.has(track.index)
        const onlyOne = on && playing === 1
        const details = [
          track.instrument && track.instrument !== track.name ? track.instrument : '',
          `Channel ${track.channel}`,
          `${track.notes.length.toLocaleString()} ${track.notes.length === 1 ? 'note' : 'notes'}`,
          `${midiToPitch(track.low)}–${midiToPitch(track.high)}`,
        ].filter(Boolean)
        return (
          <Switch
            key={track.index}
            label={track.name}
            checked={on}
            disabled={onlyOne}
            description={[...details, ...(onlyOne && tracks.length > 1 ? ['last track on'] : [])].join(' · ')}
            onChange={(next) => {
              const updated = new Set(muted)
              if (next) updated.delete(track.index)
              else updated.add(track.index)
              onChange(updated)
            }}
          />
        )
      })}
    </Group>
  )
}

function SplitStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const min = KEYBOARD_MIN_MIDI + 1
  const max = KEYBOARD_MAX_MIDI
  return (
    <div className="flex min-h-11 items-center gap-3 py-1">
      <span className="flex-1 text-body">Split point</span>
      {value !== DEFAULT_SPLIT_MIDI && (
        <button
          type="button"
          onClick={() => onChange(DEFAULT_SPLIT_MIDI)}
          className="pressable min-h-11 rounded-control px-2 text-subheadline text-accent"
        >
          Reset to C4
        </button>
      )}
      <div className="flex items-center gap-2" role="group" aria-label="Split point">
        <IconButton
          label="Lower split point"
          icon={<Minus />}
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - 1))}
        />
        <output
          aria-live="polite"
          className="w-14 text-center text-body font-semibold tabular-nums"
        >
          {midiToPitch(value)}
        </output>
        <IconButton
          label="Raise split point"
          icon={<Plus />}
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + 1))}
        />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab 2: Paste AI JSON

function JsonTab({ onDraft, categoryField }: ImportTabProps) {
  const textId = useId()
  const [text, setText] = useState('')
  const [songName, setSongName] = useState('')
  const [copied, setCopied] = useState(false)
  const [pasteError, setPasteError] = useState('')
  const deferred = useDeferredValue(text)

  // Live validation through the same parseSong() every import path uses.
  const result = useMemo((): Draft => {
    if (!deferred.trim()) return { state: 'empty' }
    try {
      return { state: 'ready', song: parseSong(deferred), source: 'json' }
    } catch (e) {
      return { state: 'error', message: e instanceof Error ? e.message : String(e) }
    }
  }, [deferred])

  useEffect(() => onDraft(result), [result, onDraft])

  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(t)
  }, [copied])

  const copyPrompt = async () => {
    if (await copyText(promptTemplate(songName))) setCopied(true)
  }

  const paste = async () => {
    setPasteError('')
    try {
      setText(await navigator.clipboard.readText())
    } catch {
      setPasteError('Paste isn’t allowed here. Tap the box and paste instead.')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Group
        title="1. Ask an AI"
        footer="Copies a prompt that spells out this app’s exact song format (title, key, bpm, time signature, and notes with pitch, midi, timing, hand, lyric and chord), ready for any AI chat."
      >
        <div className="flex items-center gap-3 py-1">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Song to ask for</span>
            <input
              type="text"
              value={songName}
              onChange={(e) => setSongName(e.currentTarget.value)}
              placeholder="Song and artist (optional)"
              className="min-h-11 w-full rounded-control bg-fill-secondary px-3 text-callout text-label placeholder:text-label-tertiary"
            />
          </label>
          <button
            type="button"
            onClick={() => void copyPrompt()}
            className={`pressable inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-4 text-subheadline font-semibold ${
              copied ? 'bg-success/20 text-success' : 'bg-accent text-white'
            }`}
          >
            {copied ? (
              <Check aria-hidden className="size-5 stroke-2" />
            ) : (
              <Copy aria-hidden className="size-5 stroke-[1.9]" />
            )}
            {copied ? 'Copied' : 'Copy Prompt Template'}
          </button>
        </div>
      </Group>

      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-3 px-1">
          <label htmlFor={textId} className="text-footnote font-semibold text-label-secondary uppercase">
            2. Paste the JSON
          </label>
          <div className="flex gap-2">
            {text && (
              <IconButton label="Clear" showLabel icon={<X />} onPress={() => setText('')} />
            )}
            <IconButton
              label="Paste"
              showLabel
              icon={<ClipboardPaste />}
              onPress={() => void paste()}
            />
          </div>
        </div>
        <textarea
          id={textId}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={result.state === 'error'}
          aria-describedby={`${textId}-status`}
          placeholder={'{\n  "title": "…",\n  "key": "C",\n  "bpm": 100,\n  "notes": [ … ]\n}'}
          className={`h-56 w-full resize-y rounded-card bg-canvas/60 p-3 font-mono text-callout leading-snug text-label placeholder:text-label-tertiary ${
            result.state === 'error' ? 'ring-2 ring-danger/70' : 'ring-1 ring-separator'
          }`}
        />
        {pasteError && <ErrorNote message={pasteError} />}
      </section>

      <div id={`${textId}-status`} aria-live="polite">
        {result.state === 'empty' && (
          <p className="px-1 text-footnote text-label-secondary">
            Paste the AI’s answer above. Code fences and extra sentences around the JSON are fine.
          </p>
        )}
        {result.state === 'error' && <ErrorNote title="Not valid yet" message={result.message} />}
        {result.state === 'ready' && (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 px-1 text-subheadline">
              <Check aria-hidden className="size-5 shrink-0 stroke-[2.25] text-success" />
              <span>
                <strong className="font-semibold">{result.song.title}</strong>
                <span className="text-label-secondary"> · {result.song.artist}</span>
              </span>
            </p>
            {categoryField}
            <SongPreview song={result.song} />
          </div>
        )}
      </div>
    </div>
  )
}

/** Clipboard API needs a secure context; fall back to execCommand on LAN http. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    // Inside the open modal, or the inert page behind it can't take the selection.
    ;(document.querySelector('dialog[open]') ?? document.body).append(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

// ---------------------------------------------------------------------------
// Tab 3: Library (built-in + added songs, export / delete)

function LibraryTab({
  starterSongs,
  library,
  currentId,
  admin,
  requireAdmin,
  onSelect,
}: {
  starterSongs: readonly Song[]
  library: SongLibrary
  currentId: string
  admin: AdminPin
  requireAdmin: RequireAdmin
  onSelect: (song: Song) => void
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const mine = [...library.songs].sort((a, b) => b.addedAt - a.addedAt)
  const cloudOn = library.cloud.status !== 'off'

  const exportMidi = (song: Song) => {
    setError('')
    downloadSongMidi(song).catch((e: unknown) =>
      setError(`Couldn’t make a MIDI file: ${e instanceof Error ? e.message : String(e)}`),
    )
  }

  const remove = async (id: string) => {
    setError('')
    setDeletingId(id)
    try {
      await library.remove(id)
      setConfirmId(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Group title="Sharing" flush>
        <CloudRow cloud={library.cloud} onSync={() => void library.sync()} />
        <div className="flex min-h-14 items-center gap-3 py-1.5 pr-2 pl-3">
          <StatusIcon>{admin.unlocked ? <LockOpen /> : <Lock />}</StatusIcon>
          <span className="min-w-0 flex-1">
            <span className="block text-callout font-semibold">
              Admin {admin.unlocked ? 'Unlocked' : 'Locked'}
            </span>
            <span className="block text-footnote text-label-secondary">
              {admin.unlocked
                ? 'Adding and deleting songs is allowed until you lock or close the app.'
                : 'Anyone can play. Adding and deleting songs need the PIN.'}
            </span>
          </span>
          {admin.unlocked ? (
            <IconButton label="Lock" showLabel icon={<Lock />} onPress={admin.lock} />
          ) : (
            <IconButton
              label={admin.setupNeeded ? 'Create PIN' : 'Unlock'}
              showLabel
              icon={<LockOpen />}
              onClick={() => requireAdmin('to add and delete songs', () => {})}
            />
          )}
        </div>
      </Group>

      {error && <ErrorNote message={error} />}
      <Group title={`${cloudOn ? 'Shared Songs' : 'My Songs'} (${mine.length})`} flush>
        {mine.length === 0 ? (
          <p className="px-3 py-4 text-subheadline text-label-secondary">
            {cloudOn
              ? 'Songs you upload or paste are shared with every device that opens this app.'
              : 'Songs you upload or paste are saved in this browser and show up here.'}
          </p>
        ) : (
          mine.map((entry) => (
            <SongRow
              key={entry.song.id}
              song={entry.song}
              icon={entry.source === 'midi' ? <FileMusic /> : entry.source === 'musicxml' ? <FileCode2 /> : <Braces />}
              detail={`${sourceName(entry.source)} · added ${new Date(entry.addedAt).toLocaleDateString()}${
                cloudOn && !entry.synced ? ' · not uploaded yet' : ''
              }`}
              current={entry.song.id === currentId}
              onSelect={() => onSelect(entry.song)}
            >
              <DownloadButton format="JSON" title={entry.song.title} onPress={() => downloadSong(entry.song)} />
              <DownloadButton format=".MID" title={entry.song.title} onPress={() => exportMidi(entry.song)} />
              {confirmId === entry.song.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => void remove(entry.song.id)}
                    disabled={deletingId === entry.song.id}
                    className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-control bg-danger px-3 text-subheadline font-semibold text-white disabled:opacity-60"
                  >
                    {deletingId === entry.song.id ? (
                      <LoaderCircle aria-hidden className="size-4 animate-spin stroke-2" />
                    ) : (
                      <Trash2 aria-hidden className="size-4 stroke-2" />
                    )}
                    {deletingId === entry.song.id ? 'Deleting…' : cloudOn ? 'Delete Everywhere' : 'Delete'}
                  </button>
                  <IconButton label="Keep song" icon={<X />} onPress={() => setConfirmId(null)} />
                </>
              ) : (
                <IconButton
                  label={`Delete ${entry.song.title}`}
                  icon={<Trash2 />}
                  className="text-danger"
                  // Click, not pointerdown: the PIN field can then raise the iPad keyboard.
                  onClick={() =>
                    requireAdmin(`to delete “${entry.song.title}”`, () => setConfirmId(entry.song.id))
                  }
                />
              )}
            </SongRow>
          ))
        )}
      </Group>

      <Group title="Starter Songs" flush footer="Built-in songs can be downloaded but not deleted. JSON reopens in Paste AI JSON; .MID opens in GarageBand, Logic or MuseScore.">
        {starterSongs.map((s) => (
          <SongRow
            key={s.id}
            song={s}
            icon={<Piano />}
            detail="Built-in"
            current={s.id === currentId}
            onSelect={() => onSelect(s)}
          >
            <DownloadButton format="JSON" title={s.title} onPress={() => downloadSong(s)} />
            <DownloadButton format=".MID" title={s.title} onPress={() => exportMidi(s)} />
          </SongRow>
        ))}
      </Group>
    </div>
  )
}

function CloudRow({ cloud, onSync }: { cloud: CloudState; onSync: () => void }) {
  const time = (t: number | undefined) =>
    t ? new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
  let icon: ReactNode = <Cloud />
  let title = 'Cloud Sync On'
  let detail = ''
  switch (cloud.status) {
    case 'off':
      icon = <CloudOff />
      title = 'Cloud Sync Off'
      detail = 'Songs stay in this browser. Add the Supabase settings to share them.'
      break
    case 'syncing':
      icon = <RefreshCw className="animate-spin" />
      detail = 'Checking for new songs…'
      break
    case 'synced':
      detail = `Up to date · checked ${time(cloud.lastSyncedAt)}`
      break
    case 'error':
      icon = <CloudOff />
      title = 'Cloud Sync Problem'
      detail = cloud.lastSyncedAt
        ? `${cloud.message} Last synced ${time(cloud.lastSyncedAt)}.`
        : cloud.message
      break
  }
  return (
    <div className="flex min-h-14 items-center gap-3 border-b border-separator py-1.5 pr-2 pl-3">
      <StatusIcon warn={cloud.status === 'error'}>{icon}</StatusIcon>
      <span className="min-w-0 flex-1">
        <span className="block text-callout font-semibold">{title}</span>
        <span role="status" className="block text-footnote text-label-secondary">
          {detail}
        </span>
      </span>
      {cloud.status !== 'off' && (
        <IconButton
          label="Sync Now"
          showLabel
          icon={<RefreshCw />}
          disabled={cloud.status === 'syncing'}
          onPress={onSync}
        />
      )}
    </div>
  )
}

function StatusIcon({ children, warn }: { children: ReactNode; warn?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-[9px] [&>svg]:size-5 [&>svg]:stroke-[1.9] ${
        warn ? 'bg-warning/20 text-warning' : 'bg-fill-secondary text-label-secondary'
      }`}
    >
      {children}
    </span>
  )
}

function SongRow({
  song,
  icon,
  detail,
  current,
  onSelect,
  children,
}: {
  song: Song
  icon: ReactNode
  detail: string
  current: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <div className="flex items-center gap-2 border-b border-separator py-1 pr-2 pl-1 last:border-b-0">
      <button
        type="button"
        onClick={onSelect}
        aria-current={current || undefined}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.5 text-left hover:bg-fill-secondary"
      >
        <span
          aria-hidden
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-fill-secondary text-label-secondary [&>svg]:size-5 [&>svg]:stroke-[1.9]"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-callout font-semibold">{song.title}</span>
            {current && (
              <span className="shrink-0 rounded-full bg-accent/20 px-2 text-caption font-semibold text-accent">
                Playing
              </span>
            )}
          </span>
          <span className="block truncate text-footnote text-label-secondary">
            {song.artist} · {song.key} · {song.notes.length} notes · {detail}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}

function sourceName(source: LibrarySong['source']): string {
  return source === 'midi' ? 'MIDI' : source === 'musicxml' ? 'MusicXML' : 'AI JSON'
}

/** Save a song as a JSON playsheet that Paste AI JSON can read back. */
function downloadSong(song: Song) {
  const blob = new Blob([songToJson(song)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileSlug(song.title)}.json`
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Download in one format: the format is the visible label, so the JSON and MIDI
 * buttons can't be told apart by icon alone. Acts on pointerdown like IconButton.
 */
function DownloadButton({
  format,
  title,
  onPress,
}: {
  format: 'JSON' | '.MID'
  title: string
  onPress: () => void
}) {
  const name = format === 'JSON' ? `Download “${title}” as JSON` : `Download “${title}” as a MIDI file`
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      onPointerDown={(e) => {
        if (e.button === 0) onPress()
      }}
      onClick={(e) => {
        if (e.detail === 0) onPress()
      }}
      className="pressable inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-control bg-fill-secondary px-2.5 text-footnote font-semibold text-label hover:bg-fill"
    >
      {format === 'JSON' ? (
        <Download aria-hidden className="size-4 stroke-2" />
      ) : (
        <FileMusic aria-hidden className="size-4 stroke-2" />
      )}
      {format}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Shared bits

/** iOS inset-grouped section. */
function Group({
  title,
  footer,
  flush,
  children,
}: {
  title: string
  footer?: string
  flush?: boolean
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="px-1 text-footnote font-semibold text-label-secondary uppercase">{title}</h3>
      <div
        className={`rounded-card bg-surface-raised ${flush ? '' : 'divide-y divide-separator px-3 py-1'}`}
      >
        {children}
      </div>
      {footer && <p className="px-1 text-footnote text-label-secondary">{footer}</p>}
    </section>
  )
}

/**
 * Library category for the new song. A native select: iPadOS shows its own
 * popover picker, and keyboards and screen readers get a standard control.
 */
function CategoryField({
  value,
  onChange,
}: {
  value: SongCategory
  onChange: (c: SongCategory) => void
}) {
  const id = useId()
  return (
    <Group
      title="Library"
      footer="The Song Library filter this song shows under. Songs you add always show under Custom too."
    >
      <div className="flex min-h-11 items-center gap-3">
        <label htmlFor={id} className="w-20 shrink-0 text-body">
          Category
        </label>
        <div className="relative min-w-0 flex-1">
          {/* 16 px+ text: iPadOS Safari zooms the page when a smaller control gets focus. */}
          <select
            id={id}
            value={value}
            onChange={(e) => {
              const next = USER_CATEGORIES.find((c) => c === e.currentTarget.value)
              if (next) onChange(next)
            }}
            className="min-h-11 w-full appearance-none rounded-control bg-transparent pr-8 text-body text-label [color-scheme:dark] focus-visible:outline-offset-0"
          >
            {USER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'custom' ? 'Custom only' : CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          <ChevronsUpDown
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-1 size-[18px] -translate-y-1/2 stroke-2 text-label-secondary"
          />
        </div>
      </div>
    </Group>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <span className="w-20 shrink-0 text-body">{label}</span>
      {/* 16 px+ text: iPadOS Safari zooms the page when a smaller input gets focus. */}
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.currentTarget.value)}
        className="min-h-11 min-w-0 flex-1 bg-transparent text-body text-label placeholder:text-label-tertiary focus-visible:outline-offset-0"
      />
    </label>
  )
}

function ErrorNote({ title, message }: { title?: string; message: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-control bg-danger/15 px-3 py-2.5 text-subheadline text-label"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 stroke-2 text-danger" />
      <span>
        {title && <strong className="font-semibold">{title}: </strong>}
        {message}
      </span>
    </p>
  )
}

/** Navigation-bar text button. Commits on click (release), so a touch can still slide off. */
function TextButton({
  children,
  onClick,
  strong,
  disabled,
}: {
  children: ReactNode
  onClick: () => void
  strong?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`pressable min-h-11 min-w-11 rounded-control px-2 text-body text-accent disabled:text-label-tertiary ${
        strong ? 'font-semibold' : ''
      }`}
    >
      {children}
    </button>
  )
}
