import { it, expect, afterEach } from 'vitest'
import i18n from 'i18next'
import { detect, resolve, preference, quantity, countryName, numberText } from './index'
import { findCountries } from '../domain/countries'
import { formatDate } from '../domain/history'
import { searchJournal } from '../domain/signature'
import { demoJournal } from '../data/journal'
import { polishDemo } from '../data/demo.pl'
import en from './en.json'
import pl from './pl.json'
import { readFileSync } from 'node:fs'

afterEach(async () => {
  await i18n.changeLanguage('en')
})
it('honours supported languages in order and explicit choices on product routes', () => {
  expect(detect(['de', 'pl-PL', 'en-GB'])).toBe('pl')
  expect(detect(['en-US', 'pl'])).toBe('en')
  expect(detect([], 'PL-pl')).toBe('pl')
  expect(detect(['fr', 'de'])).toBe('en')
  expect(preference('it')).toBe('auto')
  expect(resolve('/atlas', 'en', 'pl')).toBe('en')
  expect(resolve('/demo', 'auto', 'pl')).toBe('pl')
  for (const route of ['/no-such-place', '/no/such/place'])
    expect(resolve(route, 'auto', 'pl')).toBe('pl')
  for (const route of ['/design-lab', '/design-lab/loading/', '/modern-atlas', '/signature-atlas'])
    expect(resolve(route, 'pl', 'pl')).toBe('en')
})
it('keeps both dictionaries and interpolation variables in sync', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort())
  for (const k of Object.keys(en) as (keyof typeof en)[]) {
    expect(pl[k]).toBeTruthy()
    expect(pl[k].match(/{{\w+}}/g)?.sort()).toEqual(en[k].match(/{{\w+}}/g)?.sort())
  }
})
it('formats Polish plurals, decimal numbers and UTC dates', async () => {
  await i18n.changeLanguage('pl')
  expect([1, 2, 5, 12, 21, 22, 25].map((n) => quantity('journeys', n))).toEqual([
    '1 podróż',
    '2 podróże',
    '5 podróży',
    '12 podróży',
    '21 podróży',
    '22 podróże',
    '25 podróży',
  ])
  expect(numberText(12.5)).toBe('12,5')
  expect(formatDate('2026-07-14')).toBe('14 lip 2026')
})
it('translates all map countries and matches English, Polish and codes', async () => {
  const names = JSON.parse(readFileSync('src/i18n/countries.json', 'utf8'))
  for (const { properties } of JSON.parse(readFileSync('public/geo/countries.json', 'utf8'))
    .features)
    expect(names[properties.code]).toBeTruthy()
  const country = { name: 'Italy', code: 'ITA', continent: 'Europe' }
  for (const query of ['Włochy', 'wlochy', 'ITA', 'Italy'])
    expect(findCountries([country], query)).toEqual([country])
  expect(countryName(country)).toBe('Italy')
  await i18n.changeLanguage('pl')
  expect(countryName(country)).toBe('Włochy')
})
it('localizes all 18 stories, their captions and keepsakes without changing IDs', async () => {
  const trips = await demoJournal.listTrips()
  await i18n.changeLanguage('pl')
  const translated = trips.map(polishDemo)
  expect(translated).toHaveLength(18)
  for (const [i, t] of translated.entries()) {
    const source = trips[i]
    expect(t.id).toBe(source.id)
    expect(t.cover.id).toBe(source.cover.id)
    expect(t.artifact.caption).not.toBe(source.artifact.caption)
    for (const field of ['title', 'description', 'reflection'] as const)
      expect(t[field]).not.toBe(source[field])
    for (const [j, e] of t.entries.entries()) {
      expect(e.note).not.toBe(source.entries[j].note)
      expect(e.photo.caption).toBe(e.note)
    }
  }
  for (const term of ['Włochy', 'wlochy', 'Italy'])
    expect(searchJournal(translated, term).countries.map((c) => c.code)).toContain('ITA')
})
