// Pipe MVT records to build-topography.py without retaining all encoded tiles.
import fs from 'node:fs'
import { once } from 'node:events'
import geojsonvt from 'geojson-vt'
import vtpbf from 'vt-pbf'
const read = (name) => JSON.parse(fs.readFileSync('.cache/terrain/data/' + name + '.json', 'utf8'))
function water(name) {
  return read(name)
    .features.filter((f) => !/centerline/i.test(f.properties.featurecla))
    .map(({ geometry, properties }) => ({
      type: 'Feature',
      geometry,
      properties: { rank: properties.scalerank ?? 10 },
    }))
}
const extent = 8192
function index(features) {
  return new geojsonvt(
    { type: 'FeatureCollection', features },
    { extent, buffer: 128, maxZoom: 7, tolerance: 3 },
  )
}
const layers = {
  land: index(read('land')),
  lakes: index(
    ['ocean', 'lakes', 'lakes_europe', 'lakes_north_america', 'lakes_australia'].flatMap(water),
  ),
  rivers: index(
    [
      'rivers_lake_centerlines',
      'rivers_europe',
      'rivers_north_america',
      'rivers_australia',
    ].flatMap(water),
  ),
}
for (let z = 4; z <= 7; z++) {
  for (let x = 0; x < 2 ** z; x++)
    for (let y = 0; y < 2 ** z; y++) {
      const data = {}
      for (const [name, source] of Object.entries(layers)) {
        const tile = source.getTile(z, x, y)
        if (tile?.features.length) data[name] = tile
      }
      if (!Object.keys(data).length) continue
      const bytes = vtpbf.fromGeojsonVt(data, { version: 2, extent })
      if (!process.stdout.write([z, x, y, Buffer.from(bytes).toString('hex')].join(' ') + '\n'))
        await once(process.stdout, 'drain')
    }
  console.error('Encoded z' + z)
}
