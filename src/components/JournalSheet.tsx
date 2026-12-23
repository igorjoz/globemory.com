import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronUp, ChevronDown, ImagePlus } from 'lucide-react'
import { tr } from '../i18n'
import { nextPosition } from './AtlasSheet'

export function useJournalLayout() {
  const [flags, configure] = useState({ mobile: false, streets: false })
  const [phone, resize] = useState(false)
  const [fallback, disable] = useState(false)
  useEffect(() => {
    const media = matchMedia(
      '(max-width:900px) and (orientation:portrait),(max-width:680px),(max-width:960px) and (max-height:500px)',
    )
    const update = () => resize(media.matches)
    update()
    media.addEventListener('change', update)
    const controller = new AbortController()
    fetch('/api/v1/map/config', { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => configure({ mobile: data.mobile === true, streets: data.streets === true }))
      .catch(() => {})
    return () => {
      media.removeEventListener('change', update)
      controller.abort()
    }
  }, [])
  return {
    mobile: flags.mobile && phone && !fallback,
    streets: flags.streets && !fallback,
    fallback,
    disable,
  }
}
export function JournalSheet({
  position,
  setPosition,
  title,
  detail,
  children,
  add,
  journey,
  view,
}: {
  position: number
  setPosition: (n: number) => void
  title: string
  detail: string
  children: ReactNode
  add?: (files: File[]) => void
  journey?: () => void
  view: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const drag = useRef<{
    start: number
    height: number
    time: number
    host: HTMLElement
    id: number
  }>(undefined)
  const moved = useRef(false)
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = 0
  }, [view])
  useEffect(() => {
    const viewport = window.visualViewport
    const host = ref.current?.closest<HTMLElement>('main')
    function adjust() {
      if (!viewport || !host) return
      host.style.setProperty('--viewport', viewport.height + 'px')
      host.style.setProperty('--viewport-top', viewport.offsetTop + 'px')
      if (viewport.height < innerHeight * 0.8 && ref.current?.contains(document.activeElement))
        document.activeElement?.scrollIntoView({ block: 'nearest' })
    }
    adjust()
    viewport?.addEventListener('resize', adjust)
    viewport?.addEventListener('scroll', adjust)
    return () => {
      viewport?.removeEventListener('resize', adjust)
      viewport?.removeEventListener('scroll', adjust)
      host?.style.removeProperty('--viewport')
      host?.style.removeProperty('--viewport-top')
      host?.style.removeProperty('--drag-height')
    }
  }, [])
  function release(y?: number) {
    const state = drag.current
    if (!state) return
    drag.current = undefined
    state.host.style.removeProperty('--drag-height')
    if (y === undefined || !moved.current) return
    const delta = state.start - y
    const speed = delta / Math.max(1, performance.now() - state.time)
    const h = state.host.clientHeight
    const heights = [Math.max(80, h * 0.12), h * 0.45, h * 0.9]
    const goal = state.height + delta + Math.max(-120, Math.min(120, speed * 105))
    const nearest = heights.reduce((a, b) => (Math.abs(a - goal) < Math.abs(b - goal) ? a : b))
    setPosition(heights.indexOf(nearest))
  }
  return (
    <>
      {journey && position !== 2 && (
        <button className="journal-add quick-journey" onClick={journey}>
          {tr('journey.add')}
        </button>
      )}
      {add && (
        <>
          <button
            className="journal-add"
            aria-label={tr('upload.addPhotos')}
            onClick={() => file.current?.click()}
          >
            <ImagePlus size={23} />
          </button>
          <input
            hidden
            ref={file}
            type="file"
            multiple
            accept="image/jpeg,image/heic,image/heif,image/webp,image/png,.heic,.heif"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (files.length) add(files)
            }}
          />
        </>
      )}
      <aside className="journal-sheet" data-position={position} aria-label={title}>
        <button
          className="journal-grip"
          aria-label={tr('atlas.resizeMemoryPanel')}
          aria-controls="journal-body"
          aria-expanded={position > 0}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            moved.current = false
            const host = e.currentTarget.closest('main')!
            drag.current = {
              host,
              start: e.clientY,
              height: e.currentTarget.parentElement!.clientHeight,
              time: performance.now(),
              id: e.pointerId,
            }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            const state = drag.current
            if (!state || e.pointerId !== state.id) return
            const dy = state.start - e.clientY
            if (Math.abs(dy) < 5 && !moved.current) return
            moved.current = true
            state.host.style.setProperty(
              '--drag-height',
              Math.max(80, Math.min(state.host.clientHeight * 0.9, state.height + dy)) + 'px',
            )
          }}
          onPointerUp={(e) => {
            if (e.pointerId === drag.current?.id) release(e.clientY)
          }}
          onLostPointerCapture={() => release()}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setPosition(Math.max(0, Math.min(2, position + (e.key === 'ArrowDown' ? -1 : 1))))
            }
          }}
          onClick={(e) => {
            if (!e.detail || !moved.current) setPosition(nextPosition(position))
          }}
        >
          <span />
          {position === 2 ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
        {position === 0 && (
          <button className="journal-peek" onClick={() => setPosition(1)}>
            <strong>{title}</strong>
            <small>{detail}</small>
          </button>
        )}
        <div
          className="journal-body"
          id="journal-body"
          ref={ref}
          hidden={position === 0}
          onFocusCapture={(e) => {
            if (e.target.matches('input:not([type=file]),textarea') && !e.target.closest('dialog'))
              setPosition(2)
          }}
        >
          {children}
        </div>
      </aside>
    </>
  )
}
