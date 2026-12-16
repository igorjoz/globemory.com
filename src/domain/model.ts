export const themes = [
  'modern-atlas',
  'cinematic-earth',
  'expedition-journal',
  'living-atlas',
  'signature-atlas',
] as const
export type PrototypeTheme = (typeof themes)[number]
export type ColoringMode = 'Memory Fade' | 'Warm to Cold' | 'Year Colors'
export type TravelType =
  'City break' | 'Trekking' | 'Mountains' | 'Cycling' | 'Road trip' | 'Holiday'
export type Coordinates = [longitude: number, latitude: number]
export interface Country {
  code: string
  name: string
  continent: string
}
export interface Place {
  id: string
  name: string
  country: Country
  position: Coordinates
}
export interface MemoryArtifact {
  type: 'rail' | 'ferry' | 'postmark'
  caption: string
}
export interface Photo {
  width: number
  height: number
  thumbWidth: number
  largeWidth?: number
  tone: string
  focus?: string
  id: string
  tripId: string
  place: Place
  date: string
  caption: string
  credit: string
  source: string
}
export interface JournalEntry {
  date: string
  place: Place
  note: string
  photo: Photo
  photos: Photo[]
}
export interface Route {
  points: Coordinates[]
  distance: number
  ascent?: number
  elevations?: number[]
}
export interface Trip {
  id: string
  title: string
  description: string
  reflection: string
  artifact: MemoryArtifact
  startDate: string
  endDate: string
  type: TravelType
  favorite: boolean
  entries: JournalEntry[]
  route: Route
  cover: Photo
}
export interface Filters {
  continent: string
  country: string
  type: string
  favorite: boolean
}
export interface Camera {
  center: Coordinates
  zoom: number
}

export type NavigationLevel = 'world' | 'country' | 'journey' | 'place'
export type ReplayScope =
  { kind: 'world' } | { kind: 'country'; code: string } | { kind: 'journey'; tripId: string }

export interface CameraSnapshot extends Camera {
  level: NavigationLevel
  photo: Photo
  code?: string
}
