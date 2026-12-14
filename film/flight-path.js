import { CatmullRomCurve3, Vector3 } from 'three'
import { point } from '../src/geography.js'
import { clamp, mix, smooth } from '../src/math.js'

export const fps = 30
export const takeSeconds = 10

// Each mark pairs the position of the lens with its own focus point and bank in degrees.
const shots = [
  ['north-ascent', 'North Ascent', 67, [
    [point(-34,0,1.52),point(-22,0,1.12),0],
    [point(-20,-.39,1.8),point(-8,0,1.31),-3],
    [point(-7,.28,2.05),point(9,-.7,2.26),2],
    [point(1,.16,1.72),point(18,-.32,2.05),0],
    [point(11,-.33,2.16),point(33,3.7,4.36),-3],
    [point(23,.06,3.22),point(35,5.8,4.86),-5],
    [point(29,-1.2,6.35),point(36,5.4,4.22),-2],
    [point(37,-5.7,11.5),point(50,3,6.2),0]
  ]],
  ['black-dragon-ridge', 'Black Dragon Ridge', 72, [
    [point(410,-27,14),point(441,0,2),-5],
    [point(444,-17,11),point(472,.8,1.6),-9],
    [point(475,-3,6),point(499,1.3,.1),-6],
    [point(503,.3,2.5),point(529,-.2,.65),4],
    [point(535,-.35,2.7),point(563,0,2),2],
    [point(561,1,4.1),point(586,-2,1.6),-4],
    [point(591,14,14),point(624,-4,.6),-7],
    [point(620,30,29),point(672,0,1.4),0]
  ]],
  ['east-sunrise', 'East Sunrise', 58, [
    [point(1774,-.2,2.4),[448,2102,1381],0],
    [[412,2104,1348],[507,2094,1412],-3],
    [[442,2101,1365],[550,2085,1422],-5],
    [[479,2095,1386],[553,2078,1424],-2],
    [[515,2084,1395],[551,2074,1423],0],
    [[537,2075,1401],[551,2071,1422],4],
    [[546,2070.3,1409.2],[551,2068.8,1422],2],
    [[549,2068.4,1415.1],[551,2068.3,1422],0],
    [[550.5,2068.1,1416.25],[551,2068.26,1422],0]
  ]],
  ['plank-walk', 'Plank Walk in the Sky', 73, [
    [point(2050,-.06,1.61),point(2061,-1.8,-.5),0],
    [point(2064,-.19,1.5),point(2076,-.9,-.9),-2],
    [point(2082,-.42,1.18),point(2096,-.2,.08),-4],
    [point(2105,-1.2,1.72),point(2123,-.6,-.8),-6],
    [point(2131,-8,4),point(2149,.3,.5),6],
    [point(2151,-19,-2),point(2168,0,1),10],
    [point(2166,-24,-11),point(2185,.3,0),6],
    [point(2187,-17,3.2),point(2209,-1,.1),0]
  ]],
  ['five-peaks-finale', 'Five Peaks Finale', 66, [
    [point(2464,0,2.1),point(2483,-4,4.8),0],
    [point(2476,0,3.7),point(2488,-7.2,6.3),-3],
    [point(2487,4,9),point(2488,-7.5,7.2),-5],
    [[-156,2175,1589],[-137,2163,1618],-7],
    [[-210,2212,1611],[-125,2152,1600],-5],
    [[-299,2270,1673],[-77,2110,1502],-3],
    [[-411,2355,1778],[-40,2075,1390],-1],
    [[-560,2480,1920],[0,1970,1175],0]
  ]]
]

export const takes = shots.map(([id, name, fov, marks], index) => {
  const curve = column => new CatmullRomCurve3(marks.map(m => new Vector3(...m[column])))
  return { id, name, start: index*takeSeconds, fov, path: curve(0), focus: curve(1), bank: marks.map(m => m[2]) }
})
export const duration = takes.length*takeSeconds

export function flight(seconds) {
  const index = clamp(Math.floor(seconds/takeSeconds),0,takes.length-1)
  const take = takes[index]
  const t = clamp((seconds-take.start)/takeSeconds)
  const u = t*(take.bank.length-1), a = Math.min(Math.floor(u),take.bank.length-2)
  const roll = mix(take.bank[a],take.bank[a+1],smooth(0,1,u-a))*Math.PI/180
  return { take, eye: take.path.getPoint(t), target: take.focus.getPoint(t), roll }
}

export function fly(world, seconds) {
  const { eye, target, roll, take } = flight(seconds)
  const camera = world.camera
  camera.position.copy(eye)
  camera.lookAt(target)
  camera.rotateZ(roll)
  if (camera.fov !== take.fov) {
    camera.fov = take.fov
    camera.updateProjectionMatrix()
  }
  world.render(seconds)
  return take
}
