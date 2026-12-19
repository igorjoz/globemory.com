import { tr } from '../i18n'
import { useRef, useState, type ReactNode } from 'react'
export const nextPosition = (position: number) => (position + 1) % 3
export function AtlasSheet({
  children,
  onStep,
}: {
  children: ReactNode
  onStep: (delta: number) => void
}) {
  const [height, setHeight] = useState(1)
  const start = useRef([0, 0])
  return (
    <aside
      className="atlas-sheet"
      data-position={height}
      onTouchStart={(e) => {
        const touch = e.touches[0]
        start.current = [touch.clientX, touch.clientY]
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current[0],
          dy = e.changedTouches[0].clientY - start.current[1]
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) onStep(dx > 0 ? -1 : 1)
        if (
          Math.abs(dy) > 36 &&
          Math.abs(dy) > Math.abs(dx) &&
          ((e.target as HTMLElement).closest('.grip') ||
            height < 2 ||
            e.currentTarget.scrollTop === 0)
        )
          setHeight(Math.max(0, Math.min(2, height + (dy < 0 ? 1 : -1))))
      }}
    >
      <button
        className="grip"
        aria-label={tr('atlas.resizeMemoryPanel')}
        onClick={() => setHeight(nextPosition(height))}
      >
        <span />
      </button>
      {children}
    </aside>
  )
}
