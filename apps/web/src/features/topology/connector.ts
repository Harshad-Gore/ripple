import type { Point } from './layout.ts'

// Leave the last 26 units for a solid horizontal shaft, the arrowhead and the gap to the card.
const approach = 26

export function curve(a: Point, b: Point, nodes: Point[]) {
  const x = a.x + 192, y = a.y + 34, end = b.x - approach, bottom = b.y + 34
  const blockers = nodes.filter(n => n.x > x && n.x + 192 < end)
  if (blockers.length) {
    const target = (y + bottom) / 2
    const lanes = [target, ...blockers.flatMap(n => [n.y - 14, n.y + 82])]
    const lane = lanes.filter(v => blockers.every(n => v < n.y - 9 || v > n.y + 77))
      .sort((p,q) => Math.abs(p - target) - Math.abs(q - target))[0]
    return 'M' + x + ' ' + y + ' C' + (x+48) + ' ' + y + ' ' + (x+24) + ' ' + lane + ' ' + (x+64) + ' ' + lane +
      ' H' + (end-64) + ' C' + (end-24) + ' ' + lane + ' ' + (end-48) + ' ' + bottom + ' ' + end + ' ' + bottom
  }
  if (x < end) {
    const mid = (x + end) / 2
    if (Math.abs(bottom - y) > end - x) {
      const radius = Math.min(14, mid - x)
      const turn = Math.sign(bottom - y) * radius
      return 'M' + x + ' ' + y + ' H' + (mid - radius) + ' Q' + mid + ' ' + y + ' ' + mid + ' ' + (y + turn) +
        ' V' + (bottom - turn) + ' Q' + mid + ' ' + bottom + ' ' + (mid + radius) + ' ' + bottom + ' H' + end
    }
    return 'M' + x + ' ' + y + ' C' + mid + ' ' + y + ' ' + mid + ' ' + bottom + ' ' + end + ' ' + bottom
  }
  const lane = Math.max(a.y, b.y) + 87
  return 'M' + x + ' ' + y + ' q24 0 24 24 V' + (lane - 12) + ' q0 12 -12 12 H' + (end - 12) +
    ' q-12 0 -12 -12 V' + (bottom + 18) + ' q0 -18 24 -18'
}

export function shaft(b: Point) {
  return 'M' + (b.x - approach) + ' ' + (b.y + 34) + ' H' + (b.x - 11)
}
