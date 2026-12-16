import type { Camera, Coordinates } from './model'

// Unwrap consecutive longitudes before finding the midpoint of a route.
// A journey from 170° E to 170° W is centered on the date line.
export function routeCamera(points: Coordinates[], width: number, height: number): Camera {
  if (!points.length) return { center: [0, 0], zoom: 0 }
  let previous = points[0][0]
  const longitudes = points.map(([lng]) => {
    const nearest = lng + 360 * Math.round((previous - lng) / 360)
    previous = nearest
    return nearest
  })
  const latitudes = points.map(([, lat]) => lat)
  const north = Math.max(...latitudes)
  const south = Math.min(...latitudes)
  const west = Math.min(...longitudes)
  const east = Math.max(...longitudes)
  const lat = (north + south) / 2
  const center: Coordinates = [(((east + west) / 2 + 540) % 360) - 180, lat]
  const dx = Math.max(east - west, 0.05)
  const dy = Math.max(north - south, 0.05) / Math.cos((lat * Math.PI) / 180)
  const scale = Math.min(width / dx, height / dy) * 0.73
  return { center, zoom: Math.min(10, Math.log2((scale * 360) / 512)) }
}
