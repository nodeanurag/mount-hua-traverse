import { sampleRate } from '../src/audio.js'
import { score } from './score.js'

export function soundtrack(start,duration,channels = score()) {
  const frames = duration*sampleRate
  const data = Buffer.alloc(44+frames*4)
  data.write('RIFF',0)
  data.writeUInt32LE(data.length-8,4)
  data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16)
  data.writeUInt16LE(1,20)
  data.writeUInt16LE(2,22)
  data.writeUInt32LE(sampleRate,24)
  data.writeUInt32LE(sampleRate*4,28)
  data.writeUInt16LE(4,32)
  data.writeUInt16LE(16,34)
  data.write('data',36)
  data.writeUInt32LE(frames*4,40)
  for (let i=0; i<frames; i++) {
    for (let c=0; c<2; c++) {
      const value = channels[c][start*sampleRate+i]
      data.writeInt16LE(Math.round(value*32767),44+4*i+c*2)
    }
  }
  return data
}
