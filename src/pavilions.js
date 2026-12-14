import * as THREE from 'three'
import { chessPlacement, gateStation, point } from './geography.js'
import { azimuth } from './cliff-props.js'

const red = 0xb93926, lacquer = 0x692127, gold = 0xe8ae54, tiles = 0x30505a, ink = 0x222331

function roof() {
  const vertices = [], faces = []
  const steps = 12, rows = 7
  // Sweep a concave roof sheet with rising hips at all four corners.
  for (let face = 0; face < 4; face++) {
    const a = Math.PI*face/2
    for (let i = 0; i <= steps; i++) {
      const u = 2*i/steps - 1
      for (let j = 0; j <= rows; j++) {
        const r = (j+.01)/(rows+.01)
        const x = u*r, z = r, k = vertices.length/3
        vertices.push(x*Math.cos(a)+z*Math.sin(a), (1-r)**1.7 + .29*u**4*r**3, z*Math.cos(a)-x*Math.sin(a))
        if (i && j) faces.push(k-rows-2,k-rows-1,k, k-rows-2,k,k-1)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

export function pavilions({add,beam,shapes}) {
  shapes.ROOF = roof()
  function build(origin, yaw, scale = 1, gate = false) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw)
    const pos = (x,y,z) => [origin[0]+scale*(x*cos+z*sin),origin[1]+y*scale,origin[2]+scale*(z*cos-x*sin)]
    function block(type,x,y,z,w,h,d,color) {
      add(type,pos(x,y,z),[w*scale,h*scale,d*scale],color,yaw)
    }
    function rod(a,b,width,color) { beam(a,b,width*scale,color,'BEAM') }
    function lantern(x,y,z) {
      block('POST',x,y+.31,z,.028,.4,.028,ink)
      block('LANTERN',x,y,z,.45,.59,.45,0xff4520)
      for (const h of [-.285,.285]) block('POST',x,y+h,z,.27,.055,.27,gold)
      block('POST',x,y-.46,z,.057,.32,.057,red)
    }
    function eaves(y,r,h) {
      block('ROOF',0,y-.15,0,r+.035,h,r+.035,ink)
      block('ROOF',0,y-.045,0,r+.018,h,r+.018,gold)
      block('ROOF',0,y,0,r,h,r,tiles)
      for (let side = 0; side < 4; side++) {
        const a = side*Math.PI/2
        function tile(u,v) {
          const x = u*r*v, z = r*v
          const lift = (1-v)**1.7+.29*u**4*v**3
          return pos(x*Math.cos(a)+z*Math.sin(a),y+.025+h*lift,z*Math.cos(a)-x*Math.sin(a))
        }
        for (let i = -7; i < 7; i++) {
          for (let j = 1; j <= 6; j++) rod(tile(i/7,(j-1)/6),tile(i/7,j/6),i === -7 ? .12 : .038,i === -7 ? gold : 0x46636b)
          rod(tile(i/7,1),tile((i+1)/7,1),.083,ink)
        }
        const tip = tile(-1,1)
        rod(tip,[tip[0],tip[1]+.34*scale,tip[2]],.086,gold)
      }
    }
    const span = gate ? 2.54 : 2.25
    if (!gate) {
      block('STONE',0,-1.88,0,5.85,3.72,5.85,0x847571)
      block('STONE',0,0,0,6.24,.32,6.24,0xb8ab94)
    }
    for (const sign of [-1,1]) {
      for (const z of gate ? [0] : [-span,span]) {
        const x = sign*span
        block('STONE',x,.22,z,.68,.73,.68,0xaaa090)
        block(gate?'STONE':'POST',x,2.11,z,gate?.56:.38,3.8,gate?.56:.38,gate?0xab9b89:red)
        for (const y of [.63,3.26,3.87]) block('BEAM',x,y,z,.57,.125,.57,gold)
        block('BEAM',x,3.73,z,.84,.24,.84,lacquer)
        lantern(x*.84,2.94,z-.36)
      }
      if (!gate) {
        block('BEAM',0,3.86,sign*span,6.45,.35,.29,red)
        block('BEAM',sign*span,3.86,0,.29,.35,6.45,red)
        block('BEAM',sign*span,1.06,0,.145,.14,4.6,lacquer)
        for (let i=-4; i<=4; i++) block('BEAM',sign*span,.59,i*.46,.1,.92,.1,red)
        for (const x of [-1,1]) rod(pos(x*span,2.92,sign*span),pos(x*1.46,3.83,sign*span),.145,red)
      }
    }
    if (gate) {
      block('STONE',0,3.64,0,6.55,.43,.66,0x938675)
      block('STONE',0,4.07,0,6.97,.22,.98,0xb8b19e)
      block('BEAM',0,3.76,-.45,2.2,.72,.15,gold)
      block('BEAM',0,3.76,-.55,2.05,.61,.11,0x5a2021)
      block('PLAQUE',0,3.76,-.612,1.92,.58,1,gold)
      for (const x of [-3,3]) {
        block('BEAM',x,3.82,0,.38,4.8,.08,red)
        block('BEAM',x,6.26,0,.7,.072,.072,gold)
        block('BEAM',x,2.47,-.05,.34,.048,.03,gold)
      }
    } else {
      block('BEAM',0,4,0,5.84,.27,5.84,lacquer)
      eaves(4.14,3.84,2.36)
      block('BEAM',0,5.54,0,2.42,1.26,2.42,red)
      block('BEAM',0,5.98,0,2.88,.18,2.88,gold)
      eaves(6.1,2.28,1.93)
      block('POST',0,8.04,0,.29,.69,.29,gold)
      block('LANTERN',0,8.45,0,.36,.44,.36,gold)
    }
  }
  for (const [s,l,scale] of [[34,5.6,1.28],[1304,6.2,1.05],[1774,6.7,1.22],[2487,-7.6,1.68],[2834,6.2,1.06]]) {
    build(point(s,l,.12),azimuth(s),scale)
  }
  build(chessPlacement.position, chessPlacement.yaw, chessPlacement.scale)
  build(point(gateStation), azimuth(gateStation), 1, true)
}
