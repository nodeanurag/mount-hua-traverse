import { corridorHalfWidth, end, grade, surfaceSize, trail, volumeSize } from '../src/geography.js'
import { clamp, noise, random, smooth } from '../src/math.js'

export function surface() {
  const size = surfaceSize
  const pixels = new Uint8Array(size * size * 4)
  const rng = random(745)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size, k = 4 * (j * size + i)
      let mass = 0, stripe = 0
      for (let n = 4; n <= 256; n *= 2) {
        mass += (noise(u * n, v * n, n) - 0.5) / Math.sqrt(n)
        stripe += (noise(u * n * 4, v * n, n) - 0.5) / Math.sqrt(n)
      }
      const grain = rng()
      pixels[k] = clamp(0.45 + mass + grain * 0.12) * 255
      pixels[k + 1] = clamp(0.5 + stripe) * 255
      pixels[k + 2] = grain * 255
      pixels[k + 3] = 255 * smooth(0.04, 0.25, mass + stripe * 0.55)
    }
  }
  // Surface noise lives in RG. Reserve the first two BA rows for the route LUT.
  const field = new Uint8Array(pixels)
  for (let i = 0; i < size; i++) {
    const s = i / (size - 1) * end, p = trail(s)
    field[i * 4 + 2] = (p.x + 512) * 255 / 1024
    field[i * 4 + 3] = p.z * 255 / 1800
    field[(size + i) * 4 + 2] = corridorHalfWidth(s) * 64
    field[(size + i) * 4 + 3] = Math.abs(grade(s + 1) - grade(s)) > 0.05 ? 255 : 0
  }
  return { mineral: pixels, noise: field }
}

export function fractures() {
  const size = volumeSize
  const data = new Uint8Array(size ** 3)
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const warp = noise((x + z) / 8, y / 16, 4) * 0.65 + noise(z / 4, x / 4, 16) * 0.13
        const planes = [5 * x + y - 2 * z, 3 * z + x - y, 4 * y + z]
        let joint = 1
        for (const plane of planes) {
          const phase = plane / size + warp
          joint = Math.min(joint, Math.abs(phase - Math.round(phase)))
        }
        data[(z * size + y) * size + x] = 255 * clamp(joint * 4.5)
      }
    }
  }
  return data
}
