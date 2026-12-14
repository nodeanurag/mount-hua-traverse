import { clamp } from './math.js'
import { end, grade, corridorHalfWidth, point } from './geography.js'

export function canEnter(s, offset, from) {
  return s >= 0 && s <= end && Math.abs(offset) <= corridorHalfWidth(s) &&
    Math.abs(grade(s, true) - grade(from, true)) <= 0.38
}

export function move(s, offset, along, across) {
  // Subdivide brisk movement and slow frames so no stair lip is skipped.
  const count = Math.max(1, Math.ceil(Math.abs(along) / 0.25))
  for (let i = 0; i < count; i++) {
    const next = clamp(s + along / count, 0, end)
    const limit = corridorHalfWidth(next)
    const side = clamp(offset + across / count, -limit, limit)
    if (!canEnter(next, side, s)) break
    s = next
    offset = side
  }
  return { s, offset }
}

export function walkableSection(start = 0, finish = end) {
  if (!Number.isFinite(start + finish) || Math.min(start, finish) < 0 || Math.max(start, finish) > end) {
    throw new RangeError(`Stations must be within 0–${end}`)
  }
  let blocked = 0, maxStep = 0, steps = 0
  const direction = Math.sign(finish - start)
  for (let s = start; s !== finish;) {
    const delta = direction * Math.min(0.25, Math.abs(finish - s))
    const next = s + delta
    if (move(s, 0, delta, 0).s !== next || !point(next).every(Number.isFinite)) blocked++
    maxStep = Math.max(maxStep, Math.abs(grade(next, true) - grade(s, true)))
    s = next
    steps++
  }
  return { start, finish, steps, blocked, maxStep: +maxStep.toFixed(4) }
}
