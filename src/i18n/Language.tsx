import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Globe2 } from 'lucide-react'
import {
  browserLanguage,
  readPreference,
  preference,
  resolve,
  setLanguage,
  storageKey,
  tr,
  type Preference,
} from './index'
import './language.css'

const Preferences = createContext<{
  choice: Preference
  automatic: string
  choose: (v: Preference) => void
} | null>(null)
export function LanguageProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [choice, change] = useState(readPreference)
  const [automatic, detect] = useState(browserLanguage)
  const lang = resolve(pathname, choice, automatic)
  useLayoutEffect(() => setLanguage(lang), [lang])
  useLayoutEffect(() => {
    const update = () => detect(browserLanguage())
    window.addEventListener('languagechange', update)
    return () => window.removeEventListener('languagechange', update)
  }, [])
  function choose(value: Preference) {
    change(value)
    try {
      localStorage.setItem(storageKey, value)
    } catch {
      /* Keep the in-memory preference. */
    }
  }
  return (
    <Preferences.Provider value={{ choice, automatic, choose }}>{children}</Preferences.Provider>
  )
}
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const options = useContext(Preferences)!
  useTranslation()
  return (
    <label
      className={compact ? 'language-picker compact' : 'language-picker'}
      title={tr('common.language')}
    >
      <Globe2 size={20} aria-hidden />
      {!compact && tr('common.language')}
      <select
        aria-label={tr('common.language')}
        value={options.choice}
        onChange={(event) => options.choose(preference(event.target.value))}
      >
        <option value="auto">
          {tr('atlas.automatic')} ({options.automatic === 'pl' ? 'Polski' : 'English'})
        </option>
        <option value="pl" lang="pl">
          Polski
        </option>
        <option value="en" lang="en">
          English
        </option>
      </select>
    </label>
  )
}
