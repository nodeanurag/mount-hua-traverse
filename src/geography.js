import { clamp, mix, smooth } from './math.js'

// Metres east, elevation above sea level, metres south. Station follows the curved ridge.
export const end = 3200
export const plankStart = 2040, plankEnd = 2220
export const gateStation = 2357
export const chess = [551, 2065, 1422]
export const chessPlacement = { position: chess, yaw: 0.32, scale: 1.8 }
export const sunrise = [0.814, 0.196, 0.581]
export const region = { size: 2049, middle: 1024, originZ: 850, base: 100, range: 2300 }
export const surfaceSize = 512, volumeSize = 64

// Keep two metres per sample across the peaks, then stretch the outer rings to 20 km.
export function axis(i) {
  const u = Math.abs(i - region.middle)
  return Math.sign(i - region.middle) * (2 * u + 7952 * (Math.max(0, u - 640) / 384) ** 2)
}

// [station, east, south] and [station, elevation] are independent so a flight can
// finish on a level landing without kinking the horizontal curve.
const turns = [
  [-85, -17, -78], [-16, -6, -15], [0, 0, 0], [11, 4.1, 10.2], [26, 7, 24.9],
  [53, 3, 51], [110, -17, 104], [210, 6, 195], [325, 45, 293], [425, 40, 387],
  [570, -19, 512], [685, -49, 615], [825, -31, 746], [940, -53, 850],
  [1090, -44, 987], [1200, -22, 1085], [1300, 0, 1176], [1400, 79, 1233],
  [1530, 204, 1234], [1685, 344, 1281], [1780, 406, 1344], [1870, 390, 1429],
  [1985, 326, 1522], [2040, 288, 1558], [2100, 228, 1558], [2220, 108, 1558],
  [2310, 24, 1577], [2450, -101, 1614], [2575, -219, 1584], [2710, -331, 1517],
  [2830, -391, 1418], [2900, -359, 1359], [3040, -191, 1252], [3130, -85, 1188],
  [3172, -30, 1164], [3191, -7, 1168], [3200, 0, 1176]
]
export const grades = [
  [-85, 1579], [-8, 1615], [7, 1615], [14, 1616.62], [21, 1616.62], [30, 1619.5],
  [45, 1619.5], [112, 1597], [132, 1597], [212, 1628], [260, 1633], [361, 1682],
  [400, 1682], [562, 1757], [580, 1757], [686, 1804], [711, 1804], [835, 1860],
  [921, 1883], [1042, 1942], [1084, 1948], [1202, 2003], [1286, 2042], [1314, 2042],
  [1414, 2016], [1480, 2016], [1612, 2060], [1664, 2060], [1760, 2100], [1796, 2100],
  [1905, 2056], [1952, 2056], [2025, 2032], [2231, 2032], [2351, 2097], [2364, 2097],
  [2472, 2155], [2505, 2155], [2630, 2096], [2690, 2078], [2750, 2061], [2810, 2082],
  [2850, 2082], [2988, 2030], [3050, 2030], [3140, 2042], [3200, 2042]
]
export const landmarks = [
  [0, 'North Peak', '北峰', 'Beifeng'], [215, 'Black Dragon Ridge', '苍龙岭', 'Canglong Ling'],
  [1210, 'Central Peak', '中峰', 'Zhongfeng'], [1570, 'East Peak', '东峰', 'Dongfeng'],
  [2025, 'Plank Walk', '长空栈道', 'Changkong Zhandao'], [2315, 'South Peak', '南峰', 'Nanfeng'],
  [2680, 'West Peak', '西峰', 'Xifeng'], [3090, 'Central Saddle', '中峰', 'Zhongfeng']
]
export const peaks = { north: 0, central: 1300, east: 1780, south: 2487, west: 2830 }

function tangent(i, k) {
  // Share the junction tangent with the return trail to avoid a camera turn at the seam.
  if (turns[i][0] === end) return tangent(turns.findIndex(p => p[0] === peaks.central), k)
  const a = turns[Math.max(i - 1, 0)], b = turns[Math.min(i + 1, turns.length - 1)]
  if (k === 2 && [plankStart, plankEnd].includes(turns[i][0])) return 0
  return (b[k] - a[k]) / (b[0] - a[0])
}

export function trail(s) {
  const i = Math.max(0, turns.findLastIndex(p => p[0] <= s && p[0] < end))
  const a = turns[i], b = turns[i + 1], length = b[0] - a[0]
  const t = (s - a[0]) / length
  function coord(k) {
    const m = tangent(i, k) * length, n = tangent(i + 1, k) * length
    const delta = b[k] - a[k]
    const c = 3 * delta - 2 * m - n, d = m + n - 2 * delta
    return [a[k] + t * (m + t * (c + t * d)), m + t * (2 * c + t * 3 * d)]
  }
  const [x, vx] = coord(1), [z, vz] = coord(2)
  const speed = Math.hypot(vx, vz)
  return { x, z, dx: vx / speed, dz: vz / speed, speed: speed / length }
}

export function point(s, lateral = 0, height = 0) {
  const p = trail(s)
  return [p.x - p.dz * lateral, grade(s) + height, p.z + p.dx * lateral]
}

export const flights = grades.slice(1).map(([to, top], i) => {
  const [from, bottom] = grades[i]
  const count = Math.max(1, Math.round(Math.abs(top - bottom) / 0.18))
  return { from, to, bottom, top, count, run: (to - from) / count, rise: (top - bottom) / count }
})

export function grade(s, stepped = false) {
  const f = flights.find(f => s <= f.to) ?? flights.at(-1)
  const t = clamp((s - f.from) / (f.to - f.from))
  return stepped ? f.bottom + Math.round(f.count * t) * f.rise : mix(f.bottom, f.top, t)
}

export function plankWeight(s) {
  return smooth(2030, plankStart, s) * (1 - smooth(plankEnd, 2230, s))
}

export function corridorHalfWidth(s) {
  const terrace = 1 - smooth(2, 10, Math.abs(s))
  const pass = smooth(1150, 1280, s) * (1 - smooth(1960, 2030, s)) + smooth(2360, 2480, s)
  const ridge = 1.4 + 0.56 * (1 - smooth(35, 165, s)) + 0.45 * pass
  return mix(ridge + terrace * 1.16, 0.55, plankWeight(s))
}
