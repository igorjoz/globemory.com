import fs from 'node:fs'
import { resolve } from 'node:path'
import { createJiti } from 'jiti'
import sharp from 'sharp'

const root = resolve(process.argv[2] ?? '.cache/terrain') + '/'
const dest = resolve(process.argv[3] ?? '.')
const dir = resolve(dest, 'public/geo/routes') + '/'
fs.mkdirSync(root, { recursive: true })
fs.mkdirSync(dir, { recursive: true })
fs.mkdirSync(resolve(dest, 'src/globe'), { recursive: true })
const { journal } = createJiti(import.meta.url)('../src/data/journal.ts')
const trips = await journal.listTrips()

// Keep each route near the middle of a four-tile square so its edge can fade.
const sheets = {}
const files = new Set()
for (const trip of trips) {
  const u = trip.route.points.map(([x]) => (x + 180) / 360)
  const v = trip.route.points.map(
    ([, y]) => (1 - Math.asinh(Math.tan((y * Math.PI) / 180)) / Math.PI) / 2,
  )
  const extent = (a) => Math.max(...a) - Math.min(...a)
  const z = Math.min(11, Math.floor(Math.log2(2.15 / Math.max(extent(u), extent(v)))))
  const start = (a) => Math.round((Math.min(...a) + Math.max(...a)) * 0.5 * 2 ** z) - 2
  const x = start(u),
    y = start(v)
  sheets[trip.id] = { x, y, z }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) files.add(z + '/' + (x + i) + '/' + (y + j))
}

const queue = files.values()
async function worker() {
  for (const tile of queue) {
    const file = root + tile.replaceAll('/', '-') + '.png'
    if (fs.existsSync(file)) continue
    const response = await fetch(
      'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + tile + '.png',
      { signal: AbortSignal.timeout(30000) },
    )
    if (!response.ok) throw new Error('Tile ' + tile + ' returned HTTP ' + response.status)
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()))
  }
}
await Promise.all(Array.from({ length: 4 }, () => worker()))
const size = 1024
async function render(id, { x, y, z }) {
  const grid = new Float32Array(size * size)
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 4; col++) {
      const pixels = await sharp(root + z + '-' + (x + col) + '-' + (y + row) + '.png')
        .removeAlpha()
        .raw()
        .toBuffer()
      for (let i = 0; i < 256 * 256; i++) {
        grid[(row * 256 + Math.floor(i / 256)) * size + col * 256 + (i % 256)] =
          pixels[i * 3] * 256 + pixels[i * 3 + 1] + pixels[i * 3 + 2] / 256 - 32768
      }
    }
  // The Como sheet has an inland water plateau at 189 in the source grid.
  // Include adjacent samples affected by the resampling along the shoreline.
  const waterLevel = id === '2026-04-11' ? 189 : 0
  // Slope from Terrarium elevations. Light arrives from the north-west.
  const meters = 40075017 / 2 ** z / 256 / Math.cosh(Math.PI * (1 - (2 * (y + 2)) / 2 ** z))
  const out = Buffer.alloc(size * size * 4)
  for (let j = 1; j < size - 1; j++)
    for (let i = 1; i < size - 1; i++) {
      const index = j * size + i,
        alt = grid[index]
      const dx = (grid[index + 1] - grid[index - 1]) / meters
      const dy = (grid[index + size] - grid[index - size]) / meters
      const shade = Math.min(
        64,
        Math.max(-92, 85 * ((1 + 0.95 * dx + dy) / Math.hypot(1, dx, dy) - 1)),
      )
      const slope = Math.hypot(dx, dy)
      const contour =
        Math.min(14, slope * 24) * Math.max(0, 1 - Math.abs(alt / 200 - Math.round(alt / 200)) * 18)
      const isWater = waterLevel === 0 ? alt <= 0 : Math.abs(alt - waterLevel) < 3
      const height = Math.min(1, Math.sqrt(Math.abs(alt - waterLevel) / 2600))
      const color = isWater
        ? [184 - height * 76, 213 - height * 54, 219 - height * 48]
        : [224 + height * 14, 226 - height * 5, 204 - height * 7]
      for (let c = 0; c < 3; c++)
        out[index * 4 + c] = Math.max(0, Math.min(255, color[c] + shade - contour))
      const edge = Math.min(i, j, size - 1 - i, size - 1 - j)
      out[index * 4 + 3] = 255 * Math.min(1, edge / 120)
    }
  await sharp(out, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 85, effort: 4 })
    .toFile(dir + id + '.webp')
}

for (const [id, sheet] of Object.entries(sheets)) await render(id, sheet)
fs.writeFileSync(resolve(dest, 'src/globe/terrain.json'), JSON.stringify(sheets, null, 2) + '\n')
