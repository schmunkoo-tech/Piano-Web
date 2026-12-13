import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import type { SongPlayer } from '../audio/songPlayer'
import type { Hand, Song } from '../types/song'
import { isBlackKey, midiToPitch, noteName } from '../lib/notes'
import { secondsPerBeat, secondsPerMeasure } from '../lib/theory'

interface FallingNotesViewProps {
  player: SongPlayer
  song: Song
  /** The on-screen keyboard: lanes are measured from its real key positions. */
  keyboardRef: RefObject<HTMLElement | null>
  active: Record<Hand, boolean>
  waiting: boolean
  showNoteNames: boolean
  /** Changes when the keyboard zooms: lanes are re-measured while it animates. */
  layoutKey?: string
}

/** Keyboard zoom animation length plus a margin (ms). */
const RELAYOUT_MS = 600

interface Lane {
  x: number
  w: number
  black: boolean
}

interface Palette {
  surface: string
  separator: string
  label: string
  labelSecondary: string
  warning: string
  left: string
  right: string
}

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    surface: v('--color-surface', '#1c1c1e'),
    separator: v('--color-separator', 'rgb(84 84 88 / 0.65)'),
    label: v('--color-label', '#fff'),
    labelSecondary: v('--color-label-secondary', 'rgb(235 235 245 / 0.64)'),
    warning: v('--color-warning', '#ffd60a'),
    left: v('--color-hand-left', '#64d2ff'),
    right: v('--color-hand-right', '#ff9f0a'),
  }
}

/**
 * Canvas waterfall. Each note's lane is the exact x-range of its key on the 61-key
 * keyboard below, re-measured on every resize. The bottom edge is the hit line.
 */
export function FallingNotesView(props: FallingNotesViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const propsRef = useRef(props)
  const dirty = useRef(true)
  const relayoutUntil = useRef(0)
  useLayoutEffect(() => {
    if (props.layoutKey !== propsRef.current.layoutKey) {
      relayoutUntil.current = performance.now() + RELAYOUT_MS
    }
    propsRef.current = props
    dirty.current = true
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const palette = readPalette()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    let lanes = new Map<number, Lane>()
    let width = 0
    let height = 0
    let dpr = 1

    const measureLanes = () => {
      const rect = canvas.getBoundingClientRect()
      const next = new Map<number, Lane>()
      propsRef.current.keyboardRef.current?.querySelectorAll<HTMLElement>('[data-midi]').forEach((el) => {
        const r = el.getBoundingClientRect()
        const midi = Number(el.dataset.midi)
        next.set(midi, { x: r.left - rect.left, w: r.width, black: isBlackKey(midi) })
      })
      lanes = next
      dirty.current = true
    }

    const measure = () => {
      const rect = canvas.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      measureLanes()
    }

    const ro = new ResizeObserver(measure)
    ro.observe(canvas)
    const kb = propsRef.current.keyboardRef.current
    if (kb) ro.observe(kb)
    measure()

    let raf = 0
    let lastTime = Number.NaN
    let lastPlayed = -1

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      const { player, song, active, waiting, showNoteNames } = propsRef.current
      const t = player.time
      // Follow the keys while the keyboard zoom animates.
      if (now < relayoutUntil.current) measureLanes()
      const pulse = waiting && !reduceMotion.matches
      if (!dirty.current && !pulse && t === lastTime && player.played.size === lastPlayed) return
      dirty.current = false
      lastTime = t
      lastPlayed = player.played.size

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = palette.surface
      ctx.fillRect(0, 0, width, height)
      if (!lanes.size || !height) return

      const hitY = height - 2
      const spm = secondsPerMeasure(song)
      const spb = secondsPerBeat(song)
      // About one and a half measures of lookahead, clamped for very slow/fast songs.
      const lookahead = Math.min(4, Math.max(2.5, spm * 1.5))
      const pps = hitY / lookahead
      const yOf = (time: number) => hitY - (time - t) * pps

      // Black-key lanes, slightly darker, like the keyboard below.
      ctx.fillStyle = 'rgb(0 0 0 / 0.22)'
      for (const lane of lanes.values()) if (lane.black) ctx.fillRect(lane.x, 0, lane.w, hitY)
      // Octave dividers at each C.
      ctx.fillStyle = 'rgb(255 255 255 / 0.05)'
      for (const [midi, lane] of lanes) if (midi % 12 === 0) ctx.fillRect(lane.x - 0.5, 0, 1, hitY)

      // Beat and measure gridlines.
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif'
      ctx.textBaseline = 'bottom'
      ctx.textAlign = 'left'
      const firstBeat = Math.max(0, Math.floor(t / spb))
      const lastBeat = Math.ceil((t + lookahead) / spb)
      const beatsPerBar = song.timeSignature[0]
      for (let b = firstBeat; b <= lastBeat; b++) {
        const y = Math.round(yOf(b * spb)) + 0.5
        if (y < 0 || y > hitY) continue
        const isBar = b % beatsPerBar === 0
        ctx.fillStyle = isBar ? palette.separator : 'rgb(255 255 255 / 0.05)'
        ctx.fillRect(0, y - (isBar ? 0.5 : 0), width, isBar ? 1.5 : 1)
        if (isBar) {
          ctx.fillStyle = palette.labelSecondary
          ctx.fillText(String(b / beatsPerBar + 1), 8, y - 3)
        }
      }

      // Notes.
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      const offscreen: Array<{ side: -1 | 1; y: number; midi: number; hand: Hand }> = []
      const notes = song.notes
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i]
        if (n.startTime > t + lookahead) break
        const end = n.startTime + n.duration
        if (end < t) continue
        const lane = lanes.get(n.midi)
        if (!lane) continue
        // Zoomed keyboard: flag notes whose keys are off screen instead of hiding them.
        if (lane.x + lane.w <= 1 || lane.x >= width - 1) {
          if (active[n.hand]) {
            offscreen.push({
              side: lane.x < 0 ? -1 : 1,
              y: Math.min(hitY, yOf(n.startTime)),
              midi: n.midi,
              hand: n.hand,
            })
          }
          continue
        }

        const color = n.hand === 'left' ? palette.left : palette.right
        const isActive = active[n.hand]
        const inset = lane.black ? 1 : 2
        const x = lane.x + inset
        const w = Math.max(2, lane.w - inset * 2)
        const bottom = Math.min(hitY, yOf(n.startTime))
        const top = yOf(end)
        const h = bottom - top
        if (h <= 0.5) continue
        const r = Math.min(7, w / 2, h / 2)
        const sounding = t >= n.startTime && t < end
        const played = player.played.has(i)

        ctx.beginPath()
        ctx.roundRect(x, top, w, h, r)
        if (isActive) {
          ctx.save()
          if (sounding) {
            ctx.shadowColor = color
            ctx.shadowBlur = 18
          }
          ctx.fillStyle = color
          ctx.fill()
          ctx.restore()
          // Black-key notes are a shade darker so neighbors stay distinct.
          if (lane.black) {
            ctx.fillStyle = 'rgb(0 0 0 / 0.28)'
            ctx.fill()
          }
          if (played) {
            ctx.lineWidth = 2.5
            ctx.strokeStyle = palette.label
            ctx.stroke()
          }
        } else {
          // Muted hand: hollow outline (shape, not just color).
          ctx.globalAlpha = 0.6
          ctx.lineWidth = 1.5
          ctx.strokeStyle = color
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        // Pending in Wait Mode: a pulsing ring around the notes you need to press.
        if (waiting && isActive && !played && Math.abs(n.startTime - t) < 0.05) {
          const a = pulse ? 0.55 + 0.45 * Math.sin(now / 160) : 1
          ctx.globalAlpha = a
          ctx.lineWidth = 3
          ctx.strokeStyle = palette.warning
          ctx.beginPath()
          ctx.roundRect(x - 2, top - 2, w + 4, h + 4, r + 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        if (h >= 18 && w >= 14) {
          const text = showNoteNames ? noteName(n.midi) : n.hand === 'left' ? 'L' : 'R'
          ctx.fillStyle = isActive ? 'rgb(0 0 0 / 0.78)' : color
          ctx.font = `700 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`
          ctx.fillText(text, x + w / 2, bottom - 3, w - 2)
        }
      }

      // Off-screen notes: an arrow tab at the edge, at the note's height, with its pitch.
      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      for (const o of offscreen) {
        const tabW = 44
        const tabH = 22
        const y = Math.max(tabH / 2, Math.min(hitY - tabH / 2, o.y - tabH / 2))
        const x = o.side < 0 ? 4 : width - 4 - tabW
        ctx.fillStyle = o.hand === 'left' ? palette.left : palette.right
        ctx.beginPath()
        ctx.roundRect(x + (o.side < 0 ? 6 : 0), y - tabH / 2, tabW - 6, tabH, 6)
        // Arrow point toward the hidden key: shape, not just color.
        const tip = o.side < 0 ? x : x + tabW
        const base = o.side < 0 ? x + 6 : x + tabW - 6
        ctx.moveTo(base, y - 6)
        ctx.lineTo(tip, y)
        ctx.lineTo(base, y + 6)
        ctx.fill()
        ctx.fillStyle = 'rgb(0 0 0 / 0.82)'
        ctx.textAlign = 'center'
        ctx.fillText(midiToPitch(o.midi), x + tabW / 2 + (o.side < 0 ? 3 : -3), y + 1)
      }

      // Hit line.
      const lineColor = waiting ? palette.warning : palette.label
      ctx.save()
      ctx.shadowColor = lineColor
      ctx.shadowBlur = waiting ? 14 : 8
      ctx.fillStyle = lineColor
      ctx.globalAlpha = waiting ? 1 : 0.7
      ctx.fillRect(0, hitY, width, 2)
      ctx.restore()
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Falling notes for ${props.song.title}. Left hand in cyan, right hand in orange.`}
      className="block h-full w-full"
    />
  )
}
