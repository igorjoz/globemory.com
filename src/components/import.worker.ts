import { readMetadata } from '../domain/photoMetadata'
self.onmessage = async ({ data: files }: MessageEvent<File[]>) => {
  for (const file of files) {
    try {
      const bytes = await file.arrayBuffer()
      const header = String.fromCharCode(
        ...new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)),
      )
      if (
        !/^(?:\xff\xd8\xff|\x89PNG\r\n\x1a\n|RIFF[\s\S]{4}WEBP|[\s\S]{4}ftyp(?:heic|heix|hevc|hevx|mif1|msf1))/.test(
          header,
        )
      ) {
        self.postMessage(null)
        continue
      }
      const hash = await crypto.subtle.digest('SHA-256', bytes)
      const digest = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join(
        '',
      )
      self.postMessage({ digest, ...(await readMetadata(bytes)) })
    } catch {
      self.postMessage(null)
    }
  }
}
