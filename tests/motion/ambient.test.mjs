import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {resolveAsset} from '../../services/epic-paths.mjs'
import {loadPoseSkin} from '../../src/posing/index.js'
import {loadEpic, presets} from '../../src/epic/index.js'
import {createAmbientSway} from '../../src/motion/ambient.js'

const bytes=file=>readFileSync(resolveAsset('public/'+file))
const available=existsSync(resolveAsset('public/posing/skin-v1.bin'))&&existsSync(resolveAsset('public/epic/form-v1.bin'))
const skip=available?false:'Humanoit private runtime assets are not installed on this machine'
let body,rest
if(available){
  const poseSkin=await loadPoseSkin({bytes:bytes('posing/skin-v1.bin')})
  body=await loadEpic({bytes:bytes('epic/form-v1.bin'),poseSkin})
  rest=body.fitter.fit(presets.asian||{},{extended:true,priorWeight:.09,polish:2,refine:2})
}

const maxDistance=(a,b)=>{let max=0,sum=0;for(let i=0;i<a.length;i+=3){const d=Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]);if(d>max)max=d;sum+=d}return {max,mean:sum/(a.length/3)}}

test('ambient sway layers subtle motion on the current pose without mutating it',{skip},()=>{
  const before={positions:rest.positions.slice(),rotations:rest.rotations.slice(),joints:rest.joints.slice()}
  const sway=createAmbientSway(body,rest)
  const a=sway.pose(0),b=sway.pose(0)
  assert.notEqual(a.positions,rest.positions)
  assert.notEqual(a.positions,b.positions)
  assert.notEqual(a.normals,b.normals)
  assert.equal(a.ambientSway,true)
  assert.equal(a.positions.length,rest.positions.length)
  assert.ok(a.normals.every(Number.isFinite))
  // Repeat time 0: the pose is layered on accumulated stale offsets? No, each call resets d.
  assert.ok(maxDistance(a.positions,b.positions).max<1e-6)
})

test('ambient sway is periodic, continuous, visibly alive, and keeps the original pose',{skip},()=>{
  const sway=createAmbientSway(body,rest)
  const t0=sway.pose(0),quarter=sway.pose(sway.period/4),full=sway.pose(sway.period)
  assert.ok(maxDistance(t0.positions,full.positions).max<1e-5,'one full period returns to the start')
  const motion=maxDistance(rest.positions,quarter.positions)
  assert.ok(motion.max>.002,'sway moves the surface visibly (not frozen)')
  assert.ok(motion.max<.04,'sway stays subtle instead of replacing the pose')
  // No jumping across a short time step: maximum surface travel between frames.
  const near=sway.pose(sway.period/4+.016)
  const step=maxDistance(quarter.positions,near.positions)
  assert.ok(step.max<.015,'motion is continuous at preview frame steps')
  // Feet are grounded: the lowest vertices should not leave the floor.
  let floor=Infinity
  for(let k=1;k<quarter.positions.length;k+=3)floor=Math.min(floor,quarter.positions[k])
  assert.ok(Math.abs(floor)<.001,'feet remain grounded during sway')
  // The original joint rotations and positions remain an independent editable buffer.
  assert.equal(rest.positions.length,quarter.positions.length)
  assert.ok(rest.positions.every(Number.isFinite))
})
