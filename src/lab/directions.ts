import type { PrototypeTheme } from '../domain/model'
export const directions: Record<
  PrototypeTheme,
  {
    name: string
    description: string
    palette: string[]
    focus: string
    font: string
    layout: string
  }
> = {
  'modern-atlas': {
    name: 'Modern Atlas',
    description:
      'A printed atlas with shaded terrain, monthly history and a chapter for each country.',
    palette: ['#F5F2E9', '#D8DFE0', '#A6B7A1', '#527D69', '#C47D52', '#263C36'],
    focus: 'Geography',
    font: 'Fraunces & Inter',
    layout: 'Globe and editorial sidebar',
  },
  'cinematic-earth': {
    name: 'Cinematic Earth',
    description: 'An immersive globe with glowing routes and cinematic transitions.',
    palette: ['#080E19', '#142637', '#294A60', '#39C6B4', '#E5B66D', '#F2F5F8'],
    focus: 'Routes and replay',
    font: 'Space Grotesk & Inter',
    layout: 'Night globe with floating stories',
  },
  'expedition-journal': {
    name: 'Expedition Journal',
    description: 'A field journal for trails, mountain peaks and outdoor adventures.',
    palette: ['#EFEDE4', '#C7C9B5', '#8E9C7D', '#344D40', '#CC743D', '#242B27'],
    focus: 'Activity and terrain',
    font: 'Fraunces & DM Sans',
    layout: 'Chapter, elevation and map',
  },
  'living-atlas': {
    name: 'Living Atlas',
    description: 'A personal photo journal blending maps, memories and keepsakes.',
    palette: ['#F4EBDA', '#B6CACC', '#88A18F', '#38594F', '#CB764F', '#1E3440'],
    focus: 'Photography',
    font: 'Fraunces, Inter & Caveat',
    layout: 'Photo stories and day/night globe',
  },
}
