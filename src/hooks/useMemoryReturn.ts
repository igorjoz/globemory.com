import { useLayoutEffect, useRef, useState } from 'react'
import type { Controls } from '../globe/World'
import type { Camera } from '../domain/model'

// Keep only presentation state here. Resolve trips, stops and photos against the current journal.
function capture(position: number, camera?: Camera) {
  const panel = document.querySelector('.country-panel')
  const buttons = Array.from(panel?.querySelectorAll('button,input,select') ?? [])
  const focus = buttons.indexOf(document.activeElement!)
  // The same view may return on the other side of the mobile breakpoint.
  const body =
    document.querySelector<HTMLElement>('.journal-body') ??
    document.querySelector<HTMLElement>('.start-copy')
  const offsets = Array.from(
    document.querySelectorAll<HTMLElement>(
      '.country-list,.journey-stops,.country-timeline,.atlas-modes,.memory-browser',
    ),
  ).map((el) => [el.classList[0], el.scrollLeft, el.scrollTop] as const)
  return {
    position,
    camera,
    focus,
    offsets,
    panelTop: body?.scrollTop ?? 0,
    x: window.scrollX,
    y: window.scrollY,
  }
}
export function useMemoryReturn<T>(position: number, setPosition: (n: number) => void) {
  const controls = useRef<Controls | null>(null)
  const stack = useRef<{ view: ReturnType<typeof capture>; page?: T }[]>([])
  const [restore, setRestore] = useState<ReturnType<typeof capture>>()
  function push(page?: T) {
    stack.current.push({ page, view: capture(position, controls.current?.read()) })
  }
  function pop() {
    const prior = stack.current.pop()
    setRestore(prior?.view)
    return prior?.page
  }
  useLayoutEffect(() => {
    if (!restore) return
    setPosition(restore.position)
    const id = requestAnimationFrame(() => {
      const body =
        document.querySelector<HTMLElement>('.journal-body') ??
        document.querySelector<HTMLElement>('.start-copy')
      body?.scrollTo(0, restore.panelTop)
      for (const [name, x, y] of restore.offsets) document.querySelector('.' + name)?.scrollTo(x, y)
      window.scrollTo(restore.x, restore.y)
      document
        .querySelectorAll<HTMLElement>(
          '.country-panel button,.country-panel input,.country-panel select',
        )
        [restore.focus]?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [restore, setPosition])
  return {
    controls,
    restoreCamera: restore?.camera,
    push,
    pop,
  }
}
