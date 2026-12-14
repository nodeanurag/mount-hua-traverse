export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function hash(x, y) {
  let v = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)
  v = Math.imul(v ^ (v >>> 16), 2246822507)
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296
}

export function noise(x, y, period = 65536) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  const mask = period - 1
  return mix(
    mix(hash(i & mask, j & mask), hash((i + 1) & mask, j & mask), u),
    mix(hash(i & mask, (j + 1) & mask), hash((i + 1) & mask, (j + 1) & mask), u), v)
}
