import { useMemo } from 'react'
import { CircleCheck, Info, TriangleAlert } from 'lucide-react'
import type { Song } from '../types/song'
import { KEYBOARD_MAX_MIDI, KEYBOARD_MIDI, KEYBOARD_MIN_MIDI, isBlackKey, midiToPitch } from '../lib/notes'
import { formatDuration, reportSong } from '../lib/songTools'
import { isInC } from '../lib/theory'

/**
 * Live summary of a song about to be added: key, tempo, note counts per hand, and
 * a 61-key range strip that flags anything outside C2–C7.
 */
export function SongPreview({ song }: { song: Song }) {
  const report = useMemo(() => reportSong(song), [song])
  const outsideNames = [...new Set(report.outside.map((o) => o.pitch))]
  const inC = isInC(song.key)

  return (
    <section aria-label="Song preview" className="flex flex-col gap-3">
      <dl className="grid grid-cols-5 gap-2">
        <Stat label="Notes" value={report.noteCount.toLocaleString()} />
        <Stat label="Key" value={song.key} />
        <Stat label="Tempo" value={`${Math.round(song.bpm)} BPM`} />
        <Stat label="Time" value={song.timeSignature.join('/')} />
        <Stat label="Length" value={formatDuration(report.duration)} />
      </dl>

      <div className="rounded-card bg-surface-raised p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-subheadline font-semibold">Range on your 61-key keyboard</p>
          <div className="flex items-center gap-3 text-footnote text-label-secondary">
            <HandCount hand="left" count={report.hands.left} />
            <HandCount hand="right" count={report.hands.right} />
          </div>
        </div>
        <RangeStrip histogram={report.histogram} />
        {report.outside.length === 0 ? (
          <p className="mt-2 flex items-start gap-2 text-footnote text-label-secondary">
            <CircleCheck aria-hidden className="mt-px size-4 shrink-0 stroke-2 text-success" />
            <span>
              All notes fit between C2 and C7
              {report.lowest !== null && report.highest !== null
                ? ` (lowest ${midiToPitch(report.lowest)}, highest ${midiToPitch(report.highest)}).`
                : '.'}
            </span>
          </p>
        ) : (
          <p className="mt-2 flex items-start gap-2 text-footnote text-label">
            <TriangleAlert aria-hidden className="mt-px size-4 shrink-0 stroke-2 text-warning" />
            <span>
              <strong className="font-semibold">
                {report.outside.length} {report.outside.length === 1 ? 'note falls' : 'notes fall'}{' '}
                outside C2–C7
              </strong>{' '}
              ({outsideNames.slice(0, 6).join(', ')}
              {outsideNames.length > 6 ? ', …' : ''}). They’ll be moved by an octave onto the
              keyboard when you add the song.
            </span>
          </p>
        )}
        {!inC && (
          <p className="mt-1.5 flex items-start gap-2 text-footnote text-label-secondary">
            <Info aria-hidden className="mt-px size-4 shrink-0 stroke-2 text-accent" />
            <span>Not in C major. Transpose to C Major is one tap away while you practice.</span>
          </p>
        )}
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-control bg-surface-raised px-3 py-2">
      <dt className="text-caption font-medium text-label-secondary">{label}</dt>
      <dd className="truncate text-callout font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function HandCount({ hand, count }: { hand: 'left' | 'right'; count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className={`inline-flex size-5 items-center justify-center rounded-full text-caption font-bold text-canvas ${
          hand === 'left' ? 'bg-hand-left' : 'bg-hand-right'
        }`}
      >
        {hand === 'left' ? 'L' : 'R'}
      </span>
      <span className="tabular-nums">
        {count.toLocaleString()}
        <span className="sr-only"> {hand} hand notes</span>
      </span>
    </span>
  )
}

/** One column per key (C2–C7) plus an overflow column at each end. */
function RangeStrip({ histogram }: { histogram: ReturnType<typeof reportSong>['histogram'] }) {
  let below = 0
  let above = 0
  let max = 1
  for (const [midi, bin] of histogram) {
    const total = bin.left + bin.right
    if (midi < KEYBOARD_MIN_MIDI) below += total
    else if (midi > KEYBOARD_MAX_MIDI) above += total
    else max = Math.max(max, total)
  }
  const h = (n: number) => `${Math.round(Math.sqrt(n / max) * 100)}%`

  return (
    <div role="img" aria-label="Notes per key from C2 to C7, colored by hand">
      <div className="flex h-14 items-end gap-px">
        <Overflow count={below} side="below" />
        {KEYBOARD_MIDI.map((midi) => {
          const bin = histogram.get(midi)
          return (
            <span key={midi} className="flex h-full min-w-0 flex-1 flex-col justify-end">
              {bin && bin.right > 0 && (
                <span className="w-full rounded-t-[2px] bg-hand-right" style={{ height: h(bin.right) }} />
              )}
              {bin && bin.left > 0 && (
                <span
                  className={`w-full bg-hand-left ${bin.right ? '' : 'rounded-t-[2px]'}`}
                  style={{ height: h(bin.left) }}
                />
              )}
            </span>
          )
        })}
        <Overflow count={above} side="above" />
      </div>
      {/* Mini keyboard under the bars */}
      <div className="mt-1 flex h-2.5 gap-px">
        <span className="w-4 shrink-0" />
        {KEYBOARD_MIDI.map((midi) => (
          <span
            key={midi}
            className={`min-w-0 flex-1 rounded-[1px] ${isBlackKey(midi) ? 'bg-canvas' : 'bg-label-tertiary'}`}
          />
        ))}
        <span className="w-4 shrink-0" />
      </div>
      <div className="relative mt-1 h-4 text-caption text-label-secondary">
        {[36, 48, 60, 72, 84, 96].map((midi) => (
          <span
            key={midi}
            className={`absolute -translate-x-1/2 ${midi === 60 ? 'font-semibold text-label' : ''}`}
            style={{
              left: `calc(16px + (100% - 32px) * ${(midi - KEYBOARD_MIN_MIDI + 0.5) / KEYBOARD_MIDI.length})`,
            }}
          >
            {midiToPitch(midi)}
          </span>
        ))}
      </div>
    </div>
  )
}

function Overflow({ count, side }: { count: number; side: 'below' | 'above' }) {
  return (
    <span
      className={`flex h-full w-4 shrink-0 items-end justify-center rounded-[3px] ${
        count ? 'bg-warning/20' : ''
      }`}
      title={count ? `${count} ${side} the keyboard` : undefined}
    >
      {count > 0 && <TriangleAlert aria-hidden className="mb-0.5 size-3 stroke-[2.25] text-warning" />}
    </span>
  )
}
