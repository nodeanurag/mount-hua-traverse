import * as THREE from 'three'
import { axis, corridorHalfWidth, end, plankStart, plankEnd, point, region, surfaceSize, volumeSize } from './geography.js'
import { clamp, mix } from './math.js'

const { size, middle, originZ, base, range } = region

async function load(name, Type, length) {
  const response = await fetch(`/generated/${name}.bin.gz`)
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`)
  let data = await response.arrayBuffer()
  if (new Uint8Array(data)[0] === 31 && data.byteLength !== length * Type.BYTES_PER_ELEMENT) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
    data = await new Response(stream).arrayBuffer()
  }
  if (data.byteLength !== length * Type.BYTES_PER_ELEMENT) throw new Error(`Invalid size for ${name}. Run pnpm bake.`)
  return new Type(data)
}

function texture(data, dim, tile = true) {
  const map = new THREE.DataTexture(data, dim, dim)
  if (tile) map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

export async function landscapeMaps() {
  const [relief, light, minerals, field, volume] = await Promise.all([
    load('relief', Uint16Array, size ** 2), load('light-drainage', Uint8Array, size ** 2 * 4),
    load('mineral', Uint8Array, surfaceSize ** 2 * 4), load('noise', Uint8Array, surfaceSize ** 2 * 4),
    load('rock-sections', Uint8Array, volumeSize ** 3)
  ])
  const rock = new THREE.Data3DTexture(volume, volumeSize, volumeSize, volumeSize)
  rock.format = THREE.RedFormat
  rock.wrapS = rock.wrapT = rock.wrapR = THREE.RepeatWrapping
  rock.magFilter = rock.minFilter = THREE.LinearFilter
  rock.needsUpdate = true
  return { relief, irradiance: texture(light, size, false), mineral: texture(minerals, surfaceSize),
    noiseTex: texture(field, surfaceSize), sections: rock }
}

export const atmosphere = /* glsl */`
  uniform vec3 sun;
  vec3 wash(vec3 col, vec3 p) {
    vec3 offset = p - cameraPosition;
    float d = length(offset);
    float sunward = pow(max(0., dot(normalize(offset),sun)), 5.);
    float pool = (1.-smoothstep(1320.,1610.,p.y)) * smoothstep(0.,110.,d);
    vec3 air = mix(vec3(.36,.37,.68), vec3(1.28,.46,.20), sunward * .93);
    air = mix(air,vec3(.94,.76,.75),max(pool,smoothstep(900.,5300.,d)));
    float haze = 1.-exp(-d * (.00077 + .0007*sunward));
    return mix(col,air,max(haze, pool*.98));
  }
`
export const outputColor = /* glsl */`
  gl_FragColor = vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

function granite(uniforms) {
  return new THREE.ShaderMaterial({
    name: 'Granite', uniforms, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec3 pos;
      varying vec3 norm;
      varying vec2 grid;
      varying vec2 route;
      attribute vec2 corridor;
      void main() {
        pos = position;
        norm = normal;
        grid = uv;
        route = corridor;
        gl_Position = projectionMatrix * viewMatrix * vec4(pos,1.);
      }`,
    fragmentShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler2D mineral, irradiance, noiseTex;
      uniform sampler3D sections;
      varying vec3 pos;
      varying vec3 norm;
      varying vec2 grid;
      varying vec2 route;
      ${atmosphere}
      vec4 triplanar(vec3 p, vec3 w) {
        return texture2D(mineral,p.zy) * w.x + texture2D(mineral,p.xz) * w.y + texture2D(mineral,p.xy) * w.z;
      }
      void main() {
        vec3 plane = normalize(cross(dFdx(pos), dFdy(pos)));
        vec3 n = normalize(mix(norm, plane, .34));
        vec3 w = pow(abs(n),vec3(4.));
        w /= dot(w, vec3(1.));
        vec4 light = texture2D(irradiance,grid);
        vec4 stone = triplanar(pos*vec3(.063,.021,.063),w);
        vec4 fine = triplanar(pos*.39,w);
        float wet = (1.-smoothstep(.25,.86,n.y))*smoothstep(.5,.93,stone.g+light.b*.4);
        float joint = texture(sections, pos*vec3(.052,.022,.052)).r;
        float width = min(.31, fwidth(joint));
        float crack = (1.-smoothstep(.025,.07+width*.58,joint))*(1.-smoothstep(.12,.31,width));
        float edge = smoothstep(.08,.28,length(fwidth(norm)));
        float key = dot(n,sun)*.66+.36*n.y+.13*(stone.r-.5)+.07*(fine.g-.5);
        key -= (1.-light.r)*.24;
        vec3 color = mix(vec3(.036,.043,.097), vec3(.128,.121,.207), smoothstep(-.26,-.21,key));
        color = mix(color,vec3(.40,.297,.287),smoothstep(.04,.083,key));
        color = mix(color,vec3(1.19,.69,.36),smoothstep(.37,.42,key));
        color *= (.50+.5*light.g)*(.75+.28*stone.r+.19*fine.g);
        color *= 1.-wet*.41;
        float moss = (wet * fine.a + light.a*stone.a*.52) * smoothstep(.3,.63,stone.g);
        color = mix(color,vec3(.052,.085,.068),moss*.77);
        if (route.x >= 0.) {
          float station = clamp(route.x,0.,1.);
          vec2 center = textureLod(noiseTex,vec2(station*.998+.001,.5/512.),0.).ba;
          vec2 limits = textureLod(noiseTex,vec2(station*.998+.001,1.5/512.),0.).ba;
          float path = 1.-smoothstep(limits.x*4.-.43,limits.x*4.+.5,abs(route.y)+.14*fine.g);
          vec3 paving = mix(vec3(.44,.371,.36),vec3(.79,.622,.46), .52*stone.r+.4*fine.g+.06*limits.y);
          paving *= .89+.13*texture2D(noiseTex,center+pos.xz*.1).r;
          color = mix(color,paving,path*.88);
          crack *= 1.-path*.68;
        }
        float hatch = smoothstep(.87,.94,fract((pos.x+pos.z)*4.+pos.y*2.6+stone.g*.24));
        float near = 1.-smoothstep(13.,75.,distance(pos,cameraPosition));
        color *= 1.-near*hatch*.12*(1.-smoothstep(-.1,.25,key));
        color *= 1.-max(crack*(.28+.48*stone.g),edge*.65);
        color *= .93+.14*fine.b;
        color = wash(color,pos);
        ${outputColor}
      }`
  })
}

function mesh(scene, material, positions, uv, corridor, indices) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('corridor', new THREE.Float32BufferAttribute(corridor, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const rock = new THREE.Mesh(geo, material)
  rock.matrixAutoUpdate = false
  scene.add(rock)
  return rock
}

export function addTerrain(scene, maps, uniforms) {
  const material = granite(uniforms)
  const y = (i, j) => base + maps.relief[i + j * size] * range / 65535
  // The entire walking corridor lies inside the uniform two-metre part of the grid.
  function ground(x, z) {
    const u = middle + x / 2, v = middle + (z - originZ) / 2
    const i = Math.floor(u), j = Math.floor(v)
    return mix(mix(y(i,j),y(i+1,j),u-i),mix(y(i,j+1),y(i+1,j+1),u-i),v-j)
  }
  const tiles = []
  const span = 128
  for (let j = 0; j < size - 1; j += span) {
    for (let i = 0; i < size - 1; i += span) {
      const left = axis(i), right = axis(i + span), front = originZ + axis(j), back = originZ + axis(j + span)
      const tile = { i, j, left, right, front, back, levels: new Map() }
      tiles.push(tile)
    }
  }
  function tileMesh(tile, stride) {
    const vertices = [], uv = [], corridor = [], faces = []
    const count = span / stride, row = count + 1
    for (let b = 0; b <= count; b++) {
      const j = tile.j + b * stride
      for (let a = 0; a <= count; a++) {
        const i = tile.i + a * stride, k = a + b * row
        vertices.push(axis(i), y(i,j), originZ + axis(j))
        uv.push((i + .5) / size, (j + .5) / size)
        corridor.push(-1, 0)
        if (a < count && b < count) faces.push(k,k+row,k+1, k+1,k+row,k+row+1)
      }
    }
    // Vertical skirts close the seam where neighbouring tiles use different strides.
    for (const [first, step] of [[0,1],[count,row],[row*row-1,-1],[count*row,-row]]) {
      for (let a = 0; a <= count; a++) {
        const k = first + a * step, n = vertices.length / 3
        for (const drop of [0, 480]) {
          vertices.push(vertices[3*k], vertices[3*k+1] - drop, vertices[3*k+2])
          uv.push(uv[2*k],uv[2*k+1])
          corridor.push(-1, 0)
        }
        if (a) faces.push(n-2,n,n-1,n-1,n,n+1)
      }
    }
    return mesh(scene, material, vertices, uv, corridor, faces)
  }
  function update({ x, z }) {
    for (const tile of tiles) {
      const d = Math.hypot(x - clamp(x,tile.left,tile.right), z - clamp(z,tile.front,tile.back))
      const stride = d < 365 ? 1 : d < 840 ? 2 : d < 2400 ? 4 : 8
      if (tile.stride === stride) continue
      if (tile.current) tile.current.visible = false
      if (!tile.levels.has(stride)) tile.levels.set(stride, tileMesh(tile, stride))
      tile.stride = stride
      tile.current = tile.levels.get(stride)
      tile.current.visible = true
    }
  }
  // A dense shelf follows the spline between coarse relief samples.
  for (let start = -80; start < end; start += 80) {
    const vertices = [], uv = [], corridor = [], faces = []
    const cross = [-4.4,-2.1,-.35,0,.35,2.1,4.4]
    for (let s = start; s <= start + 80; s += 0.5) {
      const width = corridorHalfWidth(s)
      for (let a = 0; a < cross.length; a++) {
        const side = cross[a] + Math.sign(cross[a]) * width
        const [x, h, z] = point(s, side)
        const drop = Math.max(0, Math.abs(cross[a]) - .35)
        const k = vertices.length / 3, row = cross.length
        vertices.push(x, h - .22 - drop * (.24 + drop*.09), z)
        uv.push(.5 + x / (2 * size), .5 + (z - originZ) / (2 * size))
        corridor.push(Math.max(0,s/end), side)
        if (a && s > start && (s <= plankStart || s > plankEnd)) faces.push(k-row-1,k-row,k, k-row-1,k,k-1)
      }
    }
    mesh(scene,material,vertices,uv,corridor,faces)
  }
  // The height grid cannot encode an overhang. Stitch a vertical joint across
  // the plank cut so the iron sockets meet solid granite at eye level.
  const wall = [], sockets = [], blank = [], faces = []
  const levels = [-425,-225,-80,-20,-6,-2,0,2,5,11,26,55,86,113]
  for (let s = plankStart-2; s <= plankEnd+2; s++) {
    for (let j = 0; j < levels.length; j++) {
      const h = levels[j], n = levels.length, k = wall.length/3
      const r = .98 + Math.sin(s*.9+h*.14)*.11 + Math.sin(s*2.7-h*.19)*.067 + Math.abs(h)*.044
      const [x,y,z] = point(s,r,h)
      wall.push(x,y,z)
      sockets.push(.5+x/(size*2),.5+(z-originZ)/(size*2))
      blank.push(-1,0)
      if (j && k >= n) faces.push(k-n-1,k-1,k,k-n-1,k,k-n)
    }
  }
  mesh(scene,material,wall,sockets,blank,faces)
  return { ground, update, material }
}
