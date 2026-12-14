import { useId, useSyncExternalStore } from 'react'
import { Metronome, Minus, Music, Plus, SlidersHorizontal } from 'lucide-react'
import { IconButton } from './ui/IconButton'
import { Popover } from './ui/Popover'
import { SegmentedControl } from './ui/SegmentedControl'
import { Switch } from './ui/Switch'
import {
  METRONOME_BEAT_OPTIONS,
  METRONOME_MAX_BPM,
  METRONOME_MIN_BPM,
  type MetronomeBeats,
  type MetronomeState,
  metronome,
} from '../audio/metronome'

const BEAT_SEGMENTS = METRONOME_BEAT_OPTIONS.map((b) => ({
  value: String(b) as `${MetronomeBeats}`,
  label: String(b),
}))

function useMetronome(): MetronomeState {
  return useSyncExternalStore(metronome.subscribe, metronome.getState)
}

interface MetronomeControlProps {
  /** The song's tempo as played now (BPM × tempo slider), for "Use Song Tempo". */
  songBpm: number
  /** The song's beats per bar. */
  songBeats: number
}

/**
 * Free-play metronome in the practice toolbar: a toggle that shows the BPM and a
 * beat light, plus a popover with BPM, beats per bar and "Use Song Tempo". It runs
 * on its own clock, with or without the song.
 */
export function MetronomeControl({ songBpm, songBeats }: MetronomeControlProps) {
  const state = useMetronome()
  const { running, bpm } = state
  return (
    <div role="group" aria-label="Metronome" className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        aria-pressed={running}
        aria-label={`Metronome, ${bpm} BPM`}
        title={`Metronome: ${running ? 'on' : 'off'} at ${bpm} BPM`}
        onPointerDown={(e) => {
          if (e.button === 0) metronome.toggle()
        }}
        onClick={(e) => {
          if (e.detail === 0) metronome.toggle()
        }}
        className={[
          'pressable inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-control px-3',
          'text-subheadline font-semibold tabular-nums',
          running ? 'bg-accent text-white' : 'bg-fill-secondary text-label hover:bg-fill',
        ].join(' ')}
      >
        <Metronome aria-hidden className="size-5 shrink-0 stroke-[1.9]" />
        <span className="w-[3ch] text-left">{bpm}</span>
        <BeatLight state={state} />
      </button>
      <Popover label="Metronome settings" icon={<SlidersHorizontal />} width={340}>
        <MetronomePanel state={state} songBpm={songBpm} songBeats={songBeats} />
      </Popover>
    </div>
  )
}

/**
 * Flashes on every click: a ring when stopped, a filled dot on each beat, and a
 * bigger dot on beat 1, so the downbeat reads by size, not just color.
 */
function BeatLight({ state }: { state: MetronomeState }) {
  if (!state.running || state.beat === 0) {
    return <span aria-hidden className="size-2.5 shrink-0 rounded-full border-[1.5px] border-current opacity-60" />
  }
  return (
    <span aria-hidden className="inline-flex size-2.5 shrink-0 items-center justify-center">
      <span
        key={state.tick}
        className={`beat-pop shrink-0 rounded-full bg-current ${state.beat === 1 ? 'size-2.5' : 'size-1.5'}`}
      />
    </span>
  )
}

function MetronomePanel({
  state,
  songBpm,
  songBeats,
}: {
  state: MetronomeState
  songBpm: number
  songBeats: number
}) {
  const sliderId = useId()
  const { running, bpm, beats } = state
  const roundedSongBpm = Math.min(METRONOME_MAX_BPM, Math.max(METRONOME_MIN_BPM, Math.round(songBpm)))
  const matchesSong =
    bpm === roundedSongBpm && (beats === songBeats || !METRONOME_BEAT_OPTIONS.some((b) => b === songBeats))
  const fill = ((bpm - METRONOME_MIN_BPM) / (METRONOME_MAX_BPM - METRONOME_MIN_BPM)) * 100

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-headline font-semibold">Metronome</h2>

      <Switch
        label="Click"
        description="Keeps time on its own, with or without the song."
        checked={running}
        onChange={(on) => (on ? metronome.start() : metronome.stop())}
      />

      <div className="flex items-center gap-2">
        <IconButton label="Slower (−1 BPM)" icon={<Minus />} onPress={() => metronome.setBpm(bpm - 1)} />
        <output
          htmlFor={sliderId}
          aria-live="polite"
          className="flex flex-1 items-baseline justify-center gap-1.5 tabular-nums"
        >
          <span className="text-title1 font-bold">{bpm}</span>
          <span className="text-subheadline font-semibold text-label-secondary">BPM</span>
        </output>
        <IconButton label="Faster (+1 BPM)" icon={<Plus />} onPress={() => metronome.setBpm(bpm + 1)} />
      </div>

      <label htmlFor={sliderId} className="sr-only">
        Metronome tempo
      </label>
      <input
        id={sliderId}
        type="range"
        className="range-slider w-full"
        min={METRONOME_MIN_BPM}
        max={METRONOME_MAX_BPM}
        step={1}
        value={bpm}
        aria-valuetext={`${bpm} BPM`}
        style={{ ['--fill' as string]: `${fill}%` }}
        onChange={(e) => metronome.setBpm(Number(e.currentTarget.value))}
      />

      <div className="flex items-center justify-between gap-3">
        <span id={`${sliderId}-beats`} className="text-subheadline text-label-secondary">
          Beats per bar
        </span>
        <div className="w-44">
          <SegmentedControl
            label="Beats per bar"
            segments={BEAT_SEGMENTS}
            value={String(beats) as `${MetronomeBeats}`}
            onChange={(v) => metronome.setBeats(Number(v) as MetronomeBeats)}
            compact
          />
        </div>
      </div>

      <button
        type="button"
        disabled={matchesSong}
        onPointerDown={(e) => {
          if (e.button === 0) applySongTempo(roundedSongBpm, songBeats)
        }}
        onClick={(e) => {
          if (e.detail === 0) applySongTempo(roundedSongBpm, songBeats)
        }}
        className="pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-fill-secondary px-4 text-callout font-semibold text-label hover:bg-fill disabled:pointer-events-none disabled:text-label-tertiary"
      >
        <Music aria-hidden className="size-[18px] stroke-2" />
        {matchesSong ? `Matches the Song (${roundedSongBpm} BPM)` : `Use Song Tempo (${roundedSongBpm} BPM)`}
      </button>
      <p className="text-footnote text-label-secondary">
        Beat 1 of each bar clicks higher.
      </p>
    </div>
  )
}

function applySongTempo(bpm: number, beats: number) {
  metronome.setBpm(bpm)
  const match = METRONOME_BEAT_OPTIONS.find((b) => b === beats)
  if (match) metronome.setBeats(match)
}
