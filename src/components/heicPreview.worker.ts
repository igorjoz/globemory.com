// Loaded only on browsers without native HEIC support.
import createDecoder from 'libheif-js/libheif-wasm/libheif-bundle.mjs'

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  try {
    const { HeifDecoder } = await createDecoder()
    const images = new HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()))
    const image = images.find((i) => i.is_primary()) ?? images[0]
    const width = image.get_width(),
      height = image.get_height()
    if (width <= 0 || height <= 0 || width * height > 60_000_000) throw Error()
    const pixels = new ImageData(width, height)
    await new Promise<void>((resolve, reject) =>
      image.display(pixels, (result) => (result ? resolve() : reject(Error()))),
    )
    const scale = Math.min(1, 240 / Math.max(width, height))
    const bitmap = await createImageBitmap(pixels, {
      resizeWidth: Math.max(1, Math.round(width * scale)),
      resizeHeight: Math.max(1, Math.round(height * scale)),
    })
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
    self.postMessage(await canvas.convertToBlob())
  } catch {
    self.postMessage(null)
  }
}
