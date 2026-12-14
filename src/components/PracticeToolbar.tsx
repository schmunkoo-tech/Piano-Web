import type { ReactNode } from 'react'
import {
  Gauge,
  Headphones,
  Hourglass,
  Tags,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react'
import { IconButton } from './ui/IconButton'
import { TEMPO_MAX, TEMPO_MIN, type PlayerSnapshot, type SongPlayer } from '../audio/songPlayer'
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
  /** Pinned to the right end, e.g. the Settings popover. */
  trailing?: ReactNode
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
  trailing,
}: PracticeToolbarProps) {
  const { waitMode, waiting, tempo, mix } = snapshot
  const tempoPct = Math.round(tempo * 100)

  return (
    <div
      role="toolbar"
      aria-label="Practice controls"
      className="glass chrome-in flex items-center gap-2 overflow-x-auto rounded-sheet px-3 py-1.5"
    >
      <IconButton
        label="Wait Mode"
        showLabel
        labelClassName={COLLAPSE}
        icon={<Hourglass className={waiting ? 'animate-pulse' : undefined} />}
        title="Wait Mode (W)"
        aria-keyshortcuts="W Shift+W"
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
          className="range-slider w-36 min-[1300px]:w-44"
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
        // Its long label goes first, to leave room for the metronome at 1180 px.
        labelClassName="hidden min-[1300px]:inline"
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
      {trailing && <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">{trailing}</div>}
    </div>
  )
}

function Divider() {
  return <span aria-hidden className="mx-0.5 h-7 w-px shrink-0 bg-separator" />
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
