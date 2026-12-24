import { useEffect, useRef } from 'react'
import { language } from '../i18n'

type Widget = {
  render(element: HTMLElement, options: Record<string, unknown>): string
  reset(id: string): void
  remove(id: string): void
}
declare global {
  interface Window {
    turnstile?: Widget
  }
}
let script: Promise<Widget> | undefined
function load() {
  script ??= new Promise<Widget>((resolve, reject) => {
    const element = document.createElement('script')
    element.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    element.async = true
    element.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(Error()))
    element.onerror = () => {
      script = undefined
      element.remove()
      reject(Error('Turnstile unavailable'))
    }
    document.head.append(element)
  })
  return script
}

// Cloudflare Turnstile, loaded only on the registration form when the server
// has a site key. A token is single-use, so `attempt` renews it after a failure.
export function Turnstile({
  site,
  attempt,
  onToken,
  onFailure,
}: {
  site: string
  attempt: number
  onToken: (token: string) => void
  onFailure: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<{ api: Widget; id: string } | null>(null)
  const callbacks = useRef({ onToken, onFailure })
  callbacks.current = { onToken, onFailure }
  useEffect(() => {
    let active = true
    load().then(
      (api) => {
        if (!active || !box.current) return
        const id = api.render(box.current, {
          sitekey: site,
          language: language(),
          action: 'register',
          callback: (token: string) => callbacks.current.onToken(token),
          'expired-callback': () => callbacks.current.onToken(''),
          'error-callback': () => {
            callbacks.current.onToken('')
            callbacks.current.onFailure()
          },
        })
        widget.current = { api, id }
      },
      () => active && callbacks.current.onFailure(),
    )
    return () => {
      active = false
      if (widget.current) widget.current.api.remove(widget.current.id)
      widget.current = null
    }
  }, [site])
  useEffect(() => {
    if (attempt && widget.current) {
      callbacks.current.onToken('')
      widget.current.api.reset(widget.current.id)
    }
  }, [attempt])
  return <div className="turnstile" ref={box} />
}
