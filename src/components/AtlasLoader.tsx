import { useLayoutEffect } from 'react'
import { tr } from '../i18n'

type Props = {
  size: 'page' | 'panel' | 'preview'
  variant?: 'living' | 'minimal' | 'cinematic'
  dark?: boolean
  message?: string
}

export function AtlasLoader({
  size,
  variant = 'living',
  dark = false,
  message = tr('common.openingTheAtlas'),
}: Props) {
  useLayoutEffect(() => {
    if (size !== 'page') return
    const caption = document.querySelector('#opening .atlas-caption')
    if (caption) caption.textContent = message
  }, [size, message])
  // Keep the original HTML artwork mounted across consecutive pending states.
  if (size === 'page') return <div className="atlas-pending" />
  if (size === 'panel')
    return (
      <div className="atlas-panel" role="status">
        <img src="/mark.svg" width="48" height="48" alt="" />
        {message}
      </div>
    )
  return (
    <div className={'atlas-loader ' + variant + (dark ? ' dusk' : '')}>
      <div ref={cloneArtwork} />
      <span className="atlas-caption">{message}</span>
    </div>
  )
}

// The static artwork is available before React and shared by every Lab preview.
function cloneArtwork(host: HTMLDivElement | null) {
  const source = document.querySelector('#opening .atlas-art')
  if (host && source) host.replaceChildren(source.cloneNode(true))
}
