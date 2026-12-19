import { useEffect, useState } from 'react'

type Lighting = 'Day' | 'Blue hour' | 'Automatic'
function preference(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Keep session state when storage is disabled. */
  }
}
export function useAtlasSettings() {
  const [lighting, setLighting] = useState<Lighting>(() => {
    const saved = preference('signature-lighting')
    return saved === 'Blue hour' || saved === 'Automatic' ? saved : 'Day'
  })
  const [markers, setMarkers] = useState(() => preference('signature-markers') !== 'false')
  const [systemDark, setSystemDark] = useState(
    () => matchMedia('(prefers-color-scheme: dark)').matches,
  )
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const dark = lighting === 'Blue hour' || (lighting === 'Automatic' && systemDark)
  useEffect(() => {
    document.getElementById('opening')?.classList.toggle('dusk', dark)
  }, [dark])
  return {
    lighting,
    markers,
    dark,
    changeLighting(value: Lighting) {
      setLighting(value)
      save('signature-lighting', value)
    },
    changeMarkers(value: boolean) {
      setMarkers(value)
      save('signature-markers', String(value))
    },
  }
}
