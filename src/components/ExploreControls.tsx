import { useEffect, useRef } from 'react'
import { Expand, Minimize, Maximize2, Minimize2, X } from 'lucide-react'
import type { useAtlasImmersion } from '../hooks/useAtlasImmersion'
import { tr } from '../i18n'
export function ExploreControls({ state }: { state: ReturnType<typeof useAtlasImmersion> }) {
  const { exploring, toggle, setActive, preview, show, full, fullscreen } = state
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (preview) close.current?.focus({ preventScroll: true })
  }, [preview])
  const title = tr(exploring ? 'explore.exit' : 'explore.enter')
  return (
    <>
      <div className="explore-actions">
        <button
          className="atlas-chip explore-toggle"
          ref={toggle}
          aria-pressed={exploring}
          aria-label={title}
          title={title}
          onClick={() => setActive(!exploring)}
        >
          {exploring ? (
            <>
              <Minimize2 size={17} />
              {title}
            </>
          ) : (
            <Maximize2 size={17} />
          )}
        </button>
        {exploring && document.fullscreenEnabled && (
          <button
            className="atlas-chip"
            title={tr(full ? 'explore.window' : 'explore.full')}
            aria-label={tr(full ? 'explore.window' : 'explore.full')}
            onClick={fullscreen}
          >
            {full ? <Minimize size={17} /> : <Expand size={17} />}
          </button>
        )}
      </div>
      {exploring && preview && (
        <aside className="explore-card">
          {preview.image && <img src={preview.image} alt="" />}
          <div>
            <strong>{preview.title}</strong>
            <small>{preview.detail}</small>
            {preview.open && (
              <button
                onClick={() => {
                  setActive(false)
                  requestAnimationFrame(() => preview.open?.())
                }}
              >
                {tr('explore.details')}
              </button>
            )}
          </div>
          <button
            ref={close}
            aria-label={tr('common.close')}
            onClick={() => {
              show(undefined)
              toggle.current?.focus()
            }}
          >
            <X size={18} />
          </button>
        </aside>
      )}
    </>
  )
}
