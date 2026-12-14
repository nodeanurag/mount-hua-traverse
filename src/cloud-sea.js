import * as THREE from 'three'
import { outputColor } from './terrain.js'

export function addSky(scene, uniforms) {
  // Composite the two gorge decks and high wind streaks in a single sky pass.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(18500, 48, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D noiseTex;
      uniform vec3 sun;
      uniform float time;
      uniform float rift;
      uniform float riftPulse;
      varying vec3 ray;
      float n(vec2 p) { return texture2D(noiseTex,p).r; }
      float billow(vec2 p) {
        vec2 q = vec2(n(p),n(p.yx+.2));
        return .58*n(p) + .28*n(p*2.6+.085*q)+.14*n(p*6.5+.1*q);
      }
      void main() {
        vec3 d = normalize(ray);
        float halo = max(dot(d,sun),0.);
        float dist = length(d-sun);
        float h = d.y;
        vec3 zenith = vec3(.042,.149,.37);
        vec3 horizon = mix(vec3(1.26,.51,.38),vec3(2.12,.67,.19),pow(halo,6.));
        vec3 color = mix(horizon, vec3(.375,.32,.62), smoothstep(.045,.48,h));
        color = mix(color,zenith,smoothstep(.27,.78,h));
        vec2 skyUV = d.xz / (.16+max(.0,h)) * vec2(.15,.48);
        skyUV += vec2(time*.00045,0.);
        float curl = billow(skyUV);
        float streaks = billow(vec2(d.x*.35,d.y*2.8) + .08*curl + d.z*.22 + time*.0006);
        float cloud = smoothstep(.48,.64,streaks*.64 + .36*curl) * smoothstep(.02,.3,h);
        color = mix(color,mix(vec3(1.53,.86,.69),vec3(.80,.59,.65),smoothstep(.55,.79,streaks)),cloud*.8);
        color += vec3(1.,.36,.07)*(.47*pow(halo,7.)+.85*pow(halo,70.)+1.2*pow(halo,380.));
        color = mix(color,vec3(10.,7.,3.8),1.-smoothstep(.046,.048,dist));
        if (rift > 0.001) {
          vec3 riftN = normalize(vec3(.34,.44,.83));
          vec3 riftU = normalize(cross(vec3(0.,1.,0.),riftN));
          vec3 riftV = cross(riftN,riftU);
          float ru = dot(d,riftU);
          float rv = dot(d,riftV);
          float rw = dot(d,riftN);
          float zig = (billow(vec2(ru*2.9+.14,.71))-.5)*.21 + (n(vec2(ru*11.5,.29))-.5)*.065;
          float seam = abs(rv - zig);
          float branch1 = abs(rv - zig*.55 - .11*sin(ru*5.2) - .09*ru) + abs(ru-.14)*.18;
          float branch2 = abs(rv - zig*.45 + .09*cos(ru*4.4) + .08*ru) + abs(ru+.18)*.2;
          float crackDist = min(seam, min(branch1*1.5, branch2*1.6));
          float span = smoothstep(.96*rift, .14, abs(ru)) * smoothstep(.05, .36, rw) * smoothstep(.04, .22, h);
          float openW = (.008 + .078*rift*rift) * span;
          float core = (1. - smoothstep(openW*.55, openW*1.02, crackDist)) * span;
          float edgeGlow = (1. - smoothstep(openW*.85, openW*2.2, crackDist)) * (1. - core*.85) * span;
          float rays = pow(max(0., 1. - crackDist/(.34 + .18*rift)), 3.8) *
            (.35 + .65*billow(vec2(ru*7. + time*.018, h*2.6 - time*.01))) * span * (1. - core);
          float aurora = billow(vec2(ru*3.8 - time*.028, rv*5.4 + time*.021));
          float stars = pow(n(vec2(ru,rv)*15. + vec2(time*.002,-.0015*time)), 15.) * 28.;
          vec3 cosmos = vec3(.012,.018,.075) + vec3(.08,.75,.72)*smoothstep(.54,.84,aurora)*.95 +
            vec3(1.15,.58,.16)*smoothstep(.66,.92,aurora) + vec3(.95,.98,1.)*stars;
          color = mix(color, color*(1. - .38*rift*span) + vec3(1.55,.92,.36)*edgeGlow*1.65 + vec3(.25,1.05,.95)*rays*.95, rift);
          color = mix(color, cosmos, core * rift);
          color += vec3(1.6,1.35,.85) * riftPulse * (.25 + 1.2*edgeGlow + 1.8*core);
        }
        if (h < .04) {
          vec3 sea = vec3(.79,.66,.76);
          for (int i = 0; i < 2; i++) {
            float layer = float(i);
            float t = (cameraPosition.y - 1375. - layer*119.) / max(.002,-h);
            vec2 p = (cameraPosition.xz + d.xz*t) * vec2(.00059,.00114);
            p += vec2(time*.0014, -.0004*time) + layer*.31;
            float f = billow(p) + .12*n(p*4.3);
            vec3 c = mix(vec3(.38,.39,.63),vec3(1.02,.84,.84),smoothstep(.34,.61,f));
            c += vec3(.49,.33,.18)*smoothstep(.56,.64,f);
            c += vec3(.72,.28,.11)*pow(halo,6.);
            c += vec3(.18,.88,.80)*rift*smoothstep(.52,.78,f)*.45;
            sea = mix(sea,c, (i==0 ? 1. : smoothstep(.45,.59,f))*(1.-smoothstep(1400.,6200.,t)));
          }
          color = mix(color,sea,1.-smoothstep(-.23,.04,h));
        }
        float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        color *= .984+.032*grain;
        ${outputColor}
      }`
  }))
  sky.frustumCulled = false
  sky.renderOrder = 8
  sky.matrixAutoUpdate = false
  scene.add(sky)
  for (const level of [1350, 1490]) {
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(18000,18000), new THREE.ShaderMaterial({
      uniforms, depthWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: /* glsl */`
        varying vec3 p;
        void main(){
          p = (modelMatrix * vec4(position,1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 p;
        uniform sampler2D noiseTex;
        uniform float time;
        uniform float rift;
        uniform vec3 sun;
        void main(){
          vec2 uv = p.xz * vec2(.00078,.0011)+vec2(time*.0012,p.y*.01);
          vec2 q = texture2D(noiseTex,uv).rg;
          float n = .54*q.x+.28*texture2D(noiseTex,uv*2.7+.12*q).r+.18*texture2D(noiseTex,uv*6.+.2*q).r;
          float edge = smoothstep(.28,.62,n);
          float glow = max(0.,dot(normalize(p-cameraPosition),sun));
          vec3 color = mix(vec3(.35,.33,.56),vec3(1.4,.92,.81),edge);
          color += vec3(1.,.4,.07)*glow*glow*.6;
          color += vec3(.2,.92,.82)*rift*edge*.38;
          ${outputColor}
          gl_FragColor.a = smoothstep(.19,.57,n)*(1.-smoothstep(1250.,4400.,distance(p,cameraPosition)));
        }`
    }))
    deck.position.y = level
    deck.rotation.x = -Math.PI/2
    deck.updateMatrix()
    deck.matrixAutoUpdate = false
    scene.add(deck)
  }
}
