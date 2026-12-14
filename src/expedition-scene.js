import * as THREE from 'three'
import { sunrise } from './geography.js'
import { landscapeMaps, addTerrain } from './terrain.js'
import { addSky } from './cloud-sea.js'
import { batches } from './instances.js'
import { cliffProps } from './cliff-props.js'
import { pavilions } from './pavilions.js'
import { blossomTexture, petals, trees } from './trees.js'
import { addSwordAltar } from './sword.js'

export async function expedition(canvas, { game = false } = {}) {
  const maps = await landscapeMaps()
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, reversedDepthBuffer: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(65, 1, .08, 21000)
  const uniforms = {
    time: { value: 0 },
    sun: { value: new THREE.Vector3(...sunrise).normalize() },
    rift: { value: 0 },
    riftPulse: { value: 0 }
  }
  uniforms.flowers = { value: blossomTexture() }
  for (const key of ['irradiance', 'mineral', 'noiseTex', 'sections']) uniforms[key] = { value: maps[key] }
  const terrain = addTerrain(scene, maps, uniforms)
  addSky(scene, uniforms)
  const props = batches(scene,uniforms)
  cliffProps(props)
  pavilions(props)
  trees(props,terrain.ground)
  const cull = props.finish()
  petals(scene,uniforms)
  const altar = addSwordAltar(scene, { game })
  const depthBand = item => {
    const sphere = item.object.boundingSphere ?? item.geometry.boundingSphere
    const depth = sphere ? camera.position.distanceTo(sphere.center) - sphere.radius : 0
    return Math.floor(Math.log2(1 + Math.max(0, depth) / 12))
  }
  renderer.setOpaqueSort((a,b) => a.renderOrder - b.renderOrder || depthBand(a) - depthBand(b) ||
    a.material.id - b.material.id || a.id - b.id)
  function resize(width, height, ratio = 1) {
    renderer.setDrawingBufferSize(width, height, ratio)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  let previousTime = 0
  function render(seconds) {
    const dt = Math.min(.1, Math.max(0, seconds - previousTime))
    previousTime = seconds
    uniforms.time.value = seconds
    altar.animate(seconds, dt)
    terrain.update(camera.position)
    cull(camera.position)
    renderer.render(scene, camera)
  }
  function diagnostic() {
    const gl = renderer.getContext()
    const program = renderer.properties.get(terrain.material).currentProgram.program
    const samplers = []
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(program, i)
      if ([gl.SAMPLER_2D,gl.SAMPLER_3D].includes(u.type)) samplers.push(u.name)
    }
    return { samplers, reversedDepth: renderer.capabilities.reversedDepthBuffer, glError: gl.getError(),
      triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }
  }
  return {
    camera,
    resize,
    render,
    diagnostic,
    ground: terrain.ground,
    ride: altar.ride,
    swords: altar.swords,
    collectSword: altar.collectSword,
    resetSwords: altar.resetSwords,
    setRideSword: altar.setRideSword,
    setSkyRift(amount, pulse = 0) {
      uniforms.rift.value = amount
      uniforms.riftPulse.value = pulse
      altar.setRiftAmount(amount)
    }
  }
}
