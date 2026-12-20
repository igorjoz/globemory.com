import { expect, it } from 'vitest'
import { placeHint } from './hint'

const map = { width: 534, height: 578 }
const name = { width: 56, height: 32 }
const card = { width: 250, height: 290 }

it('keeps a short country name beside the cursor until the map edge', () => {
  expect(placeHint({ x: 321, y: 434 }, name, map)).toEqual({ x: 336, y: 446 })
  expect(placeHint({ x: 457, y: 434 }, name, map)).toEqual({ x: 472, y: 446 })
})
it('puts the label directly left of the cursor when the right side is full', () => {
  expect(placeHint({ x: 518, y: 434 }, name, map)).toEqual({ x: 447, y: 446 })
  expect(placeHint({ x: 400, y: 100 }, card, map)).toEqual({ x: 135, y: 112 })
})
it('keeps labels inside the bottom edge and on maps narrower than the card', () => {
  expect(placeHint({ x: 100, y: 570 }, name, map)).toEqual({ x: 115, y: 540 })
  expect(placeHint({ x: 100, y: 500 }, card, map)).toEqual({ x: 115, y: 282 })
  expect(placeHint({ x: 90, y: 20 }, card, { width: 300, height: 400 }).x).toBe(44)
  expect(placeHint({ x: 210, y: 20 }, card, { width: 300, height: 400 }).x).toBe(6)
})
