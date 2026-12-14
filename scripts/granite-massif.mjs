import { axis, chess, corridorHalfWidth, end, grade, peaks, plankWeight, point, region, trail } from '../src/geography.js'
import { clamp, mix, noise, random, smooth } from '../src/math.js'

const { size, middle, originZ } = region
const coordinates = Float32Array.from({ length: size }, (_, i) => axis(i))

function ridges(x, z) {
  let sum = 0, weight = 0.56, previous = 1
  for (let i = 0; i < 5; i++) {
    const spine = 1 - Math.abs(2 * noise(x, z) - 1)
    sum += weight * spine * previous
    previous = 0.55 + 0.45 * spine
    weight *= 0.52
    const next = x * 1.82 - z * 0.93
    z = z * 1.82 + x * 0.93
    x = next
  }
  return sum
}

// Elliptical granite bosses with a shallow crown, steep joint faces and a scree apron.
function dome(heights, [cx, summit, cz], w, d, tilt = 0) {
  for (let j = 0; j < size; j++) {
    const dz = coordinates[j] + originZ - cz
    if (Math.abs(dz) > 2 * d) continue
    for (let i = 0; i < size; i++) {
      const dx = coordinates[i] - cx + tilt * dz
      if (Math.abs(dx) > 2 * w) continue
      const r = Math.sqrt((dx / w) ** 2 + (dz / d) ** 2)
      if (r > 1.68) continue
      const x = dx / w, z = dz / d
      const joints = ridges(2.2 * x + cx, z * 1.8 + cz) - 0.56
      const u = Math.max(0, r - joints * 0.21 * smooth(0.05, 0.6, r))
      const shell = 0.5 + 0.5 * Math.cos(36 * u + joints * 1.8)
      const cliff = smooth(0.70, 1.14, u)
      const scar = Math.max(0, 1 - Math.abs(x - 0.28 * z - 0.18) * 38)
      const h = summit - 96 * u ** 2 - 565 * cliff - 200 * smooth(1.1, 1.7, u)
        + (joints * 62 - shell ** 3 * 6 - scar * 38) * smooth(0.09, 0.78, r)
      const k = j * size + i
      heights[k] = Math.max(heights[k], h)
    }
  }
}

function shapeRoute(heights) {
  const distance = new Float32Array(heights.length).fill(128)
  const stations = new Float32Array(heights.length)
  const side = new Int8Array(heights.length)
  for (let s = -85; s <= end; s += 1) {
    const p = trail(s)
    const x0 = middle + p.x / 2, z0 = middle + (p.z - originZ) / 2
    for (let j = Math.floor(z0) - 64; j <= z0 + 64; j++) {
      const dz = 2 * (j - z0)
      for (let i = Math.floor(x0) - 64; i <= x0 + 64; i++) {
        const dx = 2 * (i - x0), k = j * size + i
        const r2 = dx * dx + dz * dz
        if (r2 >= distance[k] ** 2) continue
        distance[k] = Math.sqrt(r2)
        stations[k] = s + clamp(dx * p.dx + dz * p.dz, -0.5, 0.5)
        side[k] = Math.sign(-dx * p.dz + dz * p.dx)
      }
    }
  }
  for (let k = 0; k < heights.length; k++) {
    const r = distance[k]
    if (r >= 128) continue
    const s = stations[k], y = grade(s), plank = plankWeight(s)
    const rock = noise(s / 25, r / 8) + 0.32 * noise(s / 6, r / 3)
    const shoulder = 9 + 10 * rock + 27 * (1 - smooth(0, 170, s))
    const ridge = y - 1 - (r / shoulder) ** 1.52 * 60 - 340 * smooth(shoulder, 114, r)
    const shelf = corridorHalfWidth(s) + 3
    const clearance = y - 0.52 - 0.12 * r - 2 * smooth(shelf, shelf + 5, r)
    const crest = Math.min(y - 0.4 + 0.7 * Math.max(0,r-15), Math.max(heights[k],ridge))
    let h = mix(clearance, crest, smooth(shelf, 14, r))
    if (s < 170 || (s > 1725 && s < 1860)) {
      const exposure = s < 170 ? 1 - smooth(65,170,s) : smooth(1725,1772,s) * (1-smooth(1808,1860,s))
      const limit = y - 0.9 - Math.max(0,r-6)**1.5 * 1.6
      h = mix(h, Math.min(h,limit), exposure * smooth(5,11,r))
    }
    if (plank > 0) {
      const wall = y + 70 + rock * 58 - 65 * smooth(30, 110, r)
      const drop = y - 390 - 190 * smooth(10, 120, r) + rock * 53
      const ledge = mix(drop, wall, smooth(1.5, 7, side[k] * r))
      h = mix(h, ledge, plank * (1 - smooth(74, 127, r)))
    }
    heights[k] = mix(h, heights[k], smooth(112, 128, r))
  }
}

export function massif() {
  const heights = new Float32Array(size * size)
  const rng = random(1678)
  for (let j = 0; j < size; j++) {
    const z = coordinates[j] + originZ
    for (let i = 0; i < size; i++) {
      const x = coordinates[i]
      const far = smooth(1000, 3500, Math.hypot(x, z - originZ))
      const q = ridges(x / 600, z / 770)
      heights[j * size + i] = 380 + 875 * q + far * (1550 * ridges(x / 1400, z / 920) - 130)
    }
  }
  for (let a = 0; a < 48; a++) {
    const r = 1300 + rng() * 2300
    dome(heights, [Math.cos(a) * r, 1350 + rng() * 690, originZ + Math.sin(a) * r],
      105 + rng() * 360, 115 + rng() * 350, rng() - 0.5)
  }
  const bosses = [
    [point(peaks.north), 58, 84], [point(peaks.central), 121, 163],
    [point(peaks.east), 83, 125, -0.24], [point(peaks.south), 162, 205],
    [point(peaks.west), 92, 139, 0.26], [chess, 32, 39],
    [[-473, 2058, 1460], 62, 112, 0.35], [[-446, 2010, 1333], 50, 87, -0.5],
    [[-334, 2043, 1442], 51, 123, -0.15], [[-540, 1920, 1494], 49, 84],
    [[-317, 1940, 930], 133, 222, -0.46], [[-240, 1898, 747], 72, 132, 0.23],
    [[-196, 1812, 650], 47, 121], [[-489, 1874, 809], 94, 165, -0.32],
    [[-730, 1840, 572], 172, 210], [[-376, 1736, 496], 111, 177, 0.28],
    [[-234, 1692, 355], 64, 91], [[-158, 1620, 300], 36, 52],
    [[132, 1770, 548], 68, 131, 0.23], [[192, 1840, 615], 61, 94],
    [[290, 1825, 794], 102, 164], [[381, 1810, 861], 71, 98],
    [[595, 1594, 512], 81, 157], [[891, 1730, 764], 147, 190, -0.15],
    [[662, 1872, 1173], 89, 136], [[215, 1987, 1109], 113, 157, 0.28],
    [[-154, 1970, 1115], 132, 204], [[-83, 2002, 1304], 132, 98],
    [[-34, 1520, -89], 22, 63], [[28, 1573, -56], 17, 48]
  ]
  for (const boss of bosses) dome(heights, ...boss)
  shapeRoute(heights)
  return heights
}
