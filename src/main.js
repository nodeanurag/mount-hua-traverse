import { inject, track } from '@vercel/analytics'
import { expedition } from './expedition-scene.js'
import { end, gateStation, grade, landmarks, peaks, point, trail, plankStart, plankEnd } from './geography.js'
import { walkingAudio } from './audio.js'
import { clamp, mix, smooth } from './math.js'
import { move, walkableSection } from './trail-bed.js'

const $ = selector => document.querySelector(selector)
const canvas = $('canvas'), hud = $('main')

async function start() {
  const params = new URLSearchParams(location.search)
  if (!params.has('review') && (!import.meta.env.PROD || !['localhost', '127.0.0.1'].includes(location.hostname))) {
    inject()
  }
  const world = await expedition(canvas, { game: true })
  const camera = world.camera
  const audio = walkingAudio($('#sound'))
  const rideButton = $('#ride')
  const sealsContainer = $('#seals')
  const questCount = $('#quest-count')
  const questNext = $('#quest-next')
  const resetButton = $('#reset-game')
  const targetDial = $('#target-dial')
  const targetPip = $('#target-pip')
  const toast = $('#toast')

  let flying = false, lift = 0
  function setFlight(next) {
    flying = next
    rideButton.setAttribute('aria-pressed',String(flying))
    rideButton.querySelector('span').textContent = flying ? 'Land' : 'Sword flight'
    rideButton.title = flying ? 'Land on the trail (F) · Shift to boost' : 'Fly on the sword (F)'
  }
  const toggleFlight = () => setFlight(!flying)
  rideButton.onclick = toggleFlight

  const collected = new Set()
  const sealNodes = new Map()
  for (const sword of world.swords) {
    const el = document.createElement('span')
    el.className = 'seal'
    el.title = `${sword.han} · ${sword.name} (${sword.peak})`
    el.setAttribute('aria-label', el.title)
    el.style.setProperty('--seal-color', `#${sword.color.toString(16).padStart(6,'0')}`)
    sealsContainer.appendChild(el)
    sealNodes.set(sword.id, el)
  }

  let toastTimeout, skyRift = 0, riftTarget = 0, riftFlash = 0, questDone = false
  function showToast(text, finale = false) {
    clearTimeout(toastTimeout)
    toast.hidden = false
    toast.textContent = text
    toast.classList.toggle('finale', finale)
    requestAnimationFrame(() => toast.classList.add('visible'))
    toastTimeout = setTimeout(() => {
      toast.classList.remove('visible')
      setTimeout(() => { if (!toast.classList.contains('visible')) toast.hidden = true }, 480)
    }, finale ? 5400 : 3000)
  }

  function updateQuestHud() {
    questCount.textContent = `${collected.size}/${world.swords.length}`
    resetButton.hidden = !questDone
    targetPip.style.display = questDone ? 'none' : ''
    if (questDone) {
      questNext.textContent = 'The Sky Breaks Open'
      return
    }
    let nearest, bestDist = Infinity
    for (const sword of world.swords) {
      if (collected.has(sword.id)) continue
      const d = Math.hypot(camera.position.x - sword.worldPos[0], camera.position.z - sword.worldPos[2])
      if (d < bestDist) { bestDist = d; nearest = sword }
    }
    if (nearest) questNext.textContent = `${nearest.peak} · ${Math.round(bestDist)} m`
  }

  function claimSword(sword) {
    if (!world.collectSword(sword.id)) return false
    collected.add(sword.id)
    sealNodes.get(sword.id)?.classList.add('claimed')
    if (collected.size === world.swords.length) {
      questDone = true
      riftTarget = 1
      riftFlash = 1
      audio.skyBreak()
      track('sky_rift_opened')
      showToast(`${sword.han} · ${sword.name} — All 5 Swords Unite! The Sky Breaks Open`, true)
    } else {
      audio.collect(collected.size - 1)
      track('sword_collected', { peak: sword.id, count: collected.size })
      showToast(`${sword.han} · ${sword.name} claimed (${collected.size}/5)`)
    }
    updateQuestHud()
    return true
  }

  function resetGame() {
    collected.clear()
    questDone = false
    skyRift = 0
    riftTarget = 0
    riftFlash = 0
    world.setSkyRift(0, 0)
    world.resetSwords()
    for (const el of sealNodes.values()) el.classList.remove('claimed')
    updateQuestHud()
    showToast('Five Peak Swords awakened across Mount Hua')
  }
  resetButton.onclick = resetGame
  let s = 0, offset = 0, yaw = 0, pitch = .105, altitude = grade(0), stride = 0
  let quality = 1, average = .017, previous = performance.now(), lastMotion = -5000
  const keys = new Set(), hands = new Map()
  const resize = () => world.resize(innerWidth, innerHeight, Math.min(1.6, devicePixelRatio) * quality)
  resize()
  addEventListener('resize',resize)
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'KeyF' && !e.repeat) toggleFlight()
    if (e.code === 'KeyR' && !e.repeat && questDone) resetGame()
    keys.add(e.code)
    if (e.code.startsWith('Arrow')) e.preventDefault()
  })
  addEventListener('keyup', e => keys.delete(e.code))
  addEventListener('blur', () => { keys.clear(); hands.clear() })
  $('#expand').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.addEventListener('pointerlockchange', () => hud.classList.toggle('locked', document.pointerLockElement === canvas))
  canvas.addEventListener('click', e => {
    if (e.pointerType !== 'touch' && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch(() => {})
  })
  function look(x,y) {
    yaw += x
    pitch = clamp(pitch-y,-1.39,1.39)
    lastMotion = performance.now()
  }
  document.addEventListener('mousemove', e => {
    if (document.pointerLockElement) look(e.movementX*.002,e.movementY*.002)
  })
  canvas.addEventListener('pointerdown', e => {
    if (document.pointerLockElement) return
    canvas.setPointerCapture(e.pointerId)
    hands.set(e.pointerId,{ walk: e.pointerType === 'touch' && e.clientX < innerWidth/2, x:e.clientX, y:e.clientY, dx:0, dy:0 })
  })
  canvas.addEventListener('pointermove', e => {
    const hand = hands.get(e.pointerId)
    if (!hand || document.pointerLockElement) return
    hand.dx = e.clientX - hand.x
    hand.dy = e.clientY - hand.y
    if (!hand.walk) {
      look(hand.dx*.004,hand.dy*.004)
      hand.x = e.clientX
      hand.y = e.clientY
    }
  })
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event,e => hands.delete(e.pointerId))
  }
  let active
  function frame(now) {
    const dt = clamp((now - previous) / 1000,0,.12)
    previous = now
    const down = (...codes) => Number(codes.some(code => keys.has(code)))
    const turn = down('ArrowRight') - down('ArrowLeft')
    if (turn) look(turn*dt*1.6,0)
    let forward = down('KeyW','ArrowUp') - down('KeyS','ArrowDown')
    let across = down('KeyD') - down('KeyA')
    for (const hand of hands.values()) {
      if (!hand.walk) continue
      forward -= hand.dy/48
      across += hand.dx/48
    }
    lift = clamp(lift + (flying ? 1 : -1)*dt/.78)
    const glide = smooth(0,1,lift)
    const boost = down('ShiftLeft','ShiftRight') || Math.hypot(forward,across) > 2
    const speed = mix(boost ? 12.8 : 5.3, boost ? 48 : 26, glide)
    if (forward || across) {
      const step = dt / Math.max(1,Math.hypot(forward,across))
      const along = (forward*Math.cos(yaw) - across*Math.sin(yaw))*step*speed / trail(s).speed
      const side = (forward*Math.sin(yaw) + across*Math.cos(yaw))*step*Math.min(speed,4.5)
      if (s === end && along > 0) s = peaks.central
      const next = move(s,offset,along,side)
      if (!lift) stride += Math.hypot(next.s-s,next.offset-offset) / (boost ? 3.6 : 2)
      s = next.s
      offset = next.offset
      lastMotion = now
    }
    const moving = now-lastMotion < 900 || (lift>0 && lift<1)
    audio(stride,s>=plankStart && s<=plankEnd)
    average = mix(average,dt,.05)
    const target = moving && average > .026 ? .72 : moving && average > .019 ? .86 : 1
    if (quality !== target && now - lastResize > 950) {
      quality = target
      lastResize = now
      resize()
    }
    hud.classList.toggle('moving',moving || flying)
    const p = trail(s), bearing = Math.atan2(p.dx,p.dz), heading = bearing - yaw
    const floor = grade(s,true)
    altitude = mix(altitude,floor,1 - Math.exp(-dt*18))
    const bob = .024*Math.sin(8.6*stride) * clamp(1-(now-lastMotion)/320)
    // Follow the underlying slope in flight and dip under the stone lintel at Nan Tianmen.
    const clearance = mix(.84,5.4,smooth(4,34,Math.abs(s-gateStation)))
    const hover = grade(s) + clearance + .063*Math.sin(now*.0027)
    const height = mix(altitude+bob,hover,glide)
    const slope = Math.atan2(grade(s+6)-grade(s-6),12*p.speed)
    const tilt = clamp(pitch+glide*(slope*Math.cos(yaw)-.27),-1.43,1.43)
    camera.position.set(p.x-p.dz*offset, height+1.68, p.z+p.dx*offset)
    const tremor = riftFlash > .02 ? .012 * riftFlash * Math.sin(now * .045) : 0
    camera.rotation.set(tilt,Math.PI+heading,tremor,'YXZ')
    world.ride.visible = lift > 0
    if (world.ride.visible) {
      world.ride.position.copy(camera.position)
      world.ride.position.y -= 1.75*(1-glide)
      world.ride.rotation.set(slope,Math.PI+bearing,.055*Math.sin(now*.002),'YXZ')
    }
    for (const sword of world.swords) {
      if (collected.has(sword.id)) continue
      const dx = camera.position.x - sword.worldPos[0], dz = camera.position.z - sword.worldPos[2]
      if (dx*dx + dz*dz <= 20.25 && Math.abs(height - sword.worldPos[1]) <= 8.5) claimSword(sword)
    }
    if (riftTarget > skyRift || riftFlash > 0) {
      skyRift = mix(skyRift, riftTarget, 1 - Math.exp(-dt * .95))
      if (riftTarget - skyRift < .002) skyRift = riftTarget
      riftFlash = Math.max(0, riftFlash - dt * .48)
      world.setSkyRift(skyRift, riftFlash * riftFlash)
    }
    if (!questDone) {
      let nearest, bestDist = Infinity
      for (const sword of world.swords) {
        if (collected.has(sword.id)) continue
        const dx = sword.worldPos[0] - camera.position.x, dz = sword.worldPos[2] - camera.position.z
        const d = Math.hypot(dx, dz)
        if (d < bestDist) { bestDist = d; nearest = { sword, dx, dz } }
      }
      if (nearest) {
        const targetBearing = Math.atan2(nearest.dx, nearest.dz)
        targetDial.setAttribute('transform', `rotate(${(heading - targetBearing)*180/Math.PI})`)
        questNext.textContent = `${nearest.sword.peak} · ${Math.round(bestDist)} m`
      }
    }
    const landmark = landmarks.findLast(([station]) => s >= station)
    if (landmark !== active) {
      active = landmark
      $('h1').textContent = landmark[1]
      $('#han').textContent = landmark[2]
      $('#roman').textContent = landmark[3]
    }
    $('#dial').setAttribute('transform',`rotate(${heading*180/Math.PI-180})`)
    $('#elevation').textContent = Math.round(height).toLocaleString('en-US')
    world.render(now / 1000)
    requestAnimationFrame(frame)
  }
  updateQuestHud()
  let lastResize = previous
  frame(previous)
  if (new URLSearchParams(location.search).has('review')) {
    window.expeditionReview = {
      walkableSection, surfacePoint: (s, side = 0) => point(s,side,grade(s,true)-grade(s)), terrainDiagnostic: world.diagnostic,
      position: () => ({
        s, offset, yaw, pitch, altitude, quality, flying, lift, stride,
        onWood: s >= plankStart && s <= plankEnd,
        eye:camera.position.toArray()
      }),
      visit(station, turn = 0, tilt = .015) {
        s = clamp(station,0,end)
        altitude = grade(s,true)
        offset = 0
        yaw = turn
        pitch = tilt
      },
      setFlight,
      collectPeak: id => {
        const sword = world.swords.find(item => item.id === id)
        return sword ? claimSword(sword) : false
      },
      resetGame,
      gameState: () => ({ collected: [...collected], skyRift, questDone, swords: world.swords.map(x => ({ id: x.id, station: x.station, worldPos: x.worldPos })) })
    }
  }
  $('#loading').hidden = true
  hud.hidden = false
}

start().catch(error => {
  $('#loading').textContent = error.message
  console.error(error)
})
