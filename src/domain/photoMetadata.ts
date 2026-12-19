import exifr from 'exifr'
import { localTime, type Metadata } from './photoImport'

type Reading = Omit<Metadata, 'digest'>
type Tags = Record<string, unknown>

function xmlFields(xml: string) {
  const xmp: Tags = {}
  for (const key of [
    'GPSLatitude',
    'GPSLongitude',
    'GPSLatitudeRef',
    'GPSLongitudeRef',
    'DateTimeOriginal',
    'CreateDate',
  ]) {
    const value = new RegExp('(?:exif|xmp):' + key + '(?:\\s*=\\s*["\']|>)([^"\'<]{1,80})').exec(
      xml,
    )?.[1]
    if (value) xmp[key] = value
  }

  return xmp
}

// Some PNG encoders use a compressed zTXt block instead of iTXt.
async function pngXmp(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  for (let i = 8; i + 12 <= bytes.byteLength;) {
    const length = view.getUint32(i)
    const start = i + 8,
      end = start + length
    if (end + 4 > bytes.byteLength) throw Error('Invalid PNG chunk')
    if (
      view.getUint32(i + 4) === 0x7a545874 &&
      length > 19 &&
      new TextDecoder().decode(new Uint8Array(bytes, start, 19)) === 'XML:com.adobe.xmp\0\0'
    ) {
      const stream = new Blob([bytes.slice(start + 19, end)])
        .stream()
        .pipeThrough(new DecompressionStream('deflate'))
      const reader = stream.getReader()
      let text = ''
      const decoder = new TextDecoder()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return xmlFields(text + decoder.decode())
        text += decoder.decode(value, { stream: true })
        if (text.length > 1048576) {
          await reader.cancel()
          throw Error('Oversized PNG metadata')
        }
      }
    }
    i = end + 4
  }
}

// WebP stores TIFF and XMP in separate, word-aligned RIFF chunks.
function chunks(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  if (view.byteLength < 12 || view.getUint32(8) !== 0x57454250) return { tiff: bytes }
  let tiff: ArrayBuffer | undefined, xmp: Tags | undefined
  for (let i = 12; i + 8 <= view.byteLength;) {
    const length = view.getUint32(i + 4, true),
      end = i + 8 + length
    if (end > view.byteLength) throw Error('Invalid WebP chunk')
    const id = view.getUint32(i)
    if (id === 0x45584946) {
      const prefix = length >= 6 && view.getUint32(i + 8) === 0x45786966
      tiff = bytes.slice(i + 8 + (prefix ? 6 : 0), end)
    } else if (id === 0x584d5020) {
      const xml = new TextDecoder().decode(new Uint8Array(bytes, i + 8, length))
      xmp = xmlFields(xml)
    }
    i = end + (length % 2)
  }
  return { tiff, xmp }
}
function axis(value: unknown, ref: unknown, lat: boolean, xmp: boolean) {
  let parts: unknown[] = Array.isArray(value) ? value : [value]
  let hemisphere = String(ref ?? '')
    .trim()
    .toUpperCase()
  if (typeof value === 'string') {
    const raw = value.trim().toUpperCase()
    const suffix = raw.match(/[NSEW]$/)?.[0]
    if (suffix && hemisphere && suffix !== hemisphere) return
    hemisphere = suffix ?? hemisphere
    const numbers = raw
      .replace(/[NSEW]$/, '')
      .split(',')
      .map((s) => s.trim())
    if (!numbers.every((s) => /^[+-]?\d+(?:\.\d+)?$/.test(s))) return
    parts = numbers.map(Number)
  }
  if (parts.length < 1 || parts.length > 3 || !parts.every(Number.isFinite)) return
  const [deg, min = 0, sec = 0] = parts as number[]
  if (min < 0 || min >= 60 || sec < 0 || sec >= 60) return
  if (!hemisphere && (!xmp || parts.length !== 1)) return
  if (hemisphere && (!(lat ? /^[NS]$/ : /^[EW]$/).test(hemisphere) || deg < 0)) return
  return (hemisphere === 'S' || hemisphere === 'W' ? -1 : 1) * (deg + min / 60 + sec / 3600)
}
function valid(lat: unknown, lon: unknown) {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  )
}
export function coordinates(tags: Tags, xmp = false) {
  const latitude = axis(tags.GPSLatitude, tags.GPSLatitudeRef, true, xmp)
  const longitude = axis(tags.GPSLongitude, tags.GPSLongitudeRef, false, xmp)
  if (!valid(latitude, longitude)) return
  return { latitude, longitude }
}
export async function readMetadata(bytes: ArrayBuffer): Promise<Reading> {
  let payload
  try {
    payload = chunks(bytes)
  } catch {
    return { status: 'metadata_error' }
  }
  const { tiff } = payload
  let time: string | undefined,
    invalid = false,
    failed = false
  let xmp = payload.xmp
  const view = new DataView(bytes)
  if (tiff) {
    // Read time separately so a broken GPS directory cannot hide the camera date.
    try {
      const fields = await exifr.parse(tiff, { gps: false, reviveValues: false })
      time = localTime(fields?.DateTimeOriginal) ?? localTime(fields?.CreateDate)
    } catch {
      failed = true
    }
    try {
      const tags = await exifr.parse(tiff, {
        gps: true,
        exif: false,
        translateValues: false,
        mergeOutput: false,
      })
      if (tags?.errors?.length) failed = true
      const raw = tags?.gps
      if (raw) {
        const pair = coordinates(raw)
        if (pair) return { ...pair, time, status: 'gps_found', source: 'EXIF' }
        invalid = true
      }
    } catch {
      failed = true
    }
    try {
      const pair = await exifr.gps(tiff)
      if (!invalid && pair && valid(pair.latitude, pair.longitude))
        return { ...pair, time, status: 'gps_found', source: 'EXIF' }
    } catch {
      failed = true
    }
    // Some HEIF encoders use an item base offset not handled by exifr.
    if (view.byteLength >= 12 && view.getUint32(4) === 0x66747970) {
      try {
        const { default: reader } = await import('exifreader')
        const { gps, exif } = reader.load(bytes, {
          expanded: true,
          includeTags: { exif: true, gps: true },
        })
        time ??=
          localTime(exif?.DateTimeOriginal?.description) ??
          localTime(exif?.DateTimeDigitized?.description)
        if (
          !invalid &&
          gps &&
          valid(gps.Latitude, gps.Longitude) &&
          exif?.GPSLatitudeRef &&
          exif?.GPSLongitudeRef
        ) {
          return {
            time,
            latitude: gps.Latitude,
            longitude: gps.Longitude,
            status: 'gps_found',
            source: 'EXIF',
          }
        }
      } catch {
        failed = true
      }
    }
    if (view.byteLength >= 8 && view.getUint32(0) === 0x89504e47) {
      try {
        xmp = await pngXmp(bytes)
      } catch {
        failed = true
      }
    }
    if (!xmp) {
      try {
        xmp = await exifr.parse(tiff, {
          tiff: false,
          xmp: true,
          multiSegment: true,
          reviveValues: false,
        })
      } catch {
        failed = true
      }
    }
  }
  if (xmp) {
    time ??= localTime(xmp.DateTimeOriginal) ?? localTime(xmp.CreateDate)
    const pair = coordinates(xmp, true)
    if (pair) return { ...pair, time, status: 'gps_found', source: 'XMP' }
    if (Array.isArray(xmp.errors) && xmp.errors.length) failed = true
    invalid ||= 'GPSLatitude' in xmp || 'GPSLongitude' in xmp
  }
  return { time, status: invalid ? 'gps_invalid' : failed ? 'metadata_error' : 'gps_missing' }
}
