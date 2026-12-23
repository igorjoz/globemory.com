import { useEffect, useLayoutEffect, useRef, useState } from 'react'
export type Preview = { title: string; image?: string; detail?: string; open?: () => void }

export function useAtlasImmersion(enabled: boolean) {
  const toggle = useRef<HTMLButtonElement>(null)
  const [active, setActive] = useState(false)
  const [preview, show] = useState<Preview>()
  const [full, setFull] = useState(false)
  const exploring = active && enabled
  useLayoutEffect(() => {
    if (!exploring) {
      setActive(false)
      show(undefined)
      return
    }
    const button = toggle.current!
    const host = button.closest('main')!
    const hidden = Array.from(
      host.querySelectorAll<HTMLElement>(
        ':scope > header, .start-copy, .stage > :not(.map-frame), :scope > .atlas-time, :scope > footer',
      ),
    )
    const original = hidden.map((el) => el.inert)
    hidden.forEach((el) => {
      el.inert = true
    })
    button.focus({ preventScroll: true })
    const sync = () => setFull(document.fullscreenElement === host)
    document.addEventListener('fullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      if (document.fullscreenElement === host) void document.exitFullscreen().catch(() => {})
      hidden.forEach((el, i) => {
        el.inert = original[i]
      })
      setFull(false)
      requestAnimationFrame(() => {
        if (button.isConnected) button.focus({ preventScroll: true })
      })
    }
  }, [exploring])
  useEffect(() => {
    if (!exploring) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      if (preview) {
        show(undefined)
        toggle.current?.focus()
      } else if (!document.fullscreenElement) setActive(false)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [exploring, preview])
  async function fullscreen() {
    const host = toggle.current?.closest('main')
    try {
      if (document.fullscreenElement === host) await document.exitFullscreen()
      else await host?.requestFullscreen()
    } catch {
      /* The application view stays available when native full screen is denied. */
    }
  }
  return { exploring, toggle, preview, show, full, fullscreen, setActive }
}
