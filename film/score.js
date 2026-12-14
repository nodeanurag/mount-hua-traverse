import { duration, flight, fps, takeSeconds, takes } from './flight-path.js'
import { sampleRate, sound } from '../src/audio.js'
import { clamp, random, smooth } from '../src/math.js'

export function score() {
  const mix = sound('wind',5493,1,duration)
  const rng = random(419)
  const samples = sampleRate/fps
  let wind = .8
  for (let frame = 0; frame < duration*fps; frame++) {
    const t = frame/fps, { eye, take } = flight(t)
    const next = flight(Math.min(t+1/fps,take.start+takeSeconds-.0001))
    const speed = eye.distanceTo(next.eye)*fps
    const intensity = .76 + .024*Math.min(speed,30) + .19*smooth(1650,2350,eye.y)
    for (let j = 0; j < samples; j++) {
      wind += (intensity-wind)*.00012
      for (const channel of mix) channel[frame*samples+j] *= wind
    }
  }
  function cue(kind,time,level,pitch = 1) {
    const channels = sound(kind,Math.floor(1e7*rng()),pitch)
    const from = Math.round(time*sampleRate)
    const echo = Math.round(sampleRate*(.27+rng()*.17))
    const pan = .4+rng()*.2
    for (let side = 0; side < 2; side++) {
      const gain = level*2*(side ? pan : 1-pan)
      for (let i = 0; i < channels[side].length && from+i<mix[side].length; i++) {
        const value = channels[side][i]*gain
        mix[side][from+i] += value
        const reflection = from+i+echo+side*1670
        if (reflection < mix[side].length) mix[1-side][reflection] += value*.17
      }
    }
  }
  for (const [i,take] of takes.entries()) {
    if (i%2===0) cue('bell',take.start+.4,.86,i===2 ? 1.125 : 1)
    if (i===0 || i===3 || i===4) {
      for (let n = 0; n < (i===4?4:8); n++) cue(i===3?'plank':'stone',take.start+.19+n*.399,.54,.91+rng()*.15)
    }
    for (let n=0; n<4; n++) cue('chime',take.start+2.18+n*1.69+rng()*.35,.6,[1,1.125,1.334,1.5,1.667][(i*3+n)%5])
  }
  for (let i = 0; i < mix[0].length; i++) {
    const t = i/sampleRate
    const gain = 1.54*smooth(0,.35,t)*smooth(duration,duration-2,t)
    for (const channel of mix) channel[i] = clamp(channel[i]*gain,-.98,.98)
  }
  return mix
}
