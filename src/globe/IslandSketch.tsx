import { islandCenter, rings } from './island'

// The same island without WebGL, drawn in an equirectangular projection.
const scale = 20
const shrink = Math.cos((islandCenter[1] * Math.PI) / 180)
const path = (kind: string) =>
  rings(kind)
    .map(
      (ring) =>
        'M' +
        ring
          .map(
            ([x, y]) =>
              ((x - islandCenter[0]) * shrink * scale).toFixed(1) +
              ' ' +
              ((islandCenter[1] - y) * scale).toFixed(1),
          )
          .join('L') +
        'Z',
    )
    .join('')

export function IslandSketch({ label, discover }: { label: string; discover: () => void }) {
  return (
    <svg
      className="island-sketch"
      viewBox="-250 -250 500 500"
      role="img"
      aria-label={label}
      onClick={discover}
    >
      <circle r="248" className="sketch-sea" />
      <path d="M-248 0H248M0-248V248M-215-124H215M-215 124H215" className="sketch-grid" />
      <path d={path('shelf')} className="sketch-shelf" />
      <path d={path('depth')} className="sketch-depth" />
      <path d={path('land')} className="sketch-land" fillRule="evenodd" />
      <path d={path('contour')} className="sketch-contour" />
      <path d={path('coast')} className="sketch-coast" />
    </svg>
  )
}
