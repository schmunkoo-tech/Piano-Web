import { useEffect, useMemo, useRef, useState } from 'react'
import type { GraphicalNote, OpenSheetMusicDisplay } from 'opensheetmusicdisplay'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import type { SongPlayer } from '../audio/songPlayer'
import type { Song } from '../types/song'
import { songToMusicXml } from '../lib/musicxml'
import { secondsPerQuarter } from '../lib/theory'

interface SheetMusicViewProps {
  player: SongPlayer
  song: Song
  showNoteNames: boolean
}

const LETTERS: Record<number, string> = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' }
const SVG_NS = 'http://www.w3.org/2000/svg'

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/**
 * OpenSheetMusicDisplay wrapper. Renders the song's own MusicXML when it has one,
 * otherwise MusicXML generated from the unified note array, so MIDI and JSON songs
 * get real notation too. A cursor follows the playback clock beat by beat.
 * OSMD is lazily imported: it only loads when this view opens.
 */
export default function SheetMusicView({ player, song, showNoteNames }: SheetMusicViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [renderCount, setRenderCount] = useState(0)
  const osmdRef = useRef<OpenSheetMusicDisplay | null>(null)

  const xml = useMemo(
    () =>
      song.musicXml ??
      songToMusicXml(song, {
        handColors: {
          left: cssVar('--color-hand-left', '#64d2ff'),
          right: cssVar('--color-hand-right', '#ff9f0a'),
        },
      }),
    [song],
  )

  // Load + render whenever the notation changes, and re-render on resize.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let ro: ResizeObserver | null = null
    let resizeTimer = 0
    setStatus('loading')

    void (async () => {
      try {
        const { OpenSheetMusicDisplay, CursorType } = await import('opensheetmusicdisplay')
        if (cancelled) return
        const label = cssVar('--color-label', '#ffffff')
        const osmd = new OpenSheetMusicDisplay(host, {
          backend: 'svg',
          autoResize: false,
          drawTitle: false,
          drawSubtitle: false,
          drawComposer: false,
          drawLyricist: false,
          drawCredits: false,
          drawPartNames: false,
          drawMetronomeMarks: true,
          defaultColorMusic: label,
          defaultColorLabel: label,
          defaultColorTitle: label,
          colorStemsLikeNoteheads: true,
          followCursor: false,
          cursorsOptions: [
            {
              type: CursorType.Standard,
              color: cssVar('--color-accent', '#0a84ff'),
              alpha: 0.4,
              follow: false,
            },
          ],
        })
        osmdRef.current = osmd
        await osmd.load(xml)
        if (cancelled) return
        const layout = () => {
          osmd.EngravingRules.RenderXMeasuresPerLineAkaSystem = host.clientWidth >= 900 ? 4 : 0
          osmd.EngravingRules.PageTopMargin = 1
          osmd.Zoom = host.clientWidth >= 1000 ? 1.05 : 0.9
          osmd.render()
          setRenderCount((c) => c + 1)
        }
        layout()
        setStatus('ready')

        let lastWidth = host.clientWidth
        ro = new ResizeObserver(() => {
          if (Math.abs(host.clientWidth - lastWidth) < 4) return
          lastWidth = host.clientWidth
          window.clearTimeout(resizeTimer)
          resizeTimer = window.setTimeout(layout, 160)
        })
        ro.observe(host)
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      }
    })()

    return () => {
      cancelled = true
      ro?.disconnect()
      window.clearTimeout(resizeTimer)
      osmdRef.current?.clear()
      osmdRef.current = null
      host.innerHTML = ''
    }
  }, [xml])

  // Cursor: map the clock (song seconds) onto the sheet's timestamps (whole notes).
  useEffect(() => {
    const osmd = osmdRef.current
    const scroller = scrollRef.current
    if (status !== 'ready' || !osmd || !scroller) return
    const cursor = osmd.cursor
    const steps: number[] = []
    cursor.hide()
    cursor.reset()
    while (!cursor.Iterator.EndReached) {
      steps.push(cursor.Iterator.currentTimeStamp.RealValue)
      cursor.next()
    }
    cursor.reset()
    cursor.show()
    let index = 0
    const secondsPerWhole = secondsPerQuarter(song) * 4
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const follow = () => {
      const el = cursor.cursorElement
      if (!el) return
      const box = el.getBoundingClientRect()
      const view = scroller.getBoundingClientRect()
      if (box.top < view.top + 16 || box.bottom > view.bottom - 16) {
        scroller.scrollTo({
          top: scroller.scrollTop + box.top - view.top - 24,
          behavior: reduceMotion.matches ? 'auto' : 'smooth',
        })
      }
    }

    const sync = (t: number) => {
      const wholes = Math.max(0, t) / secondsPerWhole + 1e-6
      let target = 0
      let lo = 0
      let hi = steps.length - 1
      while (lo <= hi) {
        const mid = (lo + hi) >> 1
        if (steps[mid] <= wholes) {
          target = mid
          lo = mid + 1
        } else hi = mid - 1
      }
      if (target === index) return
      if (target < index) {
        cursor.reset()
        index = 0
      }
      while (index < target) {
        cursor.next()
        index++
      }
      follow()
    }
    sync(player.time)
    return player.onTime(sync)
  }, [status, renderCount, player, song])

  // Optional letter names under each notehead, drawn into OSMD's SVG.
  useEffect(() => {
    const osmd = osmdRef.current
    const svg = hostRef.current?.querySelector('svg')
    if (status !== 'ready' || !osmd || !svg) return
    svg.querySelectorAll('.note-name').forEach((n) => n.remove())
    if (!showNoteNames) return
    const svgBox = svg.getBoundingClientRect()
    const labelColor = cssVar('--color-label', '#fff')
    const chip = cssVar('--color-surface-raised', '#2c2c2e')
    for (const measures of osmd.GraphicSheet.MeasureList) {
      for (const measure of measures) {
        for (const entry of measure?.staffEntries ?? []) {
          for (const gve of entry.graphicalVoiceEntries) {
            gve.notes.forEach((gn: GraphicalNote, i: number) => {
              const note = gn.sourceNote
              if (note.isRest() || !note.Pitch) return
              if (note.NoteTie && note.NoteTie.StartNote !== note) return
              const heads = (gn as unknown as { getNoteheadSVGs?: () => HTMLElement[] }).getNoteheadSVGs?.()
              const head = heads?.[Math.min(i, heads.length - 1)] ?? heads?.[0]
              if (!head) return
              const hb = head.getBoundingClientRect()
              const p = note.Pitch
              const acc = p.AccidentalHalfTones
              const name = (LETTERS[p.FundamentalNote] ?? '?') + (acc > 0 ? '♯' : acc < 0 ? '♭' : '')
              const x = hb.left - svgBox.left + hb.width / 2
              const y = hb.bottom - svgBox.top + 14
              const g = document.createElementNS(SVG_NS, 'g')
              g.setAttribute('class', 'note-name')
              const rect = document.createElementNS(SVG_NS, 'rect')
              const w = name.length > 1 ? 22 : 16
              rect.setAttribute('x', String(x - w / 2))
              rect.setAttribute('y', String(y - 12))
              rect.setAttribute('width', String(w))
              rect.setAttribute('height', '16')
              rect.setAttribute('rx', '5')
              rect.setAttribute('fill', chip)
              const text = document.createElementNS(SVG_NS, 'text')
              text.setAttribute('x', String(x))
              text.setAttribute('y', String(y))
              text.setAttribute('text-anchor', 'middle')
              text.setAttribute('font-size', '12')
              text.setAttribute('font-weight', '700')
              text.setAttribute('font-family', '-apple-system, BlinkMacSystemFont, system-ui, sans-serif')
              text.setAttribute('fill', labelColor)
              text.textContent = name
              g.append(rect, text)
              svg.append(g)
            })
          }
        }
      }
    }
  }, [status, renderCount, showNoteNames])

  return (
    <div ref={scrollRef} className="scroll-fade-bottom relative h-full overflow-y-auto overscroll-contain">
      <div
        ref={hostRef}
        aria-label={`Sheet music for ${song.title}`}
        role="img"
        className="px-4 pt-2 pb-10 [&_svg]:mx-auto"
      />
      {status !== 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
          {status === 'loading' ? (
            <>
              <LoaderCircle aria-hidden className="size-8 animate-spin text-label-secondary" />
              <p className="text-callout text-label-secondary">Engraving sheet music…</p>
            </>
          ) : (
            <>
              <TriangleAlert aria-hidden className="size-8 text-warning" />
              <p className="text-body font-semibold">Couldn’t render this score</p>
              <p className="max-w-md text-footnote text-label-secondary">{error}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
