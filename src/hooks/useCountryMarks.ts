import { useEffect, useMemo, useRef, useState } from 'react'
import { userJournal } from '../data/userJournal'
import type { VisitedCountry } from '../domain/journal'
import type { Country } from '../domain/model'
import type { Mark } from '../domain/countries'

interface Entry {
  country: Country
  saved?: VisitedCountry
  years?: number[]
  status: 'saved' | 'saving' | 'failed' | 'conflict'
}

export function useCountryMarks(initial: VisitedCountry[]) {
  // One writer per country. New edits replace its queued target while a request is running.
  const [entries] = useState(
    () =>
      new Map<string, Entry>(
        initial.map((mark) => [
          mark.country.code,
          {
            country: mark.country,
            saved: mark,
            years: mark.years,
            status: 'saved',
          },
        ]),
      ),
  )
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const [snapshot, setSnapshot] = useState(() => [...entries.values()])
  function publish() {
    setSnapshot([...entries.values()].map((entry) => ({ ...entry })))
  }
  async function flush(entry: Entry) {
    const code = entry.country.code
    entry.status = 'saving'
    publish()
    while (active.current) {
      const target = entry.years
      const version = entry.saved?.version
      try {
        if (target) entry.saved = await userJournal.saveMark(code, target, version)
        else if (version) {
          await userJournal.removeMark(code, version)
          entry.saved = undefined
        }
      } catch {
        if (!active.current) return
        // The server might have committed before the response was lost.
        try {
          const latest = (await userJournal.listVisitedCountries()).find(
            (m) => m.country.code === code,
          )
          if (JSON.stringify(latest?.years) === JSON.stringify(target)) entry.saved = latest
          else if (latest?.version !== version) {
            entry.saved = latest
            entry.years = latest?.years
            entry.status = 'conflict'
            break
          } else {
            entry.status = 'failed'
            break
          }
        } catch {
          entry.status = 'failed'
          break
        }
      }
      if (entry.years === target) {
        entry.status = 'saved'
        break
      }
    }
    if (active.current) publish()
  }
  function change(country: Country, years?: number[]) {
    const entry: Entry = entries.get(country.code) ?? { country, status: 'saved' }
    entries.set(country.code, entry)
    entry.years = years?.slice().sort((a, b) => a - b)
    if (entry.status === 'saving') publish()
    else void flush(entry)
  }
  const marks = useMemo(() => {
    const marks = new Map<string, Mark>()
    for (const { country, years } of snapshot)
      if (years) marks.set(country.code, { country, years })
    return marks
  }, [snapshot])
  const failed = snapshot.filter((e) => e.status === 'failed')
  const conflicts = snapshot.filter((e) => e.status === 'conflict')
  const saving = snapshot.some((e) => e.status === 'saving')
  function dismiss() {
    for (const entry of entries.values()) if (entry.status === 'conflict') entry.status = 'saved'
    publish()
  }
  return { marks, change, failed, conflicts, dismiss, saving }
}
