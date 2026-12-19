import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import pl from './pl.json'
import names from './countries.json'
import type { Country } from '../domain/model'

export type Language = 'en' | 'pl'
export type Preference = Language | 'auto'
export type Message = keyof typeof en
export const storageKey = 'globemory-language'

export function detect(languages: readonly string[], fallback?: string): Language {
  for (const tag of [...languages, fallback]) {
    const base = tag?.toLowerCase().split('-')[0]
    if (base === 'pl' || base === 'en') return base
  }
  return 'en'
}
export function preference(value: unknown): Preference {
  return value === 'pl' || value === 'en' ? value : 'auto'
}
export function readPreference() {
  try {
    return preference(localStorage.getItem(storageKey))
  } catch {
    return 'auto' as const
  }
}
export const browserLanguage = () => detect(navigator.languages ?? [], navigator.language)
const isPrototype = (path: string) =>
  ![
    '/',
    '/demo',
    '/atlas',
    '/register',
    '/login',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
  ].includes(path.toLowerCase().replace(/\/+$/, '') || '/')
export function resolve(path: string, choice: Preference, automatic: Language): Language {
  return isPrototype(path) ? 'en' : choice === 'auto' ? automatic : choice
}
const initial =
  typeof window === 'undefined'
    ? 'en'
    : resolve(location.pathname, readPreference(), browserLanguage())
void i18n.use(initReactI18next).init({
  lng: initial,
  fallbackLng: 'en',
  initAsync: false,
  keySeparator: false,
  resources: { en: { translation: en }, pl: { translation: pl satisfies Record<Message, string> } },
  interpolation: { escapeValue: false },
})
export const language = () => i18n.language as Language
export const locale = () => (language() === 'pl' ? 'pl-PL' : 'en-GB')
export const tr = (key: Message, params?: Record<string, string | number>) =>
  i18n.t(key, params ?? {})
type Count = Message extends infer K ? (K extends `count.${infer N}_one` ? N : never) : never
export const quantity = (noun: Count, count: number) => i18n.t('count.' + noun, { count })
export const numberText = (value: number) =>
  value.toLocaleString(locale(), { maximumFractionDigits: 10 })

const countries: Record<string, string> = names
export function countryName(country?: Pick<Country, 'code' | 'name'>, lang = language()) {
  if (!country) return ''
  return lang === 'pl' ? (countries[country.code] ?? country.name) : country.name
}
export function compareCountries(a: Country, b: Country) {
  return countryName(a).localeCompare(countryName(b), locale())
}
// Only for fixed domain values and panel identifiers. Never translate user input.
const labels: Record<string, Message> = {
  Day: 'home.day',
  'Blue hour': 'home.blueHour',
  Automatic: 'atlas.automatic',
  Journeys: 'atlas.journeys',
  Filters: 'atlas.filters',
  'Map colors': 'atlas.mapColors',
  Album: 'atlas.album',
  Search: 'atlas.search',
  'Atlas settings': 'atlas.atlasSettings',
  'Place photos': 'atlas.placePhotos',
  'Memory Fade': 'atlas.memoryFade',
  'Year Colors': 'tools.yearColors',
  'Warm to Cold': 'tools.warmToCold',
  'City break': 'journey.cityBreak',
  Trekking: 'journey.trekking',
  Mountains: 'journey.mountains',
  Cycling: 'journey.cycling',
  'Road trip': 'journey.roadTrip',
  Holiday: 'journey.holiday',
  Countries: 'countries.countries',
  Continents: 'countries.continents',
  Places: 'journey.places',
  Days: 'common.days',
  Photos: 'common.photos',
  Memories: 'common.memories',
  'Travel years': 'atlas.travelYears',
  continent: 'common.continent',
  country: 'common.country',
  Africa: 'common.africa',
  Asia: 'common.asia',
  Europe: 'common.europe',
  'North America': 'common.northAmerica',
  'South America': 'common.southAmerica',
  Oceania: 'common.oceania',
  Antarctica: 'common.antarctica',
  world: 'common.world',
  place: 'common.place',
  journey: 'common.journey',
}
export function label(value: string) {
  return Object.hasOwn(labels, value) ? tr(labels[value]) : value
}
export function setLanguage(lang: Language) {
  if (language() !== lang) void i18n.changeLanguage(lang)
  document.documentElement.lang = lang
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', tr('common.description'))
}
