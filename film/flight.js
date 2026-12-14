import { inject } from '@vercel/analytics'
import { expedition } from '../src/expedition-scene.js'
import { playBuffer, sampleRate } from '../src/audio.js'
import { duration, fly, fps, takes } from './flight-path.js'
import { score } from './score.js'

const $ = selector => document.querySelector(selector)
const canvas = $('canvas')
const capture = new URLSearchParams(location.search).has('capture')

function player(world) {
  const play = $('#play'), seek = $('input'), select = $('select'), sound = $('#sound')
  const altarView = location.hash === '#altar'
  let seconds = altarView ? takes.find(t => t.id === 'east-sunrise').start + 9.4 : 0
  let start = performance.now(), playing = !altarView
  let audio, source, mix, enabled = false
  seek.max = duration-1/fps
  for (const [i,take] of takes.entries()) select.add(new Option(`${i+1}  ·  ${take.name}`,take.start))
  const resize = () => {
    const width = Math.min(1920,Math.round(canvas.clientWidth*devicePixelRatio))
    world.resize(width,Math.round(width*9/16))
    draw()
  }
  const clock = t => `0:${String(Math.floor(t)).padStart(2,'0')}`
  function draw() {
    const take = fly(world,seconds)
    select.value = take.start
    seek.value = seconds
    $('#clock').textContent = `${clock(seconds)} / ${clock(duration)}`
  }
  function sync() {
    source?.stop()
    source = null
    start = performance.now()-seconds*1000
    if (enabled && playing) source = playBuffer(audio,mix,seconds)
    play.textContent = playing ? 'Ⅱ' : '▶'
    play.setAttribute('aria-label',playing?'Pause':'Play')
    sound.textContent = enabled ? 'Sound on' : 'Sound off'
    sound.setAttribute('aria-pressed',String(enabled))
    draw()
  }
  function toggle() { playing = !playing; sync() }
  canvas.onclick = play.onclick = toggle
  sound.onclick = () => {
    audio ??= new AudioContext({ sampleRate })
    audio.resume()
    mix ??= score()
    enabled = !enabled
    sync()
  }
  select.onchange = () => { seconds = Number(select.value); sync() }
  seek.oninput = () => { seconds = Number(seek.value); sync() }
  addEventListener('keydown',e => {
    if (e.code === 'KeyM' && !e.repeat) sound.click()
    if (e.code === 'Space' && !e.target.matches('button,select')) { e.preventDefault(); toggle() }
  })
  addEventListener('resize',resize)
  resize()
  sync()
  function tick(now) {
    if (playing) {
      seconds = Math.max(0,(now-start)/1000)
      if (seconds >= duration) { seconds %= duration; sync() }
      else draw()
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  $('main').hidden = false
}

async function start() {
  if (!capture && (!import.meta.env.PROD || !['localhost', '127.0.0.1'].includes(location.hostname))) {
    inject()
  }
  const world = await expedition(canvas)
  if (capture) {
    world.resize(innerWidth,innerHeight)
    const combined = document.createElement('canvas')
    combined.width = innerWidth
    combined.height = innerHeight
    const shutter = combined.getContext('2d',{alpha:false})
    window.renderFrame = frame => {
      // Two subframes across a 180-degree shutter, both within the current take.
      fly(world,frame/fps)
      shutter.globalAlpha = 1
      shutter.drawImage(canvas,0,0)
      fly(world,(frame+.5)/fps)
      shutter.globalAlpha = .5
      shutter.drawImage(canvas,0,0)
      return combined.toDataURL('image/jpeg',.975).split(',')[1]
    }
    window.diagnostic = world.diagnostic
  } else player(world)
  $('#loading').hidden = true
}
start().catch(error => {
  $('#loading').textContent = error.message
  console.error(error)
})
