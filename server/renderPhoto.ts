import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const limitInputPixels = 60_000_000

// Decode HEVC in a short-lived process so the WASM heap is released after each image.
async function heic(file: string) {
  const { HeifDecoder } = createRequire(import.meta.url)('libheif-js/wasm-bundle')
  const images = new HeifDecoder().decode(await readFile(file))
  const image = images.find((i: { is_primary: () => boolean }) => i.is_primary()) ?? images[0]
  const width = image.get_width(),
    height = image.get_height()
  if (width <= 0 || height <= 0 || width * height > limitInputPixels) throw Error()
  const data = new Uint8ClampedArray(width * height * 4)
  await new Promise<void>((resolve, reject) =>
    image.display({ width, height, data }, (result: unknown) =>
      result ? resolve() : reject(Error()),
    ),
  )
  return sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } })
}

async function render() {
  const [file, display, thumb] = process.argv.slice(2)
  const source = sharp(file, { limitInputPixels, failOn: 'error' })
  const meta = await source.metadata()
  const isHeic = meta.format === 'heif' && meta.compression === 'hevc'
  if (!isHeic && !['jpeg', 'png', 'webp'].includes(meta.format)) throw Error()
  const input = isHeic ? await heic(file) : source.autoOrient()
  const output = await input
    .resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(display)
  await sharp(display)
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(thumb)
  process.send?.({
    width: output.width,
    height: output.height,
    format: isHeic ? 'heic' : meta.format,
  })
}
render().catch(() => {
  process.exitCode = 1
})
