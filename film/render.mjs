import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { duration, fps, takes, takeSeconds } from './flight-path.js'
import { soundtrack } from './sound.mjs'

const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg'
const ffprobe = process.env.FFPROBE_PATH || 'ffprobe'
const chrome = process.env.CHROME_PATH
const id = process.argv[2]
const scout = id === '--scout'
const take = takes.find(t => t.id === id)
if (id && !take && !scout) throw new Error(`Unknown take. Choose ${takes.map(t => t.id).join(', ')}`)
const out = resolve('film/output')
const name = take?.id ?? 'mount-hua-traverse'
const seconds = take ? takeSeconds : duration
const start = take?.start ?? 0
const file = (name,ext) => `${out}/${name}.${ext}`
const temp = (name,ext) => file(`${name}.${process.pid}.partial`,ext)
const args = ['-nostdin','-hide_banner','-loglevel','error','-y']

function verify(path,length) {
  const {streams} = JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-of','json',path]))
  const video = streams.find(t => t.codec_type === 'video'), audio = streams.find(t => t.codec_type === 'audio')
  if (video?.width !== 1920 || video.height !== 1080 || video.avg_frame_rate !== '30/1' ||
      Number(video.nb_frames) !== length*fps || audio?.sample_rate !== '48000' || audio.channels !== 2 ||
      Math.abs(Number(audio.duration)-length)>.05) throw new Error(`Unexpected media streams in ${path}`)
  console.log(`Verified ${video.nb_frames} frames, 1080p30, stereo ${audio.sample_rate} Hz`)
}

async function encode(page,errors) {
  const target = scout ? temp('scout','jpg') : temp(name,'mp4')
  const audio = temp(name,'wav')
  if (!scout) await writeFile(audio,soundtrack(start,seconds))
  const frames = scout ? takes.flatMap(t => [.6,3.2,6.2,9.4].map(s => Math.round((s+t.start)*fps))) :
    Array.from({length: seconds*fps},(_,i) => start*fps+i)
  const output = scout ? ['-vf','tile=4x5:padding=4:margin=4:color=0x17131c','-frames:v','1','-q:v','2',target] :
    ['-i',audio,'-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-g',String(fps),'-sc_threshold','0',
      '-c:a','aac','-b:a','256k','-movflags','+faststart',target]
  const child = spawn(ffmpeg,[...args,'-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',...output],
    { stdio: ['pipe','ignore','inherit'] })
  let failure
  child.stdin.on('error', error => { failure = error })
  const done = once(child,'close').catch(error => { failure = error })
  try {
    for (const [i,frame] of frames.entries()) {
      if (failure || child.exitCode !== null) throw failure ?? new Error(`FFmpeg stopped at frame ${frame}`)
      const bytes = await page.evaluate(f => window.renderFrame(f),frame)
      if (errors.length) throw new Error(errors.join('\n'))
      if (!bytes) throw new Error(`Chrome returned an empty frame at ${frame}`)
      if (!child.stdin.write(Buffer.from(bytes,'base64'))) await Promise.race([once(child.stdin,'drain'),done])
      if ((i+1)%60 === 0) console.log(`${i+1}/${frames.length} frames`)
    }
    child.stdin.end()
    const [code] = await done ?? []
    if (failure || code !== 0) throw failure ?? new Error(`FFmpeg exited ${code}`)
    const stats = await page.evaluate(() => window.diagnostic())
    if (stats.glError || stats.samplers.length > 16) throw new Error(JSON.stringify(stats))
    console.log(`WebGL error ${stats.glError}, ${stats.samplers.length} granite samplers`)
    if (!scout) {
      verify(target,seconds)
      await rename(audio,file(name,'wav'))
    }
    const dest = scout ? file('scout','jpg') : file(name,'mp4')
    await rename(target,dest)
    console.log(dest)
  } finally {
    if (child.exitCode === null) child.kill()
    await done
    await Promise.all([target,audio].map(path => rm(path,{force:true})))
  }
}

async function splitTakes() {
  let channels
  for (const shot of takes) {
    const dest = temp(shot.id,'mp4')
    const wav = file(shot.id,'wav')
    const wavTemp = temp(shot.id,'wav')
    try {
      execFileSync(ffmpeg,[...args,'-ss',String(shot.start),'-i',file(name,'mp4'),'-ss',String(shot.start),'-i',file(name,'wav'),
        '-map','0:v:0','-map','1:a:0','-t',String(takeSeconds),'-frames:v',String(takeSeconds*fps),
        '-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',dest])
      verify(dest,takeSeconds)
      if (await access(wav).then(() => true, () => false)) {
        channels ??= (await import('./score.js')).score()
        await writeFile(wavTemp,soundtrack(shot.start,takeSeconds,channels))
        await rename(wavTemp,wav)
      }
      await rename(dest,file(shot.id,'mp4'))
      console.log(shot.id)
    } finally { await Promise.all([dest,wavTemp].map(path => rm(path,{force:true}))) }
  }
}

await mkdir(out,{recursive:true})
for (const tool of [ffmpeg,ffprobe]) execFileSync(tool,['-version'],{stdio:'ignore'})
const server = await createServer({ logLevel:'error', server:{host:'127.0.0.1',port:0,hmr:false}, optimizeDeps:{noDiscovery:true} })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ ...(chrome ? { executablePath:chrome } : { channel:'chrome' }), args:['--enable-gpu'] })
  const viewport = scout ? {width:480,height:270} : {width:1920,height:1080}
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror',error => errors.push(error.message))
  page.on('console',msg => {
    if (['error','warning'].includes(msg.type())) {
      console.error(msg.text())
      if (msg.type() === 'error' || /WebGL|shader/i.test(msg.text())) errors.push(msg.text())
    }
  })
  await page.goto(`${server.resolvedUrls.local[0]}film/flight.html?capture`)
  await page.waitForFunction(() => !!window.renderFrame,null,{timeout:90000})
  await encode(page,errors)
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser?.close()
  await server.close()
}
if (!id) await splitTakes()
