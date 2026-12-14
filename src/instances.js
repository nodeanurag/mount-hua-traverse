import * as THREE from 'three'
import { atmosphere, outputColor } from './terrain.js'

// Shared ink and rim lighting. Instance colour is the pigment before sun and wash.
function paint(uniforms, kind) {
  return new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, defines: { [kind]: 1 },
    vertexShader: /* glsl */`
      varying vec3 pos, local, normalW, pigment;
      varying vec2 tex;
      void main() {
        tex = uv;
        local = position;
        pigment = instanceColor;
        mat3 basis = mat3(instanceMatrix);
        vec3 n = normal / vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        normalW = normalize(basis*n);
        pos = (instanceMatrix * vec4(position,1.)).xyz;
        #ifdef CROWN
          vec3 origin = instanceMatrix[3].xyz;
          vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          pos = origin + right*local.x*length(basis[0])+up*local.y*length(basis[1]);
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(pos,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 pos, local, normalW, pigment;
      varying vec2 tex;
      uniform sampler2D mineral, noiseTex, flowers, inscription;
      ${atmosphere}
      void main() {
        vec3 n = normalize(normalW);
        float k = dot(n,sun);
        vec3 color = pigment * mix(vec3(.29,.29,.48), vec3(1.54,1.18,.91),smoothstep(-.12,.01,k));
        color *= .8+.4*smoothstep(.1,.4,k);
        #if defined(STONE) || defined(TIMBER)
          vec2 uv = abs(n.y)>.5 ? pos.xz : vec2(pos.x*.77-pos.z*.6,pos.y);
          vec4 speck = texture2D(mineral,uv*.45);
          vec4 washout = texture2D(mineral,uv*.07);
          vec2 rim = min(tex,1.-tex) / max(fwidth(tex),vec2(.00001));
          float edge = min(rim.x, rim.y);
          float ink = 1.-smoothstep(.34,1.38,edge);
          float highlight = smoothstep(.7,1.8,edge)*(1.-smoothstep(2.,3.6,edge));
          float fade = 1.-smoothstep(10.,85.,distance(pos,cameraPosition));
          #ifdef TIMBER
            float grain = texture2D(mineral, vec2(local.z*3.,local.x*.25+pos.x)).g;
            color *= .57+.83*grain;
            color *= .67+.33*smoothstep(.0,.067,abs(fract(grain*5.)-.5));
          #else
            color *= .56+.28*speck.r+.25*washout.g+.26*speck.b;
            color *= 1.-.56*smoothstep(.76,.90,speck.g)*smoothstep(.36,.72,washout.r);
            float fissure = abs(washout.r+.065*speck.g-.55);
            color *= 1.-.41*(1.-smoothstep(.002,.009,fissure))*speck.r;
          #endif
          color *= 1.+fade*(highlight*.24 - ink*.79);
          color *= mix(vec3(.54,.53,.7),vec3(1.27,1.1,.92),smoothstep(.37,.61,washout.r+.17*speck.r));
        #elif defined(LEAVES)
          vec2 leafUV = tex*1.36;
          float grain = texture2D(mineral,leafUV*.42).g;
          if (grain < .35) discard;
          color = pigment * mix(vec3(.28,.24,.42),vec3(1.36,1.09,.89),smoothstep(-.1,.04,k+.5*grain-.23));
          color *= .85+.34*smoothstep(.35,.56,grain);
        #elif defined(CROWN)
          vec4 bloom = texture2D(flowers,tex);
          if (bloom.a<.42) discard;
          color = pigment * (.26+bloom.rgb*1.13) * (.82+tex.y*.74);
        #elif defined(PLAQUE)
          if(texture2D(inscription,vec2(1.-tex.x,tex.y)).a<.5) discard;
          color = pigment*1.65;
        #elif defined(BLOSSOM)
          vec2 p = tex-.5;
          float a = atan(p.y,p.x);
          float radius = length(p)*2.;
          if (radius > .83+.16*cos(5.*a)) discard;
          color = pigment * (1.45-.5*radius+.21*cos(a*5.));
          color = mix(color, vec3(.42,.022,.044),1.-smoothstep(.07,.3,radius));
          if (radius < .12) color = vec3(1.5,.69,.16);
        #else
          color *= .86+.23*smoothstep(.35,.52,texture2D(noiseTex,pos.xz*.23+pos.y*.1).r);
        #endif
        color = wash(color,pos);
        ${outputColor}
      }`
  })
}

export function batches(scene,uniforms) {
  const sign = document.createElement('canvas')
  sign.width = 512
  sign.height = 144
  const pen = sign.getContext('2d')
  pen.font = 'bold 119px KaiTi, SimSun, serif'
  pen.textAlign = 'center'
  pen.fillText('南 天 門',256,114)
  uniforms.inscription = { value: new THREE.CanvasTexture(sign) }
  const box = new THREE.BoxGeometry()
  const shapes = {
    STONE: box, TIMBER: box, BEAM: box, BRANCH: new THREE.CylinderGeometry(.37,.53,1,6),
    POST: new THREE.CylinderGeometry(.5,.5,1,8), LEAVES: new THREE.IcosahedronGeometry(.5,0),
    CROWN: new THREE.PlaneGeometry(), BLOSSOM: new THREE.PlaneGeometry(), BOULDER: new THREE.DodecahedronGeometry(.5),
    LANTERN: new THREE.SphereGeometry(.5,8,6), PLAQUE: new THREE.PlaneGeometry()
  }
  const groups = new Map(), materials = new Map()
  const object = new THREE.Object3D(), up = new THREE.Vector3(0,1,0), vector = new THREE.Vector3()
  function add(kind, center, scale, color, yaw = 0, tilt = 0, roll = 0) {
    const [x,y,z] = center
    const key = `${kind}/${Math.floor(x/160)}/${Math.floor(z/160)}`
    if (!groups.has(key)) groups.set(key,{ kind, parts: [] })
    object.position.set(x,y,z)
    object.scale.fromArray(scale)
    if (yaw.isQuaternion) object.quaternion.copy(yaw)
    else object.rotation.set(tilt,yaw,roll,'YXZ')
    object.updateMatrix()
    groups.get(key).parts.push([object.matrix.clone(),color])
  }
  function beam(a,b,width,color,kind = 'POST') {
    vector.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const length = vector.length()
    const rotation = object.quaternion.setFromUnitVectors(up,vector.normalize())
    add(kind,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[width,length*1.025,width],color,rotation)
  }
  function finish() {
    const meshes = []
    const tint = new THREE.Color()
    for (const { kind, parts } of groups.values()) {
      if (!materials.has(kind)) materials.set(kind,paint(uniforms,kind))
      const mesh = new THREE.InstancedMesh(shapes[kind],materials.get(kind),parts.length)
      for (let i = 0; i < parts.length; i++) {
        mesh.setMatrixAt(i,parts[i][0])
        mesh.setColorAt(i,tint.set(parts[i][1]))
      }
      mesh.matrixAutoUpdate = false
      mesh.name = kind
      mesh.computeBoundingSphere()
      scene.add(mesh)
      const reach = { BLOSSOM: 75, POST: 260, BRANCH: 380, LANTERN: 250, BOULDER: 380 }[kind] ?? 890
      meshes.push({ mesh, reach: reach + mesh.boundingSphere.radius })
    }
    groups.clear()
    return position => {
      for (const { mesh, reach } of meshes) mesh.visible = mesh.boundingSphere.center.distanceToSquared(position) < reach * reach
    }
  }
  return { add, beam, finish, shapes }
}
