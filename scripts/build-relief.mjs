import fs from 'node:fs'
import { resolve } from 'node:path'
import sharp from 'sharp'

// Reproject the equirectangular Natural Earth rasters to the Web Mercator XYZ grid.
const input = process.argv[2]
if (!input) throw new Error('Provide the directory containing SR_50M.tif and OB_50M.tif.')
const dest = resolve(process.argv[3] ?? 'public/geo')
async function tiles(kind) {
  const size = 512
  const data = await sharp(resolve(input, kind === 'land' ? 'SR_50M.tif' : 'OB_50M.tif'))
    .resize(8192, 4096)
    .greyscale()
    .raw()
    .toBuffer()
  for (let z = 4; z >= 0; z--) {
    const dim = 2 ** z,
      w = dim * size
    const dir = resolve(dest, kind, String(z))
    fs.mkdirSync(dir, { recursive: true })
    for (let y = 0; y < dim; y++)
      for (let x = 0; x < dim; x++) {
        const buf = Buffer.alloc(size * size * 4)
        for (let row = 0; row < size; row++) {
          const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y * size + row + 0.5)) / w)))
          const j = Math.floor((0.5 - lat / Math.PI) * 4096)
          for (let col = 0; col < size; col++) {
            const i = Math.floor(((x * size + col + 0.5) * 8192) / w)
            const index = j * 8192 + i
            const v = data[index]
            const p = (row * size + col) * 4
            if (kind === 'land') {
              const shade = (206 - v) * 1.6
              const c = shade > 0 ? [67, 67, 47] : [255, 255, 248]
              buf[p] = c[0]
              buf[p + 1] = c[1]
              buf[p + 2] = c[2]
              buf[p + 3] = Math.min(190, Math.abs(shade))
            } else {
              const t = Math.max(0, Math.min(1, (v - 132) / 46))
              buf[p] = 130 + 85 * t
              buf[p + 1] = 170 + 60 * t
              buf[p + 2] = 181 + 48 * t
              buf[p + 3] = 255
            }
          }
        }
        await sharp(buf, { raw: { width: size, height: size, channels: 4 } })
          .webp({ quality: 79, alphaQuality: 60, effort: 2 })
          .toFile(dir + '/' + x + '-' + y + '.webp')
      }
    console.log(kind, z)
  }
}
await tiles('land')
await tiles('ocean')
