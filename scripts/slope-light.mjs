import { axis, region, sunrise } from '../src/geography.js'
import { clamp, smooth } from '../src/math.js'

export function illuminate(h, drainage) {
  const { size } = region
  const grid = Float32Array.from({ length: size }, (_, i) => axis(i))
  const light = new Uint8Array(h.length * 4)
  const horizons = new Float32Array(h.length)
  // Sweep from the east. Each cell inherits the shadow horizon of the next column.
  for (let i = size - 1; i >= 0; i--) {
    const run = grid[i + 1] - grid[i]
    for (let j = 0; j < size; j++) {
      const k = j * size + i, y = h[k]
      let shadow = y - 1
      if (i < size - 1 && j < size - 1) {
        const offset = run * sunrise[2] / sunrise[0] / (grid[j + 1] - grid[j])
        const a = Math.min(size - 1 - j, Math.round(offset))
        // Fractional slope error diffusion keeps the ray parallel to the sun.
        const jump = offset < 1 ? Math.round(i * offset) - Math.round((i - 1) * offset) : a
        shadow = horizons[k + 1 + jump * size] - run * sunrise[1] / sunrise[0]
      }
      horizons[k] = Math.max(y, shadow)
      let occlusion = 0
      for (const n of [3, 16, 64]) {
        const samples = [h[k - n], h[k + n], h[k - size * n], h[k + size * n]]
        for (const neighbour of samples) occlusion += clamp(((neighbour ?? y) - y) / (n * 4))
      }
      const slope = Math.abs((h[k + 1] ?? y) - y) + Math.abs((h[k + size] ?? y) - y)
      light[4 * k] = 255 * smooth(-3, 0.4, y - shadow)
      light[4 * k + 1] = 255 * (1 - occlusion / 12)
      light[4 * k + 2] = drainage[k]
      light[4 * k + 3] = 255 * (1 - smooth(1.1, 6, slope)) * smooth(1000, 1460, y)
    }
  }
  return light
}
