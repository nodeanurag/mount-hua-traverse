import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { region } from '../src/geography.js'
import { clamp } from '../src/math.js'
import { massif } from './granite-massif.mjs'
import { erode } from './gorge-erosion.mjs'
import { illuminate } from './slope-light.mjs'
import { surface, fractures } from './granite-surface.mjs'

const dir = 'public/generated'
await mkdir(dir, { recursive: true })
const digest = data => createHash('sha256').update(data).digest('hex')

async function save(name, bytes) {
  const file = `${dir}/${name}`
  const temp = `${file}.${process.pid}.tmp`
  await writeFile(temp, bytes)
  await rename(temp, file)
}

async function bake(stamp, files, generate) {
  const inputs = ['scripts/bake.mjs', 'src/math.js', 'src/geography.js', ...files]
  const signature = digest(Buffer.concat(await Promise.all(inputs.map(file => readFile(file)))))
  const record = await readFile(`${dir}/${stamp}`, 'utf8').then(JSON.parse).catch(() => null)
  if (record?.signature === signature) {
    const valid = await Promise.all(Object.entries(record.hashes).map(async ([name, hash]) => {
      const bytes = await readFile(`${dir}/${name}`).catch(() => null)
      return bytes && digest(bytes) === hash
    }))
    if (valid.every(Boolean)) {
      console.log(`${stamp} ${signature.slice(0, 12)} cached`)
      return
    }
  }
  console.time(stamp)
  const hashes = {}
  for (const [key, array] of Object.entries(generate())) {
    const name = `${key}.bin.gz`
    const bytes = gzipSync(array, { level: 5 })
    hashes[name] = digest(bytes)
    await save(name, bytes)
    console.log(`${name}  ${(bytes.length / 1048576).toFixed(2)} MiB`)
  }
  await save(stamp, JSON.stringify({ signature, hashes }))
  console.timeEnd(stamp)
}

await bake('stamp', ['scripts/granite-massif.mjs', 'scripts/gorge-erosion.mjs', 'scripts/slope-light.mjs'], () => {
  const h = massif()
  const drainage = erode(h)
  const light = illuminate(h, drainage)
  const relief = Uint16Array.from(h, y => Math.round(65535 * clamp((y - region.base) / region.range)))
  return { relief, 'light-drainage': light }
})
await bake('gravel-stamp', ['scripts/granite-surface.mjs'], () => ({ ...surface(), 'rock-sections': fractures() }))
