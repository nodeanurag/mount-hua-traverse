import { random, smooth } from './math.js'

export const sampleRate = 48000
const tau = Math.PI*2
const bell = [[1,.85,4.8],[1.004,.44,4.2],[2.02,.32,3.4],[2.71,.19,2.7],[4.17,.16,1.8],[6.82,.08,.62]]
const chime = [[1,1,1.62],[2.01,.34,.81],[3.03,.13,.4]]

// Use identical stereo buffers for the Web Audio sources and the offline mix.
export function sound(kind, seed, pitch = 1, seconds = 1) {
  const rng = random(seed)
  const length = { bell: 13, chime: 5, wind: seconds, stone: .29, plank: .45 }[kind]
  const size = Math.round(length*sampleRate)
  const left = new Float32Array(size), right = new Float32Array(size)
  if (kind === 'wind') {
    let gust = 0, l = 0, r = 0, bass = 0
    for (let i = 0; i < size; i++) {
      const t = i/sampleRate
      const white = rng()*2-1
      bass += .007*(white-bass)
      gust += .078*(white-gust)
      l += .18*(rng()*2-1-l)
      r += .18*(rng()*2-1-r)
      const envelope = .59+.16*Math.sin(t*.64)+.14*Math.cos(t*1.76)+.09*Math.sin(t*2.93)
      const hum = .008*Math.sin(tau*110*t+.7*Math.sin(t*1.74))+.004*Math.sin(tau*164.81*t)
      const air = .52*bass+.093*gust+hum
      left[i] = envelope*(air+.047*l)
      right[i] = envelope*(air+.049*r)
    }
  } else if (kind === 'stone' || kind === 'plank') {
    let low = 0
    const wood = kind === 'plank'
    for (let i = 0; i < size; i++) {
      const t = i/sampleRate, noise = rng()*2-1
      low += .14*(noise-low)
      const hit = Math.exp(-t*27)+.57*Math.exp(-Math.abs(t-.064)*55)
      const scrape = (.43*low+.068*noise)*hit
      const body = Math.sin(tau*(wood?143:86)*t*pitch)*.12*Math.exp(-t*(wood?17:34))
      const ring = wood ? .086*Math.sin(tau*233*t*pitch)*Math.exp(-15*t) : 0
      left[i] = right[i] = (scrape+body+ring)*smooth(0,.002,t)
    }
  } else {
    const base = (kind==='bell'?146.83:440)*pitch
    for (const [ratio,gain,decay] of kind === 'bell' ? bell : chime) {
      const step = tau*base*ratio/sampleRate, falloff = Math.exp(-1/(sampleRate*decay))
      let envelope = gain*(kind==='bell'?.132:.049)
      const pan = .78+rng()*.34
      for (let i = 0; i < size; i++) {
        const value = envelope * Math.sin(step*i) * smooth(0,970,i) * smooth(size,size-17000,i)
        left[i] += value*pan
        right[i] += value*(2-pan)
        envelope *= falloff
      }
    }
  }
  return [left,right]
}

export function playBuffer(context,channels,offset = 0,loop = false) {
  const buffer = context.createBuffer(2,channels[0].length,sampleRate)
  channels.forEach((data,i) => buffer.copyToChannel(data,i))
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = loop
  source.connect(context.destination)
  source.start(0,offset)
  return source
}

export function walkingAudio(button) {
  let context, nextBell = 0, nextChime = 0, foot = 0, enabled = false
  const rng = random(713)
  const steps = ['stone','plank'].map((kind,i) => Array.from({length:4},(_,n) => sound(kind,34+i+n,.91+.053*n)))
  function toggle() {
    if (!context) {
      context = new AudioContext({ sampleRate })
      const wind = sound('wind',743,1,26)
      for (const channel of wind) {
        for (let i=0; i<sampleRate; i++) {
          const t = i/sampleRate
          channel[i] *= t
          channel[channel.length-1-i] *= t
        }
      }
      playBuffer(context,wind,0,true)
    }
    enabled = !enabled
    if (enabled) context.resume()
    else context.suspend()
    button.setAttribute('aria-pressed',String(enabled))
    button.title = enabled ? 'Mute (M)' : 'Enable sound (M)'
  }
  button.onclick = toggle
  addEventListener('keydown', e => {
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey) toggle()
  })
  const tick = (distance,onWood) => {
    if (!enabled) return
    const t = context.currentTime
    if (t >= nextBell) {
      playBuffer(context,sound('bell',131))
      nextBell = t+25+rng()*14
    }
    if (t >= nextChime) {
      const pitch = [1,1.125,1.334,1.5,1.667][Math.floor(rng()*5)]
      playBuffer(context,sound('chime',43,pitch))
      nextChime = t+4+rng()*6
    }
    const count = Math.floor(distance/.93)
    if (count !== foot) {
      foot = count
      playBuffer(context,steps[Number(onWood)][count%4])
    }
  }
  tick.collect = (index = 0) => {
    if (!enabled) return
    const ratio = [1, 1.125, 1.334, 1.5, 1.667][index % 5]
    playBuffer(context, sound('chime', 81 + index, ratio))
    playBuffer(context, sound('chime', 91 + index, ratio * 1.5))
  }
  tick.skyBreak = () => {
    if (!enabled) return
    playBuffer(context, sound('bell', 501, 0.75))
    playBuffer(context, sound('bell', 502, 1.125))
    for (const [i, ratio] of [1, 1.125, 1.334, 1.5, 2].entries()) {
      setTimeout(() => enabled && playBuffer(context, sound('chime', 601 + i, ratio)), i * 160)
    }
  }
  return tick
}
