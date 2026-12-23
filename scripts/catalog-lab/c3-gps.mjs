import { connect } from '../../server/db.ts'
import { reversePlaces } from '../../server/catalog.ts'
import assert from 'node:assert/strict'
const db = connect(process.env.DATABASE_URL)
const coords = [
  [52.214, 21.035],
  [50.08978, 14.40009],
  [48.1421, 17.1],
  [49.18, 20.088],
  [0, 0],
  [90, 179.99],
  [-89.99, -179.99],
  [10.49, -66.84],
  [51.77, 19.47],
  [49.2, 20.07],
  [40.68925, -74.0445],
  [51.5195, -0.1269],
  [47.3744, 8.5481],
  [52.51627, 13.3777],
]
try {
  for (let j = 0; j < 5; j++) {
    const points = Array.from({ length: 100 }, (_, i) => {
      const [y, x] = coords[(i + j) % coords.length]
      return { id: String(i), latitude: y - Math.sign(y) * (i + j) * 0.0001, longitude: x }
    })
    const original = await reversePlaces(db, { points }, false)
    assert.deepEqual(await reversePlaces(db, { points }, true), original)
  }
  console.log('GPS 500 OK')
} finally {
  await db.$client.end()
}
