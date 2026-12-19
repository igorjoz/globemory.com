import { tr, countryName } from '../i18n'
import type { Photo } from '../domain/model'
import { formatDate } from '../domain/history'
import { decodePhoto, heroSizes } from '../domain/atlas'
import { Picture } from './Memory'

export function PhotoPrint({ pin, read }: { pin: Photo; read: () => void }) {
  const preload = () => void decodePhoto(pin, heroSizes(pin))
  return (
    <button
      className="print-cover"
      onPointerEnter={preload}
      onFocus={preload}
      onClick={read}
      aria-label={tr('upload.openStoryOf') + ' ' + pin.place.name}
    >
      <Picture photo={pin} large sizes="(max-width:680px) 36vw, 42vw" />
      <span>
        {pin.place.name}, {countryName(pin.place.country)}
        <small>{formatDate(pin.date)}</small>
      </span>
    </button>
  )
}
