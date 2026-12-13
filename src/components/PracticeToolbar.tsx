import { useCallback } from 'react'
import {
  Gauge,
  Headphones,
  Hourglass,
  Pause,
  Play,
  RotateCcw,
  Tags,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react'
import { IconButton } from './ui/IconButton'
import { TEMPO_MAX, TEMPO_MIN, type PlayerSnapshot, type SongPlayer } from '../audio/songPlayer'
import { useSongTime } from '../hooks/useSongPlayer'
import type { Hand } from '../types/song'

interface PracticeToolbarProps {
  player: SongPlayer
  snapshot: PlayerSnapshot
  transposed: boolean
  /** Song is already in C major / A minor: transposing would do nothing. */
  alreadyInC: boolean
  onTransposeChange: (on: boolean) => void
  showNoteNames: boolean
  onShowNoteNamesChange: (on: boolean) => void
}

/** Labels that collapse to icons on narrower tablets (they keep their aria-label). */
const COLLAPSE = 'hidden min-[1180px]:inline'

export function PracticeToolbar({
  player,
  snapshot,
  transposed,
  alreadyInC,
  onTransposeChange,
  showNoteNames,
  onShowNoteNamesChange,
}: PracticeToolbarProps) {
  const { playing, waitMode, waiting, tempo, mix, duration } = snapshot
  const tempoPct = Math.round(tempo * 100)

  return (
    <div
      role="toolbar"
      aria-label="Practice controls"
      className="glass flex items-center gap-2 overflow-x-auto rounded-sheet px-3 py-2"
    >
      <IconButton
        label={playing ? 'Pause' : 'Play'}
        icon={playing ? <Pause /> : <Play />}
        selected={playing}
        onPress={() => player.toggle()}
        className="w-14"
      />
      <IconButton label="Restart" icon={<RotateCcw />} onPress={() => player.restart()} />
      <Clock player={player} duration={duration} />

      <Divider />

      <IconButton
        label="Wait Mode"
        showLabel
        labelClassName={COLLAPSE}
        icon={<Hourglass className={waiting ? 'animate-pulse' : undefined} />}
        selected={waitMode}
        tint={waiting ? 'bg-warning/20 text-warning' : 'bg-accent text-white'}
        onPress={() => player.setWaitMode(!waitMode)}
      />

      <Divider />

      <HandControl hand="left" player={player} mute={mix.left.mute} solo={mix.left.solo} />
      <HandControl hand="right" player={player} mute={mix.right.mute} solo={mix.right.solo} />

      <Divider />

      <label className="flex shrink-0 items-center gap-2" title="Tempo">
        <Gauge aria-hidden className="size-5 shrink-0 stroke-[1.9] text-label-secondary" />
        <span className="sr-only">Tempo</span>
        <input
          type="range"
          className="range-slider w-28 min-[1300px]:w-36"
          min={TEMPO_MIN * 100}
          max={TEMPO_MAX * 100}
          step={5}
          value={tempoPct}
          aria-valuetext={`${tempoPct} percent`}
          style={{
            ['--fill' as string]: `${((tempo - TEMPO_MIN) / (TEMPO_MAX - TEMPO_MIN)) * 100}%`,
          }}
          onChange={(e) => player.setTempo(Number(e.currentTarget.value) / 100)}
        />
        <output aria-hidden className="w-11 text-right text-subheadline font-semibold tabular-nums">
          {tempoPct}%
        </output>
      </label>

      <Divider />

      <IconButton
        label="Transpose to C Major"
        showLabel
        labelClassName={COLLAPSE}
        icon={<Wand2 />}
        selected={transposed && !alreadyInC}
        disabled={alreadyInC}
        title={alreadyInC ? 'Already in C major / A minor' : 'Transpose to C Major'}
        onPress={() => onTransposeChange(!transposed)}
      />
      <IconButton
        label="Show note names"
        icon={<Tags />}
        selected={showNoteNames}
        onPress={() => onShowNoteNamesChange(!showNoteNames)}
      />
    </div>
  )
}

function Divider() {
  return <span aria-hidden className="mx-0.5 h-7 w-px shrink-0 bg-separator" />
}

function formatTime(s: number): string {
  const sec = Math.max(0, Math.floor(s))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

function Clock({ player, duration }: { player: SongPlayer; duration: number }) {
  // Quarter-second steps: smooth enough for the bar, cheap for React.
  const select = useCallback((t: number) => Math.floor(Math.max(0, t) * 4) / 4, [])
  const seconds = useSongTime(player, select)
  const progress = Math.min(1, Math.max(0, seconds / duration || 0))
  return (
    <div
      className="flex shrink-0 flex-col items-center gap-1 px-1"
      role="timer"
      aria-label={`${formatTime(seconds)} of ${formatTime(duration)}`}
    >
      <span className="text-footnote font-semibold text-label tabular-nums">
        {formatTime(seconds)}
        <span className="text-label-secondary"> / {formatTime(duration)}</span>
      </span>
      <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-fill">
        <span
          className="block h-full w-full origin-left rounded-full bg-label"
          style={{ transform: `scaleX(${progress})` }}
        />
      </span>
    </div>
  )
}

function HandControl({
  hand,
  player,
  mute,
  solo,
}: {
  hand: Hand
  player: SongPlayer
  mute: boolean
  solo: boolean
}) {
  const name = hand === 'left' ? 'Left hand' : 'Right hand'
  return (
    <div role="group" aria-label={name} className="flex shrink-0 items-center gap-2">
      <span
        aria-hidden
        className={`inline-flex size-7 items-center justify-center rounded-full text-footnote font-bold text-canvas ${
          hand === 'left' ? 'bg-hand-left' : 'bg-hand-right'
        }`}
      >
        {hand === 'left' ? 'L' : 'R'}
      </span>
      <IconButton
        label={mute ? `Unmute ${name.toLowerCase()}` : `Mute ${name.toLowerCase()}`}
        icon={mute ? <VolumeX /> : <Volume2 />}
        selected={mute}
        tint="bg-danger/20 text-danger"
        onPress={() => player.toggleMute(hand)}
      />
      <IconButton
        label={solo ? `Unsolo ${name.toLowerCase()}` : `Solo ${name.toLowerCase()}`}
        icon={<Headphones />}
        selected={solo}
        tint={hand === 'left' ? 'bg-hand-left/20 text-hand-left' : 'bg-hand-right/20 text-hand-right'}
        onPress={() => player.toggleSolo(hand)}
      />
    </div>
  )
}
