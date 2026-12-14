import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chessPlacement, grade, point } from './geography.js'
import { clamp, mix, random } from './math.js'

const ink = 0x291e37, bronze = 0x9a492a, gold = 0xffbf56, light = 0xfff1ac
const jade = 0x0e6064, mint = 0x64fff1, silk = 0xd91840
const tau = 2 * Math.PI

// Bake the painted facets into one mesh so the same ornament can ride with the camera.
function enamel() {
  const parts = []
  function part(shape, color, x, y, z, roll = 0) {
    const geo = shape.index ? shape.toNonIndexed() : shape
    geo.deleteAttribute('uv')
    geo.rotateZ(roll).translate(x,y,z)
    geo.computeVertexNormals()
    const norm = geo.attributes.normal, tint = new THREE.Color(color)
    const colors = new Float32Array(norm.count*3)
    for (let i = 0; i < norm.count; i++) {
      const tone = .78 + .38*norm.getY(i) + .22*norm.getX(i)
      colors.set([tint.r*tone,tint.g*tone,tint.b*tone],i*3)
    }
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3))
    parts.push(geo)
  }
  function jewel(x,y,z,w,h,d,color,angle = 0) {
    part(new THREE.OctahedronGeometry(1).scale(w,h,d),color,x,y,z,angle)
  }
  function band(y,top,bottom,h,color) {
    part(new THREE.CylinderGeometry(top,bottom,h,12),color,0,y,0)
  }
  function silhouette(points,depth,z,color) {
    const outline = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)))
    part(new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:false}),color,0,0,z-depth/2)
  }
  function finish() {
    const material = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false, side:THREE.DoubleSide})
    return new THREE.Mesh(mergeGeometries(parts),material)
  }
  return {part,jewel,band,silhouette,finish}
}

function plumSword() {
  const {part,jewel,band,silhouette,finish} = enamel()
  // The two sides of the jade inlay catch different colours of the dawn sky.
  for (const sign of [-1,1]) {
    const wing = (points,d,z,color) => silhouette(points.map(([x,y]) => [sign*x,y]),d,z,color)
    wing([[0,0],[.096,.29],[.133,1.48],[.115,1.76],[0,1.83]],.08,0,ink)
    wing([[0,.045],[.083,.3],[.118,1.48],[.105,1.75],[0,1.8]],.086,0,0xf2ffff)
    wing([[0,.092],[.059,.34],[.09,1.45],[0,1.69]],.092,0,sign>0 ? 0x63dfeb : 0xaefcf6)
    wing([[0,.19],[.029,.45],[.043,1.4],[.093,1.57],[0,1.77]],.098,0,jade)
    wing([[0,1.74],[.17,1.66],[.38,1.665],[.61,1.84],[.55,1.62],[.28,1.54],[.14,1.55],[0,1.37]],.135,0,ink)
    wing([[0,1.72],[.21,1.64],[.39,1.64],[.585,1.8],[.53,1.63],[.26,1.56],[.13,1.58],[0,1.42]],.15,0,gold)
    wing([[.1,1.65],[.32,1.61],[.51,1.68],[.41,1.585],[.17,1.54]],.16,0,jade)
    wing([[.045,1.61],[.23,1.73],[.44,1.745],[.27,1.65],[.15,1.59]],.17,0,light)
    for (const face of [-1,1]) {
      jewel(sign*.39,1.626,face*.083,.034,.065,.02,mint,-sign*.98)
      jewel(sign*.065,1.434,face*.055,.018,.14,.008,gold,-sign*.24)
    }
  }
  band(1.968,.064,.067,.56,ink)
  for (let i=0; i<7; i++) {
    const y = 1.783+i*.065
    part(new THREE.CylinderGeometry(.069,.069,.028,10),i%3===0 ? gold : silk,0,y,0,.27)
  }
  band(1.76,.094,.125,.095,gold)
  band(2.215,.094,.077,.062,gold)
  jewel(0,2.34,0,.144,.18,.098,bronze)
  jewel(0,2.35,0,.119,.157,.105,gold)
  jewel(0,2.35,0,.08,.106,.125,mint)
  for (const face of [-1,1]) {
    jewel(0,.83,.051*face,.011,.54,.005,light)
    for (let i=0; i<3; i++) jewel(0,1.33-i*.138,.056*face,.028-i*.005,.055,.01,mint)
    jewel(0,1.644,.095*face,.182,.216,.046,bronze)
    jewel(0,1.644,.11*face,.158,.18,.042,gold)
    for (let i=0; i<5; i++) {
      const a = i*tau/5
      jewel(.067*Math.sin(a),1.644+.067*Math.cos(a),.151*face,.044,.067,.029,silk,-a)
    }
    jewel(0,1.644,.171*face,.052,.057,.029,light)
  }
  silhouette([[.04,2.35],[.31,2.23],[.4,2.06],[.39,1.86],[.32,1.95],[.29,2.16]],.026,.02,silk)
  jewel(.38,2.065,0,.049,.074,.042,gold)
  for (let i=0; i<3; i++) {
    const x = .36+i*.026
    silhouette([[x,2.05],[x+.04,2.035],[x+.18,1.93],[x+.26,1.8],[x+.11,1.88]],.012,-.01*i,i===1 ? 0xff5564 : silk)
  }
  return finish()
}

function dragonBronzeSword() {
  const {part,jewel,band,silhouette,finish} = enamel()
  const darkBronze = 0x4b2a1d, amber = 0xffaa33
  for (const sign of [-1,1]) {
    const wing = (points,d,z,color) => silhouette(points.map(([x,y]) => [sign*x,y]),d,z,color)
    wing([[0,0],[.118,.26],[.165,1.42],[.14,1.65],[0,1.72]],.09,0,ink)
    wing([[0,.05],[.102,.28],[.146,1.42],[.124,1.64],[0,1.7]],.096,0,0xe5b877)
    wing([[0,.14],[.056,.34],[.085,1.42],[0,1.64]],.105,0,bronze)
    wing([[0,.32],[.025,.48],[.035,1.38],[0,1.56]],.112,0,darkBronze)
    // Upturned twin-dragon horn crossguard
    wing([[0,1.66],[.22,1.62],[.46,1.55],[.66,1.34],[.54,1.5],[.34,1.54],[.16,1.44],[0,1.38]],.15,0,ink)
    wing([[0,1.64],[.21,1.6],[.44,1.54],[.62,1.36],[.5,1.49],[.31,1.53],[.15,1.45],[0,1.41]],.165,0,gold)
    wing([[.12,1.57],[.36,1.52],[.52,1.42],[.35,1.48],[.18,1.46]],.175,0,bronze)
  }
  band(1.94,.07,.074,.58,darkBronze)
  for (let i=0; i<6; i++) band(1.74+i*.078,.082,.082,.032,i%2 ? gold : bronze)
  band(1.68,.11,.135,.1,gold)
  band(2.24,.105,.085,.07,gold)
  jewel(0,2.38,0,.17,.16,.11,bronze)
  jewel(0,2.38,0,.12,.12,.125,amber)
  for (const face of [-1,1]) {
    jewel(0,1.56,.105*face,.17,.17,.055,darkBronze)
    jewel(0,1.56,.125*face,.12,.12,.05,amber)
    for (let i=0; i<4; i++) jewel(0,.62+i*.22,.058*face,.022,.06,.009,gold)
  }
  silhouette([[.04,2.36],[.28,2.24],[.34,2.03],[.3,1.82],[.24,1.94],[.23,2.16]],.025,.02,amber)
  return finish()
}

function sunriseFlameSword() {
  const {part,jewel,band,silhouette,finish} = enamel()
  const coral = 0xff5a36, core = 0xfff7c2
  for (const sign of [-1,1]) {
    const wing = (points,d,z,color) => silhouette(points.map(([x,y]) => [sign*x,y]),d,z,color)
    // Wavy flame silhouette blade
    wing([[0,0],[.09,.24],[.14,.48],[.085,.72],[.15,.98],[.09,1.24],[.155,1.5],[.11,1.72],[0,1.78]],.076,0,ink)
    wing([[0,.05],[.075,.25],[.122,.48],[.072,.72],[.132,.98],[.075,1.24],[.136,1.5],[.096,1.7],[0,1.75]],.084,0,gold)
    wing([[0,.14],[.04,.35],[.065,.7],[.045,1.08],[.07,1.45],[0,1.66]],.092,0,core)
    // Radiating sunburst crescent guard
    wing([[0,1.73],[.22,1.64],[.48,1.72],[.64,1.92],[.52,1.63],[.3,1.54],[.14,1.55],[0,1.42]],.13,0,coral)
    wing([[0,1.7],[.2,1.63],[.42,1.69],[.56,1.84],[.46,1.62],[.26,1.55],[.12,1.56],[0,1.45]],.146,0,gold)
    wing([[.15,1.63],[.35,1.66],[.46,1.75],[.33,1.59]],.156,0,core)
  }
  band(1.98,.062,.066,.55,coral)
  for (let i=0; i<6; i++) band(1.78+i*.072,.072,.072,.025,gold)
  band(1.73,.105,.12,.08,gold)
  band(2.26,.095,.075,.06,gold)
  jewel(0,2.4,0,.15,.19,.1,coral)
  jewel(0,2.4,0,.095,.12,.12,core)
  for (const face of [-1,1]) {
    jewel(0,1.63,.1*face,.16,.16,.045,coral)
    jewel(0,1.63,.12*face,.1,.1,.045,core)
  }
  silhouette([[.04,2.38],[.34,2.25],[.44,2.04],[.38,1.8],[.3,1.94],[.31,2.17]],.024,.02,coral)
  return finish()
}

function skyCleaverDao() {
  const {part,jewel,band,silhouette,finish} = enamel()
  const steel = 0xdbe9ff, spine = 0x252a4a, violet = 0x9b8cff
  // Heavy asymmetric curved broadsword (Dao)
  silhouette([
    [-.02,0],[.14,.18],[.21,.56],[.19,1.02],[.13,1.48],[.08,1.74],
    [-.05,1.74],[-.08,1.38],[-.04,.92],[0,.45]
  ],.082,0,spine)
  silhouette([
    [.01,.04],[.13,.2],[.195,.56],[.175,1.02],[.118,1.48],[.065,1.71],
    [.01,1.71],[-.02,1.34],[.01,.88],[.02,.44]
  ],.088,0,steel)
  silhouette([
    [.05,.12],[.11,.34],[.14,.74],[.12,1.18],[.07,1.56],[.035,1.58],[.07,1.15],[.08,.7],[.06,.34]
  ],.095,0,violet)
  // S-curved heavy brass guard
  silhouette([
    [-.42,1.64],[-.26,1.78],[0,1.73],[.28,1.68],[.46,1.84],[.42,1.66],[.22,1.58],[0,1.6],[-.22,1.65],[-.36,1.54]
  ],.14,0,ink)
  silhouette([
    [-.39,1.64],[-.24,1.75],[0,1.71],[.26,1.66],[.42,1.8],[.39,1.67],[.2,1.6],[0,1.62],[-.2,1.66],[-.33,1.56]
  ],.152,0,gold)
  band(1.98,.072,.076,.52,spine)
  for (let i=0; i<6; i++) band(1.78+i*.068,.078,.078,.024,i%2 ? gold : violet)
  // Heavy ring pommel
  part(new THREE.TorusGeometry(.14,.036,8,16),gold,0,2.34,0)
  jewel(0,2.34,0,.075,.075,.075,violet)
  for (const face of [-1,1]) jewel(0,1.67,.095*face,.14,.11,.04,gold)
  silhouette([[.08,2.34],[.34,2.22],[.44,1.98],[.38,1.74],[.29,1.88],[.31,2.14]],.026,.02,silk)
  return finish()
}

function whiteLotusSword() {
  const {part,jewel,band,silhouette,finish} = enamel()
  const frost = 0xf4fcff, rose = 0xff9ec7, silver = 0xb9d8ea
  for (const sign of [-1,1]) {
    const wing = (points,d,z,color) => silhouette(points.map(([x,y]) => [sign*x,y]),d,z,color)
    wing([[0,0],[.088,.3],[.122,1.46],[.106,1.75],[0,1.82]],.074,0,ink)
    wing([[0,.05],[.076,.31],[.108,1.46],[.095,1.73],[0,1.79]],.08,0,frost)
    wing([[0,.12],[.046,.36],[.068,1.43],[0,1.68]],.088,0,silver)
    wing([[0,.24],[.02,.46],[.032,1.38],[0,1.6]],.094,0,rose)
    // Three-petal blooming lotus guard
    wing([[0,1.74],[.16,1.67],[.36,1.73],[.54,1.92],[.46,1.63],[.26,1.53],[.12,1.53],[0,1.39]],.13,0,silver)
    wing([[0,1.71],[.14,1.65],[.31,1.7],[.46,1.85],[.39,1.62],[.22,1.55],[.1,1.55],[0,1.43]],.146,0,rose)
    wing([[.09,1.64],[.25,1.68],[.36,1.76],[.26,1.59]],.156,0,frost)
  }
  band(1.97,.06,.064,.55,silver)
  for (let i=0; i<7; i++) band(1.78+i*.064,.068,.068,.024,i%2 ? rose : frost)
  band(1.74,.095,.12,.09,silver)
  band(2.22,.092,.074,.06,silver)
  jewel(0,2.37,0,.14,.19,.1,silver)
  jewel(0,2.38,0,.095,.14,.11,rose)
  for (const face of [-1,1]) {
    jewel(0,1.63,.098*face,.16,.19,.044,silver)
    jewel(0,1.63,.116*face,.11,.13,.044,rose)
    jewel(0,1.63,.132*face,.055,.065,.044,frost)
  }
  silhouette([[.04,2.36],[.3,2.24],[.38,2.04],[.34,1.82],[.27,1.94],[.27,2.16]],.022,.02,rose)
  return finish()
}

export const peakSwords = [
  { id: 'north', peak: 'North Peak', han: '青梅剑', name: 'Qingmei Jian', station: 26, lateral: 0.85, color: 0x64fff1, builder: plumSword },
  { id: 'central', peak: 'Central Peak', han: '双龙剑', name: 'Shuanglong Jian', station: 1300, lateral: 0.9, color: 0xffbf56, builder: dragonBronzeSword },
  { id: 'east', peak: 'East Peak', han: '朝阳剑', name: 'Chaoyang Jian', station: 1780, lateral: 0.9, color: 0xff6a36, builder: sunriseFlameSword },
  { id: 'south', peak: 'South Peak', han: '断天刀', name: 'Duantian Dao', station: 2487, lateral: -0.9, color: 0x9b8cff, builder: skyCleaverDao },
  { id: 'west', peak: 'West Peak', han: '白莲剑', name: 'Bailian Jian', station: 2832, lateral: 0.9, color: 0xff9ec7, builder: whiteLotusSword }
]

function lotusAltar() {
  const {part,band,jewel,finish} = enamel()
  band(.19,1.46,1.55,.055,ink)
  band(.225,1.43,1.46,.028,gold)
  band(.25,1.35,1.42,.034,0x173345)
  for (const r of [1.31,1.04,.78]) {
    part(new THREE.TorusGeometry(r,.012,5,72).rotateX(Math.PI/2),gold,0,.269,0)
  }
  for (let i=0; i<12; i++) {
    const a = tau*i/12, x = Math.sin(a), z = Math.cos(a)
    const mark = new THREE.OctahedronGeometry().scale(.051,.012,.118).rotateY(a)
    part(mark,i%2 ? gold : mint,1.17*x,.272,1.17*z)
    const petal = new THREE.OctahedronGeometry().scale(.153,.112,.32).rotateX(-.42).rotateY(a)
    part(petal,i%2 ? bronze : gold,.51*x,.42,.51*z)
  }
  band(.324,.79,.92,.108,bronze)
  band(.36,.68,.8,.065,light)
  band(.44,.55,.67,.16,jade)
  band(.54,.49,.54,.059,gold)
  band(.61,.4,.48,.09,ink)
  band(.66,.38,.4,.022,mint)
  for (const x of [-1.62,1.62]) {
    for (const z of [-1.25,1.25]) {
      part(new THREE.CylinderGeometry(.18,.24,.13,6),bronze,x,.226,z)
      part(new THREE.CylinderGeometry(.08,.16,.24,6),ink,x,.404,z)
      part(new THREE.CylinderGeometry(.22,.085,.11,8),gold,x,.57,z)
      part(new THREE.CylinderGeometry(.095,.098,.22,8),silk,x,.723,z)
      jewel(x,.927,z,.058,.132,.058,0xffef99)
    }
  }
  return finish()
}

function shrinePedestal(accent) {
  const {part,band,jewel,finish} = enamel()
  band(.12,1.08,1.16,.24,ink)
  band(.27,.98,1.06,.07,gold)
  band(.36,.78,.92,.12,jade)
  band(.45,.66,.76,.06,gold)
  for (let i=0; i<8; i++) {
    const a = tau*i/8
    const petal = new THREE.OctahedronGeometry().scale(.13,.09,.26).rotateX(-.4).rotateY(a)
    part(petal,i%2 ? gold : accent,.48*Math.sin(a),.42,.48*Math.cos(a))
  }
  jewel(0,.52,0,.3,.06,.3,accent)
  return finish()
}

export function addSwordAltar(scene, { game = false } = {}) {
  const shrine = new THREE.Group()
  shrine.position.fromArray(chessPlacement.position)
  shrine.scale.setScalar(chessPlacement.scale)
  shrine.rotation.y = chessPlacement.yaw
  const sword = plumSword()
  shrine.add(lotusAltar(),sword)
  scene.add(shrine)

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')
  const glow = pen.createRadialGradient(64,64,0,64,64,64)
  glow.addColorStop(0,'white')
  glow.addColorStop(.19,'#ffffff77')
  glow.addColorStop(1,'#ffffff00')
  pen.fillStyle = glow
  pen.fillRect(0,0,128,128)
  const map = new THREE.CanvasTexture(canvas)
  function halo(parent,x,y,z,w,h,color,opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map,color,opacity,transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}))
    sprite.position.set(x,y,z)
    sprite.scale.set(w,h,1)
    parent.add(sprite)
    return sprite
  }
  for (const x of [-1.62,1.62]) for (const z of [-1.25,1.25]) halo(shrine,x,.95,z,.96,.96,0xff8721,.88)
  halo(shrine,0,.82,0,1.95,.92,mint,.75)
  halo(sword,0,.85,0,1.11,2.4,0x24ffeb,.4)
  halo(sword,0,1.64,-.18,.78,.78,0xff8d38,.64)

  const ride = new THREE.Group()
  const rideMounts = new Map()
  const templates = new Map([['north', sword]])
  for (const spec of peakSwords) {
    if (!templates.has(spec.id)) templates.set(spec.id, spec.builder())
  }
  for (const [id, source] of templates) {
    const mount = source.clone()
    mount.rotation.x = Math.PI/2
    mount.scale.set(.74,1,.74)
    mount.position.set(0,-1.32,-3.16)
    mount.visible = id === 'north'
    ride.add(mount)
    rideMounts.set(id, mount)
  }
  ride.visible = false
  scene.add(ride)

  function setRideSword(id) {
    for (const [key, mount] of rideMounts) mount.visible = key === id
  }

  const rng = random(9927)
  const seeds = Array.from({length:38},() => [rng()*tau,.27+rng()*.87,rng()])
  const motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(),new THREE.MeshBasicMaterial({color:light,toneMapped:false}),seeds.length)
  const matrix = new THREE.Matrix4()
  motes.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,1.8,0),2.3)
  shrine.add(motes)

  const beacons = []
  let riftAmount = 0
  if (game) {
    const beamGeo = new THREE.CylinderGeometry(.035,.19,90,12,1,true)
    beamGeo.translate(0,45,0)
    for (const [index, spec] of peakSwords.entries()) {
      const worldPos = point(spec.station, spec.lateral, grade(spec.station, true) - grade(spec.station))
      const pedestal = new THREE.Group()
      pedestal.position.fromArray(worldPos)
      const base = shrinePedestal(spec.color)
      const blade = templates.get(spec.id).clone()
      blade.scale.setScalar(.86)
      blade.position.y = .72
      const aura = halo(blade,0,1.05,0,1.25,2.4,spec.color,.55)
      const orb = halo(pedestal,0,.78,0,1.65,.85,spec.color,.72)
      const beamMat = new THREE.MeshBasicMaterial({
        color: spec.color, transparent: true, opacity: .24,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
      })
      const beam = new THREE.Mesh(beamGeo, beamMat)
      beam.position.y = .45
      pedestal.add(base, blade, beam)
      scene.add(pedestal)
      beacons.push({
        ...spec,
        worldPos,
        pedestal,
        blade,
        aura,
        orb,
        beam,
        beamMat,
        phase: index * 1.3,
        collected: false,
        burst: 0
      })
    }
  }

  function collectSword(id) {
    const item = beacons.find(b => b.id === id)
    if (!item || item.collected) return false
    item.collected = true
    item.burst = 0.001
    setRideSword(id)
    return true
  }

  function resetSwords() {
    riftAmount = 0
    setRideSword('north')
    for (const item of beacons) {
      item.collected = false
      item.burst = 0
      item.blade.visible = true
      item.blade.scale.setScalar(.86)
      item.blade.position.y = .72
      item.aura.material.opacity = .55
      item.orb.material.opacity = .72
      item.beamMat.color.setHex(item.color)
      item.beamMat.opacity = .24
      item.beam.scale.set(1,1,1)
    }
  }

  function animate(time, dt = .016) {
    sword.position.y = .802+.054*Math.sin(time*1.93)
    sword.rotation.y = .23*Math.sin(time*.97)
    seeds.forEach(([angle,radius,phase],i) => {
      const t = (phase+time*.29)%1, a = angle+time*.67
      const size = .025*Math.sin(t*Math.PI)
      matrix.makeScale(size,size*2.4,size).setPosition(radius*Math.sin(a),.61+2.38*t,radius*Math.cos(a))
      motes.setMatrixAt(i,matrix)
    })
    motes.instanceMatrix.needsUpdate = true
    for (const item of beacons) {
      if (!item.collected) {
        item.blade.position.y = .74 + .08*Math.sin(time*2.2 + item.phase)
        item.blade.rotation.y = time*1.1 + item.phase
        item.beam.scale.set(1 + .08*Math.sin(time*3 + item.phase), 1, 1 + .08*Math.sin(time*3 + item.phase))
        item.beamMat.opacity = .22 + .07*Math.sin(time*2.7 + item.phase)
      } else {
        if (item.burst > 0 && item.burst < 1) {
          item.burst = clamp(item.burst + dt * 1.15)
          const k = item.burst
          item.blade.position.y = .74 + k * 7.5
          item.blade.rotation.y += dt * 11
          const s = mix(.86, .01, k * k)
          item.blade.scale.setScalar(s)
          item.aura.material.opacity = .55 * (1 - k)
          if (k >= 1) item.blade.visible = false
        }
        const skyReach = mix(1, 5, riftAmount)
        const beamOp = mix(.06, .16 + .04*Math.sin(time*3.2 + item.phase), riftAmount)
        item.beam.scale.set(mix(.55, .95, riftAmount), skyReach, mix(.55, .95, riftAmount))
        item.beamMat.opacity = beamOp
        item.orb.material.opacity = mix(.35, .85, riftAmount)
      }
    }
  }
  return {
    ride,
    animate,
    swords: beacons,
    collectSword,
    resetSwords,
    setRideSword,
    setRiftAmount: value => { riftAmount = clamp(value) }
  }
}
