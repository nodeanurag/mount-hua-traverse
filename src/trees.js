import * as THREE from 'three'
import { chess, corridorHalfWidth, end, grade, point, trail } from './geography.js'
import { noise, random } from './math.js'
import { outputColor } from './terrain.js'

const cherry = [0xffcbda,0xf887a6,0xe96994,0xffdee1,0xf497af,0xfbb0be]
const plum = [0xbf1844,0xe13053,0xf95b7b,0xec4875,0xfd819c]
const pine = [0x193338,0x23423f,0x344f47,0x385850,0x506444]
const bark = 0x3a2630

// A spray of small flowers on a twig. Layered at the ends of real 3D branches.
export function blossomTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const ctx = canvas.getContext('2d'), rng = random(652)
  for (let i = 0; i < 23; i++) {
    const a = rng()*Math.PI*2, r = 136*Math.sqrt(rng())
    const cx = 192+r*Math.cos(a), cy = 192+r*Math.sin(a)
    ctx.strokeStyle = '#452536'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(192,243)
    ctx.quadraticCurveTo(cx,cy+29,cx,cy)
    ctx.stroke()
    for (let j = 0; j < 46; j++) {
      const phase = rng()*Math.PI*2, rad = rng()**.6*43
      const x = cx+rad*Math.cos(phase), y = cy+rad*Math.sin(phase)
      const size = 2.4+rng()*5.6
      const light = 32+52*rng()+(cy-y)*.33
      ctx.fillStyle = `hsl(352 64% ${light}%)`
      ctx.beginPath()
      ctx.arc(x,y+2,size*1.24,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle = `hsl(20 89% ${light+18}%)`
      for (let petal = 0; petal < 5; petal++) {
        const angle = phase + petal*2*Math.PI/5
        ctx.beginPath()
        ctx.ellipse(x+Math.cos(angle)*size*.72,y+Math.sin(angle)*size*.72,size*.88,size*.62,angle,0,Math.PI*2)
        ctx.fill()
      }
      ctx.fillStyle = '#ffad58'
      ctx.fillRect(x-1,y-1,2,2)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function trees({add,beam}, ground) {
  const rng = random(1694)
  const pick = palette => palette[Math.floor(rng()*palette.length)]
  const jitter = () => 2*rng()-1
  function tree(root,scale,palette,detail) {
    const evergreen = palette === pine
    const twist = rng()*6.28, lean = .32 + rng()*.36
    const p = (x,y,z) => [root[0]+x*scale,root[1]+y*scale,root[2]+z*scale]
    const limb = (a,b,r) => beam(a,b,r*scale,bark,'BRANCH')
    const joints = [p(0,-.47,0),p(.28,.83,-.14),p(-.18,1.48,.15),p(.19,2.14,.04),p(.12,2.88,-.19),p(.68,3.51,-.26)]
    for (let i = 1; i < joints.length; i++) {
      const v = joints[i]
      v[0] += Math.cos(twist)*scale*lean*i*.32
      v[2] += Math.sin(twist)*scale*lean*i*.32
      limb(joints[i-1],v,.49-.077*i)
    }
    const branches = detail ? 13 : 7
    for (let i = 0; i < branches; i++) {
      const a = i*2.4 + twist, t = i/branches
      const base = joints[1+Math.floor(4*t)]
      const r = (1.88+rng()*.72)*(1-t*.46)
      const h = (evergreen ? 1.87 : 2.62) + t*1.95+rng()*.42
      const fork = p(Math.cos(a)*r*.6,h-.49,Math.sin(a)*r*.57)
      const tip = p(Math.cos(a)*r,h,Math.sin(a)*r)
      const elbow = p(Math.cos(a+.26)*r*.42,h-.84,Math.sin(a+.26)*r*.36)
      limb(base,elbow,.16-.07*t)
      limb(elbow,fork,.12-.054*t)
      limb(fork,tip,.083)
      const clusters = detail ? 11 : 3
      for (let j = 0; j < clusters; j++) {
        const w = scale*(.56 + rng()*.57)*(detail ? .74 : 1.48)
        const x = tip[0]+jitter()*w*.98, z = tip[2]+jitter()*w*.97
        const y = tip[1]+jitter()*w*(evergreen ? .18 : .53)
        if (detail) limb(fork,[x,y,z],.031)
        const kind = evergreen ? 'LEAVES' : 'CROWN'
        add(kind,[x,y,z],[1.87*w,(evergreen?.39:1.66)*w,1.37*w],pick(palette),rng()*3,.2*jitter(),.1*jitter())
        if (!detail || evergreen) continue
        for (let f = 0; f < 13; f++) {
          const angle = rng()*6.28, v = jitter(), u = Math.sqrt(1-v*v)
          const flower = [x+w*.53*Math.cos(angle)*u,y+w*.37*v,z+w*.51*Math.sin(angle)*u]
          const size = (.071+rng()*.104)*scale
          add('BLOSSOM',flower,[size,size,1],pick(palette),Math.PI/2-angle,Math.asin(-v),angle)
        }
      }
    }
  }
  for (const [s,side,scale,palette] of [
    [3.7,5.6,1.23,cherry],[4.6,-5.9,1.1,plum],[19,5.4,.82,pine],[21,-4.9,.94,cherry],
    [31,-5.8,1.06,pine],[43,4.35,1.45,plum],[45,-5,1.35,cherry],[13,5.8,.91,cherry],
    [1291,-4.1,1.4,cherry],[1764,-4.7,1.38,plum],[1793,4.8,1.4,cherry],
    [2352,4.2,1.4,cherry],[2355,-4.7,1.1,pine],[2481,4.7,1.6,cherry],[2496,4.4,1.48,plum],
    [2826,-5.6,1.4,cherry],[2843,4.7,1.5,pine]
  ]) {
    const [x,,z] = point(s,side)
    const base = Math.max(ground(x,z),grade(s)-1.38)
    add('BOULDER',[x,base-1.8,z],[3,4.45,3.7],0x716775,.7)
    tree([x,base,z],scale,palette,true)
  }

  for (let s = -70; s < end; s += 3.2+rng()*3) {
    if (s > 2026 && s < 2235 || s > 1280 && s < 1316 || s > end-21) continue
    const sign = rng()<.5 ? 1 : -1
    const w = .7 + rng()*1.96
    const l = sign*(corridorHalfWidth(s)+w*.74+.33+rng()*1.9)
    const rock = point(s,l,-.85)
    rock[1] = Math.min(rock[1],ground(rock[0],rock[2]))
    add('BOULDER',rock,[w,w*(.62+rng()*.63),w*1.28],pick([0x786e71,0x9e9189,0xb6a493]),rng()*6,.37*jitter(),.24*jitter())
    if (s > -6 && s < 52 || rng()<.58 || s > 1745 && s < 1800) continue
    const side = sign*(4.2 + rng()*4)
    const [x,,z] = point(s,side)
    const height = ground(x,z)
    if (height < grade(s)-10 || height > grade(s)+1) continue
    const bloom = noise(s/39,sign+8) > .42 && s > 1040
    tree([x,height,z],.83+.62*rng(),bloom ? (rng()<.59?cherry:plum) : pine,bloom && rng()<.28)
  }

  // Interleave pink crowns and evergreen fans on pockets of rock deep into the valley.
  for (const [dx,dz] of [[-6,-3],[4,7],[7,0],[-5,6]]) {
    const x = chess[0]+dx, z = chess[2]+dz
    tree([x,ground(x,z),z],1.04,cherry,true)
  }
  const route = Array.from({ length: end / 8 + 1 }, (_,i) => trail(i*8))
  for (let i = 0; i < 17000; i++) {
    const x = jitter()*760, z = rng()*1950-110
    const y = ground(x,z)
    if (y < 1450 || Math.abs(ground(x+2,z)-y)+Math.abs(ground(x,z+2)-y)>6.3) continue
    if (x*x+z*z < 1600 || x > 350 && x < 465 && z > 1300 && z < 1390) continue
    if (Math.hypot(x-chess[0],z-chess[2]) < 20) continue
    if (route.some(p => (p.x-x)**2 + (p.z-z)**2 < 155)) continue
    const cluster = noise(x/73,z/105)
    if (cluster < .33) continue
    const palette = cluster>.62 && rng()<.81 ? cherry : pine
    const h = 2+rng()*4.2
    beam([x,y-2,z],[x+.46,y+h,z],.45,bark,'BRANCH')
    for (let j = 0; j < 3; j++) {
      const kind = palette === cherry ? 'CROWN' : 'LEAVES'
      add(kind,[x+jitter()*1.8,y+h-j*.93,z+jitter()*1.6],[h*1.39,h*(palette === cherry ? 1.05 : .39),h*1.27],pick(palette),rng()*3)
    }
  }
}

export function petals(scene,uniforms) {
  const geometry = new THREE.PlaneGeometry(1,1)
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms,
    vertexShader: /* glsl */`
      uniform float time;
      varying vec2 petal;
      varying float tint;
      void main(){
        vec3 seed = instanceMatrix[3].xyz;
        float t = time + seed.z;
        vec3 drift = vec3(-1.45*time+.5*sin(t*1.85+seed.y),-.46*time+.73*sin(t+seed.x),.55*time+.28*cos(t*2.));
        vec3 extent = vec3(26.,13.,26.);
        vec3 rel = mod(seed+drift-cameraPosition+extent*.5,extent)-extent*.5;
        float spin = t*2.4+seed.y;
        float scale = (.036+fract(seed.y)*.06)*smoothstep(.32,1.6,length(rel));
        vec2 q = position.xy*vec2(.75,.52+.48*abs(sin(2.86*t)));
        q = mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*q;
        vec4 p = viewMatrix*vec4(cameraPosition+rel,1.);
        p.xy += q*scale;
        gl_Position = projectionMatrix*p;
        petal = position.xy;
        tint = fract(seed.x);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 petal;
      varying float tint;
      void main(){
        vec2 p = petal;
        p.x += .08*sin(p.y*5.);
        if(length(p*vec2(1.27,1.))>.49 || p.y>.32+1.7*abs(p.x)) discard;
        vec3 color = mix(vec3(.92,.022,.09),vec3(1.78,.69,.83),tint);
        color *= 1.+petal.y*.74;
        ${outputColor}
      }`
  })
  const batch = new THREE.InstancedMesh(geometry,material,670)
  const rng = random(221), matrix = new THREE.Matrix4()
  for (let i = 0; i < batch.count; i++) batch.setMatrixAt(i,matrix.makeTranslation(26*rng(),13*rng(),26*rng()))
  batch.frustumCulled = false
  batch.matrixAutoUpdate = false
  scene.add(batch)
}
