import { corridorHalfWidth, end, flights, grade, plankStart, plankEnd, point, trail } from './geography.js'
import { mix, random } from './math.js'

const iron = 0x38313a, stone = [0xbdb1a2,0xae9b90,0xbbae9c,0xbfb4a7,0xc4b7a4]
const wood = [0x8d543a,0x965937,0x875539,0xa76543,0x78402f]
export const azimuth = s => Math.atan2(trail(s).dx,trail(s).dz)
const onStep = (s,l,h) => point(s,l,h+grade(s,true)-grade(s))

export function cliffProps({add,beam}) {
  const rng = random(144)
  const pick = palette => palette[Math.floor(rng()*palette.length)]
  function tread(a,b,y) {
    const s = (a+b)/2, p = trail(s)
    if (s >= plankStart && s < plankEnd) return
    const width = Math.max(corridorHalfWidth(a),corridorHalfWidth(b)) + .24 + rng()*.075
    const length = p.speed*(b-a)
    const depth = .39 + rng()*.19
    const segments = width > 2.32 ? 4 : 3
    const shift = (rng()-.5)*.73
    const start = -width, gap = 2*width/segments
    const bend = Math.abs(azimuth(a)-azimuth(b))
    const overlap = bend < 1 ? width*bend : .06
    for (let i = 0; i < segments; i++) {
      const left = start+gap*i+(i===0 ? 0 : shift)
      const right = start+gap*(i+1)+(i===segments-1 ? 0 : shift)
      const center = point(s,(left+right)/2)
      center[1] = y - depth/2 - rng()*.013
      add('STONE',center,[right-left-.005, depth, length + overlap + .007],pick(stone),azimuth(s))
    }
  }
  for (const f of flights) {
    if (f.rise === 0) {
      const count = Math.ceil((f.to-f.from)/.84)
      for (let i = 0; i < count; i++) {
        const a = mix(f.from,f.to,i/count), b = mix(f.from,f.to,(i+1)/count)
        if (a < plankStart && b > plankStart) tread(a,plankStart,f.top)
        else if (a < plankEnd && b > plankEnd) tread(plankEnd,b,f.top)
        else tread(a,b,f.top)
      }
    } else {
      for (let i = 0; i <= f.count; i++) {
        const s = f.from + f.run*i
        tread(Math.max(f.from,s-f.run*.5),Math.min(f.to,s+f.run*.5),f.bottom+f.rise*i)
      }
    }
  }

  function chain(a,b,sag,radius) {
    let last = a
    for (let i = 1; i <= 7; i++) {
      const t = i/7
      const link = a.map((v,j) => mix(v,b[j],t))
      link[1] -= sag * 4*t*(1-t)
      beam(last,link,radius,iron)
      last = link
    }
  }
  for (const sign of [-1,1]) {
    let last
    for (let s = -83; s <= end; s += 3.5) {
      const junction = (s > 1282 && s < 1304 && sign === 1) || (s > end-18 && sign === -1) || s > end-6
      if (junction || (s >= 2038 && s <= 2222) || (s > 30 && s < 42 && sign === 1)) {
        last = null
        continue
      }
      const l = sign*(corridorHalfWidth(s)+.16), heading = azimuth(s)
      const post = (h,w,d,color) => add('STONE',onStep(s,l,h),[w,d,w],color,heading)
      post(.39,.215,.96,0x948782)
      post(.055,.32,.22,0x776961)
      post(.865,.28,.105,0xc9bba8)
      post(.956,.196,.085,0xc4ae97)
      add('BEAM',onStep(s,l,.704),[.232,.086,.232],iron,heading)
      const top = onStep(s,l,.742)
      if (last) {
        chain(last,top,.21,.044)
        if (s > 215 && s < 1200) chain([last[0],last[1]-.32,last[2]],onStep(s,l,.422),.14,.03)
      }
      last = top
      if (rng() < .16 || s === 4.5) {
        const end = onStep(s+.08,l+sign*.055,.49)
        beam(onStep(s,l,.83),end,.087,0xc32e27,'BEAM')
        beam(end,onStep(s+.25,l+sign*.16,.18),.058,0x9a1422,'BEAM')
      }
    }
  }
  for (let i = 0; i < 600; i++) {
    const s = plankStart+(i+.5)*.3
    const length = (trail(s).speed*.3)-.007
    add('TIMBER',point(s,.06,-.078),[1.48+rng()*.09,.154,length],pick(wood),azimuth(s))
    for (const l of [-.49,.54]) add('POST',point(s,l,.003),[.047,.016,.047],iron)
  }
  for (let s = plankStart; s <= plankEnd; s += 3) {
    beam(point(s,-.62,-.21),point(s,2,-.21),.139,iron,'BEAM')
    beam(point(s,-.55,-.26),point(s,1.35,-1.7),.135,iron,'BEAM')
    for (const height of [.73,1.34]) {
      beam(point(s,.68,height),point(s,1.54,height),.059,iron)
      add('POST',point(s,.673,height),[.107,.11,.107],0x706057)
      if (s > plankStart) chain(point(s-3,.68,height),point(s,.68,height),.23,.041)
    }
  }
}
