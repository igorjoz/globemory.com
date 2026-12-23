import { countriesUrl } from '../globe/boundaryUrls'
import { useEffect, useState } from 'react'
import { tr } from '../i18n'

type Ring = [number, number][]
type Shape = {
  properties: { code: string }
  bbox: number[]
  geometry:
    { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] }
}
let boundaries: Promise<{ features: Shape[] }> | undefined

// The same offline country outlines as the globe, also usable without WebGL.
export function CoordinatePicker({
  code,
  lng,
  lat,
  choose,
}: {
  code: string
  lng: string
  lat: string
  choose: (lng: string, lat: string) => void
}) {
  const [shape, set] = useState<Shape>()
  useEffect(() => {
    let current = true
    boundaries ??= fetch(countriesUrl).then((r) => r.json())
    boundaries
      .then((data) => {
        if (current) set(data.features.find((s) => s.properties.code === code))
      })
      .catch(() => {
        boundaries = undefined
      })
    return () => {
      current = false
    }
  }, [code])
  if (!shape || shape.properties.code !== code) return null
  const [west, south, east, north] = shape.bbox
  const width = east - west,
    height = north - south,
    pad = Math.max(width, height) * 0.04
  const rings =
    shape.geometry.type === 'Polygon'
      ? shape.geometry.coordinates
      : shape.geometry.coordinates.flat()
  return (
    <div>
      <small>{tr('import.map')}</small>
      <svg
        className="import-map"
        viewBox={[west - pad, -north - pad, width + 2 * pad, height + 2 * pad].join(' ')}
        onClick={(e) => {
          const matrix = e.currentTarget.getScreenCTM()
          if (!matrix) return
          const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
          if (Math.abs(x) <= 180 && Math.abs(y) <= 90) choose(x.toFixed(5), (-y).toFixed(5))
        }}
      >
        <path
          fillRule="evenodd"
          d={rings.map((r) => 'M' + r.map(([x, y]) => x + ',' + -y).join('L') + 'Z').join('')}
        />
        {lng && lat && <circle cx={+lng} cy={-Number(lat)} r={pad * 0.55} />}
      </svg>
    </div>
  )
}
