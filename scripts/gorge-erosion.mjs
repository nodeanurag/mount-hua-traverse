import { region } from '../src/geography.js'
import { clamp, smooth } from '../src/math.js'

export function erode(h) {
  const { size } = region
  // Route a unit of rain down the steepest neighbour in descending height order.
  const heads = new Int32Array(10000).fill(-1)
  const next = new Int32Array(h.length)
  const drainage = new Uint8Array(h.length)
  const flow = new Float32Array(h.length).fill(1)
  for (let k = size + 1; k < h.length - size - 1; k++) {
    if (k % size === 0 || k % size === size - 1) continue
    const bin = clamp(Math.floor(h[k] * 4), 0, heads.length - 1)
    next[k] = heads[bin]
    heads[bin] = k
  }
  const neighbours = [-size, -1, 1, size, -size - 1, -size + 1, size - 1, size + 1]
  for (let b = heads.length - 1; b >= 0; b--) {
    for (let k = heads[b]; k >= 0; k = next[k]) {
      let low = k, slope = 0
      for (let i = 0; i < 8; i++) {
        const n = k + neighbours[i]
        const drop = (h[k] - h[n]) * (i < 4 ? 1 : Math.SQRT1_2)
        if (drop > slope) { slope = drop; low = n }
      }
      if (low === k) continue
      flow[low] += flow[k] * 0.988
      const wet = clamp(Math.log(flow[k]) / 5)
      drainage[k] = 255 * wet
      const talus = Math.max(0, slope - 1.6) * 0.033
      const cut = wet * smooth(0.9, 12, slope) * 2.8 + talus
      h[k] -= cut
      h[low] += cut * 0.47
    }
  }
  return drainage
}
