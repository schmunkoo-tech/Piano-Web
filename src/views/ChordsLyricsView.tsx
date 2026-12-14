import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { SongPlayer } from '../audio/songPlayer'
import type { Song } from '../types/song'
import { useSongTime } from '../hooks/useSongPlayer'
import { secondsPerMeasure } from '../lib/theory'

interface ChordsLyricsViewProps {
  player: SongPlayer
  song: Song
}

interface Token {
  index: number
  time: number
  lyric?: string
  chord?: string
}

interface Line {
  index: number
  measures: Token[][]
}

const MEASURES_PER_LINE = 4

/** Lyrics + chord badges from the unified notes, grouped into measures and lines. */
function buildLeadSheet(song: Song): { tokens: Token[]; lines: Line[]; chords: string[] } {
  const byTime = new Map<number, Token>()
  for (const n of song.notes) {
    if (!n.lyric && !n.chord) continue
    const key = Math.round(n.startTime * 1000)
    const tok = byTime.get(key) ?? { index: 0, time: n.startTime }
    // Prefer the melody (right hand) when both hands carry a lyric.
    if (n.lyric && (!tok.lyric || n.hand === 'right')) tok.lyric = n.lyric
    if (n.chord && !tok.chord) tok.chord = n.chord
    byTime.set(key, tok)
  }
  const tokens = [...byTime.values()].sort((a, b) => a.time - b.time)
  tokens.forEach((t, i) => (t.index = i))

  const spm = secondsPerMeasure(song)
  const lines: Line[] = []
  for (const tok of tokens) {
    const m = Math.floor(tok.time / spm + 1e-6)
    const li = Math.floor(m / MEASURES_PER_LINE)
    let line = lines.find((l) => l.index === li)
    if (!line) {
      line = { index: li, measures: Array.from({ length: MEASURES_PER_LINE }, () => []) }
      lines.push(line)
    }
    line.measures[m % MEASURES_PER_LINE].push(tok)
  }

  const chords: string[] = []
  for (const t of tokens) if (t.chord && !chords.includes(t.chord)) chords.push(t.chord)
  return { tokens, lines, chords }
}

/**
 * Scrollable lead sheet: chord badges above the words, highlighted in time with
 * playback. The current line scrolls into view.
 */
export function ChordsLyricsView({ player, song }: ChordsLyricsViewProps) {
  const { tokens, lines, chords } = useMemo(() => buildLeadSheet(song), [song])
  const scrollRef = useRef<HTMLDivElement>(null)

  const select = useCallback(
    (t: number) => {
      let word = -1
      let chord = -1
      for (const tok of tokens) {
        if (tok.time > t + 0.01) break
        word = tok.index
        if (tok.chord) chord = tok.index
      }
      return `${word}:${chord}`
    },
    [tokens],
  )
  const [activeWord, activeChord] = useSongTime(player, select).split(':').map(Number)

  const activeLine = useMemo(() => {
    if (activeWord < 0) return lines[0]?.index ?? 0
    const spm = secondsPerMeasure(song)
    return Math.floor(Math.floor(tokens[activeWord].time / spm + 1e-6) / MEASURES_PER_LINE)
  }, [activeWord, lines, tokens, song])

  useEffect(() => {
    const scroller = scrollRef.current
    const el = scroller?.querySelector<HTMLElement>(`[data-line="${activeLine}"]`)
    if (!scroller || !el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.scrollTo({
      top: Math.max(0, el.offsetTop - scroller.clientHeight * 0.3),
      behavior: reduce ? 'auto' : 'smooth',
    })
  }, [activeLine])

  if (!tokens.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
        <h2 className="text-title3 font-semibold">No lyrics or chords</h2>
        <p className="max-w-md text-callout text-label-secondary">
          This song has no lyric or chord data. Try Falling Notes or Sheet Music.
        </p>
      </div>
    )
  }

  return (
    <div ref={scrollRef} className="scroll-fade-bottom relative h-full overflow-y-auto overscroll-contain px-8 py-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-title1 font-bold">{song.title}</h2>
          <p className="text-subheadline text-label-secondary">
            {song.artist} · Key of {song.key} · {song.timeSignature.join('/')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label="Chords in this song">
          <span className="text-footnote text-label-secondary">Chords</span>
          {chords.map((c) => (
            <span
              key={c}
              className="rounded-[8px] border border-separator bg-surface-raised px-2.5 py-1 text-subheadline font-semibold"
            >
              {c}
            </span>
          ))}
        </div>
      </header>

      <div className="flex flex-col gap-7 pb-[40vh]">
        {lines.map((line) => {
          const current = line.index === activeLine
          return (
            <div
              key={line.index}
              data-line={line.index}
              aria-current={current || undefined}
              className={[
                'grid grid-cols-4 rounded-card px-3 py-2 transition-[background-color] duration-300',
                current ? 'bg-surface-raised' : '',
              ].join(' ')}
            >
              {line.measures.map((measure, mi) => (
                <div
                  key={mi}
                  className="flex min-h-[76px] flex-wrap content-end items-end border-l border-separator pl-3 first:border-l-0 first:pl-0"
                >
                  {measure.map((tok) => (
                    <Word
                      key={tok.index}
                      token={tok}
                      state={
                        tok.index === activeWord ? 'now' : tok.index < activeWord ? 'past' : 'next'
                      }
                      chordState={
                        tok.index === activeChord ? 'now' : tok.index < activeChord ? 'past' : 'next'
                      }
                    />
                  ))}
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

type State = 'past' | 'now' | 'next'

function Word({ token, state, chordState }: { token: Token; state: State; chordState: State }) {
  const hyphen = token.lyric?.endsWith('-')
  return (
    <span className={`inline-flex flex-col items-start ${hyphen ? 'mr-0.5' : 'mr-3'}`}>
      <span className="mb-1 flex h-8 items-end">
        {token.chord && (
          <span
            data-state={chordState}
            className={[
              'rounded-[8px] px-2.5 py-0.5 text-callout font-bold',
              'origin-bottom-left transition-[transform,background-color,color] duration-300 ease-spring',
              chordState === 'now'
                ? 'scale-110 bg-label text-canvas shadow-[0_0_0_2px_var(--color-accent)]'
                : chordState === 'past'
                  ? 'border border-separator bg-surface text-label-secondary'
                  : 'border border-separator bg-surface-raised text-label',
            ].join(' ')}
          >
            {token.chord}
          </span>
        )}
      </span>
      <span
        className={[
          'relative text-title2 font-semibold whitespace-pre transition-colors duration-200',
          state === 'now' ? 'text-label' : state === 'past' ? 'text-label-secondary' : 'text-label',
        ].join(' ')}
      >
        {token.lyric ?? '  '}
        {/* Underline marks the current word: shape, not only color. */}
        <span
          aria-hidden
          className={[
            'absolute inset-x-0 -bottom-1 h-[3px] origin-left rounded-full bg-accent',
            'transition-transform duration-300 ease-spring',
            state === 'now' ? 'scale-x-100' : 'scale-x-0',
          ].join(' ')}
        />
      </span>
    </span>
  )
}
