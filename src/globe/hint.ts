interface Size {
  width: number
  height: number
}
const gap = 15
const edge = 6
const clamp = (value: number, max: number) => Math.max(edge, Math.min(value, max - edge))

// Keeps a label of any size next to the cursor, switching sides only when it would not fit.
export function placeHint(cursor: { x: number; y: number }, label: Size, map: Size) {
  const right = cursor.x + gap
  const left = cursor.x - gap - label.width
  const fits = right + label.width <= map.width - edge
  // With no room on either side, use the wider one.
  const x = fits || (left < edge && cursor.x < map.width / 2) ? right : left
  return {
    x: clamp(x, map.width - label.width),
    y: clamp(cursor.y + 12, map.height - label.height),
  }
}
