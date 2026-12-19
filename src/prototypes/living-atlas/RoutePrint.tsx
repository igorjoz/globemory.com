import { tr, numberText } from '../../i18n'
import type { Photo, Trip } from '../../domain/model'
import { routeSheet } from '../../globe/terrain'

export function RoutePrint({ trip, locate }: { trip: Trip; locate: (p: Photo) => void }) {
  const sheet = routeSheet(trip.id)
  if (!sheet) return null
  const points = trip.route.points.map(sheet.project)
  const extent = (axis: 0 | 1) => {
    const values = points.map((point) => point[axis])
    const low = Math.min(...values),
      high = Math.max(...values)
    return { center: (low + high) / 2, range: high - low }
  }
  const x = extent(0),
    y = extent(1)
  const size = Math.max(x.range, y.range, 85) * 1.42
  const r = size * 0.031
  return (
    <figure className="route-print">
      <svg
        viewBox={[x.center - size / 2, y.center - size / 2, size, size].join(' ')}
        role="img"
        aria-label={
          tr('atlas.routeThrough') + ' ' + trip.entries.map((e) => e.place.name).join(', ')
        }
      >
        <image href={sheet.url} width="1024" height="1024" />
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke="#ad4728"
          strokeWidth={r * 0.3}
          strokeDasharray={r * 0.6}
        />
        {trip.entries.map(({ place }, i) => {
          const [x, y] = sheet.project(place.position)
          return (
            <g key={place.id} transform={'translate(' + x + ' ' + y + ')'}>
              <circle r={r} fill="#91391b" stroke="#fffcf5" strokeWidth={r * 0.14} />
              <text fill="white" textAnchor="middle" fontSize={r * 1.25} dy=".35em">
                {i + 1}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption>
        <small className="mono">
          {tr('atlas.ourRouteDot')} {numberText(trip.route.distance)} km
        </small>
        {trip.entries.map(({ place, photo }, i) => (
          <button key={photo.id} onClick={() => locate(photo)}>
            <span>{i + 1}</span>
            {place.name}
          </button>
        ))}
        <a href="/licenses/terrain.md" target="_blank" rel="noreferrer">
          {tr('tools.mapzenTerrainCredits')}
        </a>
      </figcaption>
    </figure>
  )
}
