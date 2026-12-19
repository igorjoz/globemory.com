import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import sharp from 'sharp'
import { coordinates, readMetadata } from './photoMetadata'
const camera = () => sharp({ create: { width: 50, height: 50, channels: 3, background: 'blue' } })
const date = { DateTimeOriginal: '2026:12:17 11:10:00' }
const gps = {
  GPSLatitudeRef: 'S',
  GPSLatitude: '45/1 28/1 0/1',
  GPSLongitudeRef: 'W',
  GPSLongitude: '9/1 11/1 0/1',
}
const read = (buffer: Buffer) => readMetadata(Uint8Array.from(buffer).buffer)
it.each(['jpeg', 'webp', 'png', 'avif'] as const)(
  'reads GPS and camera time from %s',
  async (format) => {
    const result = await read(
      await camera().withExif({ IFD2: date, IFD3: gps })[format]().toBuffer(),
    )
    expect(result).toMatchObject({
      status: 'gps_found',
      source: 'EXIF',
      time: '2026-12-17T11:10:00',
    })
    expect(result.latitude).toBeCloseTo(-45.46667)
    expect(result.longitude).toBeCloseTo(-9.18333)
  },
)
it('reads GPS from HEIC', async () => {
  const result = await read(readFileSync('server/test/location.heic'))
  expect(result.latitude).toBeCloseTo(45.46427)
  expect(result.longitude).toBeCloseTo(9.18951)
})
it('keeps dates with missing and partial GPS and distinguishes unreadable files', async () => {
  const missing = await read(await camera().withExif({ IFD2: date }).jpeg().toBuffer())
  expect(missing).toMatchObject({ time: '2026-12-17T11:10:00', status: 'gps_missing' })
  const invalid = await read(
    await camera()
      .withExif({ IFD2: date, IFD3: { GPSLatitude: gps.GPSLatitude } })
      .jpeg()
      .toBuffer(),
  )
  expect(invalid).toMatchObject({ time: missing.time, status: 'gps_invalid' })
  expect((await read(Buffer.from('not an image'))).status).toBe('metadata_error')
  expect(coordinates({ ...gps, GPSLongitude: [1, 60, 0] })).toBeUndefined()
  expect(coordinates({ GPSLatitude: '-25.75', GPSLongitude: '10.25' }, true)).toEqual({
    latitude: -25.75,
    longitude: 10.25,
  })
})
it.each(['jpeg', 'webp', 'png'] as const)(
  'uses XMP GPS alongside EXIF camera dates in %s',
  async (format) => {
    const xmp =
      '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GPSLatitude="45,28N" exif:GPSLongitude="9,11E"/></rdf:RDF></x:xmpmeta>'
    const result = await read(
      await camera().withExif({ IFD2: date }).withXmp(xmp)[format]().toBuffer(),
    )
    expect(result).toMatchObject({
      status: 'gps_found',
      source: 'XMP',
      time: '2026-12-17T11:10:00',
    })
    expect(result.latitude).toBeCloseTo(45.46667)
  },
)
