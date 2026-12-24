import { statfs } from 'node:fs/promises'
import type { Config } from './config.js'

// Free space on the disk that holds the photos, as seen by an unprivileged
// process. On the VPS it is shared with PostgreSQL. New accounts and photos
// are refused below the reserve, so the database can always write.
export async function diskFull({ photoRoot, minFreeDisk }: Config) {
  const { bavail, bsize } = await statfs(photoRoot)
  return bavail * bsize < minFreeDisk
}
