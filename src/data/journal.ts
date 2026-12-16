import type { Trip, Country, TravelType, JournalEntry, Coordinates } from '../domain/model'
import sizes from './sizes.json'
import { notes, artifact, focusPoints } from './stories'
import credits from './credits.json'

const countries: Record<string, string> = {
  CZE: 'Czechia',
  GBR: 'United Kingdom',
  POL: 'Poland',
  SVK: 'Slovakia',
  PRT: 'Portugal',
  ESP: 'Spain',
  ISL: 'Iceland',
  MAR: 'Morocco',
  HRV: 'Croatia',
  CHE: 'Switzerland',
  JPN: 'Japan',
  USA: 'United States',
  NOR: 'Norway',
  AUT: 'Austria',
  HUN: 'Hungary',
  ITA: 'Italy',
}
function country(code: string): Country {
  const continent =
    ({ MAR: 'Africa', JPN: 'Asia', USA: 'North America' } as Record<string, string>)[code] ??
    'Europe'
  return { code, name: countries[code], continent }
}

type Stop = [country: string, place: string, longitude: number, latitude: number, note: string]
interface Chapter {
  title: string
  story: string
  type: TravelType
  start: string
  days: number
  km: number
  cover: number
  favorite?: boolean
  stops: Stop[]
  via?: [Coordinates[], Coordinates[]]
  ascent?: number
  elevations?: number[]
}
const chapters: Chapter[] = [
  {
    title: 'Bohemian light',
    story: 'We followed the Vltava south with a notebook full of sketches and two train tickets.',
    type: 'City break',
    start: '2017-05-04',
    days: 5,
    km: 183,
    cover: 0,
    stops: [
      ['CZE', 'Prague', 14.414, 50.087, 'We watched the bridges turn gold.'],
      [
        'CZE',
        'St. Vitus Cathedral',
        14.4006,
        50.0909,
        'The bells rang just as we reached the west doors.',
      ],
      ['CZE', 'Český Krumlov', 14.315, 48.811, 'One last bend in the river before home.'],
    ],
  },
  {
    title: 'From river to sea',
    story:
      'Three mornings along the Thames, then a slow train down to the coast for fish and chips.',
    type: 'City break',
    start: '2017-09-10',
    days: 4,
    km: 98,
    cover: 1,
    stops: [
      ['GBR', 'London', -0.12, 51.505, 'A pink sky over our first evening in London.'],
      ['GBR', 'Tower Bridge', -0.0754, 51.5055, 'An early walk before the rush hour.'],
      ['GBR', 'Brighton', -0.14, 50.82, 'Salt on our jackets all the way home.'],
    ],
  },
  {
    title: 'Across the Tatras',
    story: 'Two sides of the same mountains. The rain finally lifted as we arrived at the lake.',
    type: 'Trekking',
    start: '2018-06-22',
    days: 6,
    km: 69,
    cover: 1,
    favorite: true,
    ascent: 2460,
    elevations: [840, 916, 1124, 1395, 1500, 1400, 1750, 2020, 1680, 1300, 1450, 1560, 1346],
    stops: [
      ['POL', 'Zakopane', 19.96, 49.3, 'Clouds settled in the valley below us.'],
      ['POL', 'Morskie Oko', 20.07, 49.197, 'At dawn the whole ridge was reflected in the water.'],
      ['SVK', 'Štrbské Pleso', 20.06, 49.12, 'A quiet shore on the Slovak side.'],
    ],
  },
  {
    title: 'Atlantic windows',
    story: 'On the train north we traded lists of the tiled houses we would move into tomorrow.',
    type: 'Holiday',
    start: '2018-10-05',
    days: 8,
    km: 365,
    cover: 0,
    stops: [
      ['PRT', 'Lisbon', -9.14, 38.72, 'The last tram rattled up the hill.'],
      ['PRT', 'Sintra', -9.39, 38.787, 'Bright walls rising out of the trees.'],
      ['PRT', 'Porto', -8.61, 41.14, 'We crossed the bridge twice for the view.'],
    ],
  },
  {
    title: 'Catalonia by bike',
    story: 'Small roads through orchards, a long climb and a descent straight into the blue.',
    type: 'Cycling',
    start: '2019-04-15',
    days: 5,
    km: 172,
    cover: 2,
    via: [
      [
        [2.23, 41.45],
        [2.29, 41.558],
        [2.485, 41.684],
        [2.571, 41.73],
        [2.71, 41.82],
        [2.78, 41.89],
      ],
      [
        [2.833, 41.84],
        [2.901, 41.82],
        [2.96, 41.779],
        [2.95, 41.75],
      ],
    ],
    ascent: 1650,
    elevations: [12, 120, 190, 340, 220, 70, 100, 170, 380, 420, 290, 210, 6],
    stops: [
      ['ESP', 'Barcelona', 2.176, 41.387, 'A slow start among the palms.'],
      ['ESP', 'Girona', 2.82, 41.98, 'The river houses looked like a paint box.'],
      ['ESP', 'Tossa de Mar', 2.934, 41.717, 'Shoes off and into the sea.'],
    ],
  },
  {
    title: 'South coast of Iceland',
    story:
      'A little car, one road and an endless succession of waterfalls. We never managed to travel far before stopping.',
    type: 'Road trip',
    start: '2019-08-02',
    days: 7,
    km: 214,
    cover: 1,
    favorite: true,
    stops: [
      ['ISL', 'Reykjavík', -21.94, 64.14, 'Colored roofs all the way to the bay.'],
      ['ISL', 'Skógafoss', -19.51, 63.53, 'Spray soaked through both layers.'],
      ['ISL', 'Vík', -19.01, 63.42, 'Wild grass above a black beach.'],
    ],
  },
  {
    title: 'Over the Atlas',
    story:
      'From the night market to the edge of the dunes, the colors changed with every passing mile.',
    type: 'Road trip',
    start: '2020-02-02',
    days: 8,
    km: 570,
    cover: 1,
    stops: [
      ['MAR', 'Marrakesh', -7.99, 31.625, 'Orange juice after dark in the square.'],
      ['MAR', 'Aït Benhaddou', -7.13, 31.047, 'We climbed the steps to the old granary.'],
      ['MAR', 'Merzouga', -4.01, 31.1, 'The desert began just beyond the last house.'],
    ],
  },
  {
    title: 'Adriatic blues',
    story: 'Lavender, hot limestone and ferry timetables folded into a paperback.',
    type: 'Holiday',
    start: '2021-08-17',
    days: 9,
    km: 279,
    cover: 0,
    stops: [
      ['HRV', 'Dubrovnik', 18.11, 42.64, 'Red rooftops crowded against the harbor.'],
      ['HRV', 'Split', 16.44, 43.51, 'A long lunch looking out at the boats.'],
      ['HRV', 'Hvar', 16.44, 43.17, 'We counted sails from the fort.'],
    ],
  },
  {
    title: 'Beneath the Matterhorn',
    story:
      'We carried bread and cheese up to the ridge. From there the villages looked impossibly small.',
    type: 'Mountains',
    start: '2022-07-12',
    days: 7,
    km: 64,
    cover: 2,
    favorite: true,
    ascent: 3390,
    elevations: [1608, 2222, 2570, 2780, 3089, 2650, 2060, 1460, 1840, 2120, 2640, 2940],
    stops: [
      ['CHE', 'Zermatt', 7.75, 46.02, 'A ribbon of lights under the peaks.'],
      ['CHE', 'Gornergrat', 7.784, 45.983, 'Cold hands at the railway terminus.'],
      ['CHE', 'Dom Hut', 7.817, 46.104, 'A window onto the Matterhorn.'],
    ],
  },
  {
    title: 'Nights in Japan',
    story:
      'A week of train melodies and temple gardens, with a second dinner every night on the walk back.',
    type: 'City break',
    start: '2022-11-06',
    days: 10,
    km: 518,
    cover: 1,
    favorite: true,
    stops: [
      ['JPN', 'Tokyo', 139.77, 35.63, 'We stayed until the bridge lit up.'],
      ['JPN', 'Kyoto', 135.729, 35.039, 'A golden pavilion and its twin in the pond.'],
      ['JPN', 'Osaka', 135.506, 34.65, 'Following the neon through Shinsekai.'],
    ],
  },
  {
    title: 'New York on foot',
    story:
      'We measured Manhattan in worn soles and corner coffee shops, taking the long way every time.',
    type: 'City break',
    start: '2023-05-20',
    days: 6,
    km: 41,
    cover: 0,
    stops: [
      ['USA', 'Manhattan', -73.979, 40.758, 'We reached the roof just before dusk.'],
      ['USA', 'Brooklyn Bridge', -73.997, 40.706, 'The skyline from the other side.'],
      ['USA', 'Central Park', -73.966, 40.782, 'A green opening between all those towers.'],
    ],
  },
  {
    title: 'Into the fjords',
    story:
      'The road kept disappearing into tunnels. Each time we emerged the mountains seemed a little taller.',
    type: 'Road trip',
    start: '2023-08-09',
    days: 10,
    km: 542,
    cover: 2,
    stops: [
      ['NOR', 'Bergen', 5.32, 60.39, 'Harbor lights from above town.'],
      ['NOR', 'Aurlandsfjord', 7.21, 60.91, 'A steep climb above the fjord.'],
      ['NOR', 'Geirangerfjord', 7.09, 62.1, 'We heard the waterfalls before we saw them.'],
    ],
  },
  {
    title: 'Three capitals',
    story: 'We let the Danube choose our route. Three countries by bicycle and only one puncture.',
    type: 'Cycling',
    start: '2024-05-16',
    days: 8,
    km: 318,
    cover: 2,
    via: [
      [
        [16.52, 48.15],
        [16.778, 48.14],
        [16.937, 48.14],
        [17.013, 48.12],
      ],
      [
        [17.24, 48.02],
        [17.437, 47.893],
        [17.639, 47.76],
        [18.125, 47.755],
        [18.74, 47.79],
        [18.99, 47.81],
        [19.1, 47.78],
        [19.068, 47.61],
      ],
    ],
    ascent: 810,
    elevations: [171, 182, 154, 158, 143, 130, 165, 204, 152, 116, 124, 104],
    stops: [
      ['AUT', 'Vienna', 16.37, 48.21, 'We left town with pastries in our bags.'],
      ['SVK', 'Bratislava', 17.11, 48.14, 'A new language on the street signs.'],
      ['HUN', 'Budapest', 19.05, 47.5, 'One last evening beside the Danube.'],
    ],
  },
  {
    title: 'The Amalfi coast',
    story: 'A summer of tiny beaches, lemon groves and the slow rhythm of the afternoon ferry.',
    type: 'Holiday',
    start: '2024-09-03',
    days: 7,
    km: 81,
    via: [
      [
        [14.235, 40.804],
        [14.248, 40.72],
        [14.29, 40.64],
        [14.32, 40.57],
        [14.392, 40.574],
        [14.452, 40.602],
      ],
      [
        [14.513, 40.605],
        [14.566, 40.606],
        [14.597, 40.618],
      ],
    ],
    cover: 1,
    favorite: true,
    stops: [
      ['ITA', 'Naples', 14.25, 40.85, 'The city ran all the way down to the water.'],
      ['ITA', 'Positano', 14.486, 40.628, 'We lost count of the steps to the beach.'],
      ['ITA', 'Amalfi', 14.603, 40.634, 'Sea air and the smell of lemon peel.'],
    ],
  },
  {
    title: 'Valleys of the Bernese Alps',
    story:
      'Back in Switzerland with lighter packs. We walked from waterfall to waterfall in the long June evenings.',
    type: 'Trekking',
    start: '2025-06-09',
    days: 6,
    km: 58,
    cover: 0,
    ascent: 2150,
    elevations: [802, 1160, 1670, 2061, 1720, 1034, 1260, 1560, 1120, 853, 566],
    stops: [
      ['CHE', 'Lauterbrunnen', 7.91, 46.59, 'Water hanging like a curtain over the valley.'],
      ['CHE', 'Grindelwald', 8.04, 46.625, 'Our boots dried on a sunny balcony.'],
      ['CHE', 'Interlaken', 7.86, 46.69, 'A last look back at the mountains.'],
    ],
  },
  {
    title: 'Dolomites at dawn',
    story:
      'We set out by headlamp. As the sun rose, the limestone towers slowly changed from blue to honey.',
    type: 'Mountains',
    start: '2025-09-12',
    days: 6,
    km: 48,
    cover: 1,
    via: [
      [
        [12.17, 46.552],
        [12.192, 46.557],
        [12.224, 46.584],
        [12.252, 46.581],
        [12.267, 46.585],
        [12.293, 46.61],
        [12.306, 46.61],
        [12.323, 46.617],
        [12.311, 46.625],
      ],
      [
        [12.286, 46.621],
        [12.253, 46.635],
        [12.233, 46.642],
        [12.211, 46.634],
        [12.196, 46.642],
        [12.165, 46.649],
        [12.14, 46.652],
        [12.112, 46.661],
        [12.092, 46.676],
      ],
    ],
    favorite: true,
    ascent: 2640,
    elevations: [
      1224, 1510, 1810, 1700, 1940, 2320, 2180, 2454, 2390, 2010, 1760, 2140, 1900, 1496,
    ],
    stops: [
      ['ITA', 'Cortina d’Ampezzo', 12.14, 46.54, 'A quiet afternoon before the climb.'],
      ['ITA', 'Tre Cime di Lavaredo', 12.3, 46.619, 'Three towers above a sea of scree.'],
      ['ITA', 'Lago di Braies', 12.085, 46.694, 'The stillness of the shore stayed with me.'],
    ],
  },
  {
    title: 'Letters from Como',
    story: 'We mailed postcards from each village. The slowest one made it home a month after us.',
    type: 'Holiday',
    start: '2026-04-11',
    days: 5,
    km: 32,
    cover: 0,
    stops: [
      ['ITA', 'Varenna', 9.284, 46.011, 'A narrow path between the gardens and the lake.'],
      ['ITA', 'Bellagio', 9.26, 45.987, 'Waiting for the ferry in the afternoon sun.'],
      ['ITA', 'Lake Como', 9.257, 46.016, 'Blue hills fading into each other.'],
    ],
  },
  {
    title: 'North of the Arctic Circle',
    story:
      'One week on the islands, chasing pockets of clear sky between fishing villages and granite peaks.',
    type: 'Road trip',
    start: '2026-08-18',
    days: 7,
    km: 38,
    cover: 1,
    favorite: true,
    stops: [
      ['NOR', 'Reinefjord', 13.12, 67.95, 'On the road between sea and sky.'],
      ['NOR', 'Reine', 13.09, 67.93, 'Tiny houses at the foot of the mountains.'],
      ['NOR', 'Hamnøy', 13.13, 67.945, 'The light lingered long after dinner.'],
    ],
  },
]
function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
}
function toTrip(chapter: Chapter, index: number): Trip {
  const { title, story, type, start, days, stops, km, ascent, elevations } = chapter
  const id = start
  const entries = stops.map(([code, name, lng, lat, note], i): JournalEntry => {
    const date = addDays(start, Math.round(((days - 1) * i) / (stops.length - 1)))
    const place = { id: name, name, country: country(code), position: [lng, lat] as Coordinates }
    const photoIndex = index * 3 + i
    const photo = {
      ...credits[photoIndex],
      ...sizes[photoIndex],
      focus: focusPoints[photoIndex],
      tripId: id,
      id: String(photoIndex),
      date,
      place,
      caption: note,
    }
    return { date, place, note, photo, photos: [photo] }
  })
  return {
    id,
    title,
    description: story,
    reflection: notes[index],
    artifact: artifact(index),
    startDate: start,
    endDate: addDays(start, days - 1),
    type,
    favorite: !!chapter.favorite,
    entries,
    cover: entries[chapter.cover].photo,
    route: {
      distance: km,
      points: entries.flatMap((e, i) => [e.place.position, ...(chapter.via?.[i] ?? [])]),
      ascent,
      elevations,
    },
  }
}
export interface JournalRepository {
  listTrips(): Promise<Trip[]>
}
export const journal: JournalRepository = {
  async listTrips() {
    return chapters.map(toTrip)
  },
}
