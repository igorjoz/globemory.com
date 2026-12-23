import { useEffect, useRef, useState } from 'react'
import { Map as MapIcon, MapPin, Images } from 'lucide-react'
import { tr } from '../i18n'
import { unknownColor } from '../domain/countries'
import { latestVisits, visitColor, yearOf } from '../domain/history'
import { atlasLand, mutedVisit, plannedColor, legendScale } from '../domain/mapLegend'
import type { Scene } from '../globe/layers'
import '../styles/refinement.css'

export function MapLegend({
  scene,
  marks,
  plans,
  year = scene.year,
  variant = 'c',
}: {
  scene: Scene
  marks?: ReadonlyMap<string, string>
  plans?: boolean
  year?: number
  variant?: string
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('keydown', escape, true)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('keydown', escape, true)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])
  const latest = latestVisits(scene.trips)
  const visits = [...latest].filter(([code]) => !scene.country || scene.country === code)
  const years = visits.map(([, p]) => yearOf(p.date))
  const colors = new Set(
    marks ? marks.values() : years.map((y) => visitColor(scene.mode, scene.theme, y, year)),
  )
  const scale = plans ? [] : legendScale(scene.mode, year, colors, years)
  const rows: { color: string; label: string }[] = plans
    ? [{ color: plannedColor, label: tr('plans.wantToVisit') }]
    : [...scale]
  if (colors.has(unknownColor))
    rows.push({ color: unknownColor, label: tr('countries.yearUnknown') })
  if (scene.country && latest.size > visits.length)
    rows.push({ color: mutedVisit(scene.dark), label: tr('key.other') })
  rows.push({ color: atlasLand(scene.dark), label: tr(plans ? 'key.noPlan' : 'key.none') })
  const pins = scene.trips.length || scene.journeys?.length
  const photos =
    (!scene.focused && scene.journeys?.some((t) => t.coverPhotoId)) ||
    (scene.showPhotos && scene.trips.length)
  return (
    <div className="map-key" data-variant={variant} ref={root}>
      <button
        ref={button}
        className="atlas-chip"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        aria-label={tr('key.title')}
      >
        <MapIcon size={16} />
        <span>{tr('key.title')}</span>
        <span className="key-strip" aria-hidden>
          {rows.slice(0, -1).map((row) => (
            <i key={row.label} style={{ background: row.color }} />
          ))}
        </span>
      </button>
      {open && (
        <section aria-label={tr('key.title')} className="key-details" tabIndex={0}>
          <strong>{plans ? tr('plans.wantToVisit') : tr('key.last')}</strong>
          {rows.map((row) => (
            <div key={row.label}>
              <i style={{ background: row.color }} />
              {row.label}
            </div>
          ))}
          {!!pins && (
            <div>
              <MapPin size={15} />
              {tr('key.place')}
            </div>
          )}
          {!!photos && (
            <div>
              <Images size={15} />
              {tr('key.photo')}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
