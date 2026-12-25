// In-place ambient sway for the studio's animated mannequin.
//
// This is deliberately layered on top of whatever pose the user has built:
// the current fitted frame becomes the bind frame for a small set of joint
// deltas. Unlike a generic motion clip, it never resets arms, legs, fingers or
// the expression to an unrelated preset stance. The editable model is only
// read. Every returned frame is a separate buffer for the 3D viewport, cloth
// collision and video export.
//
// Angle channels follow the editor's local ZYX convention; translations are
// metres in the fitted joint frame. Amplitudes stay inside roughly 1.5 cm of
// surface travel so the movement reads as breathing and weight shifting, not
// as a pose change.
import {createPoser} from '../posing/index.js'
import {normals} from '../math/mesh.js'

const RAD=Math.PI/180
const TAU=Math.PI*2
const PERIOD=6.4 // seconds, one slow weight shift

export function createAmbientSway(body,source){
  const rest=source
  const rig=createPoser({...body,...source.skin,poseSkin:null})
  const count=body.jointNames.length
  const index=Object.fromEntries(body.jointNames.map((name,i)=>[name,i]))
  const d=new Float64Array(count*9)
  const shade=new Float32Array(source.positions.length)
  const turn=(name,x=0,y=0,z=0)=>{
    const i=index[name];if(i===undefined)return
    const k=9*i+3
    d[k]+=x*RAD;d[k+1]+=y*RAD;d[k+2]+=z*RAD
  }
  function pose(time){
    d.fill(0)
    const phase=(TAU*time)/PERIOD
    const s=Math.sin(phase),slow=Math.sin(phase-.45),cos=Math.cos(phase)
    const breath=Math.sin(phase*3),shift=Math.sin(phase*2+.3)
    // Lower torso rolls a fraction of a degree; legs counter-roll so the feet
    // stay planted while the upper body travels gently over the hips.
    turn('pelvis',0,-.38*s,.22*slow)
    turn('thigh_l',0,.34*s,-.10*s)
    turn('thigh_r',0,.34*s,-.10*s)
    turn('calf_l',0,.04*s)
    turn('calf_r',0,.04*s)
    // A tiny opposing bend up the spine keeps the head over the support area.
    turn('spine_01',.08*breath,.16*s,.12*slow)
    turn('spine_02',.07*breath,.19*s,.11*slow)
    turn('spine_03',.10*breath,.25*s,.14*slow)
    turn('spine_04',.08*breath,.20*s,.11*slow)
    turn('neck_01',.18*slow,-.20*s,-.12*slow)
    turn('head',.25*Math.sin(phase-.8),-.28*s,-.16*slow)
    // Shoulders and arms follow with a small lag, adding a visible silhouette
    // without changing the pose the user chose.
    for(const [side,sign] of [['_l',1],['_r',-1]]){
      const arm=Math.sin(phase-.55+sign*.18)
      turn('clavicle'+side,.10*breath,.28*s,.14*arm)
      turn('upperarm'+side,.20*arm,.44*arm,.55*arm)
      turn('lowerarm'+side,.10*arm,.16*arm,.60*Math.sin(phase-1+sign*.18))
      turn('hand'+side,0,.16*arm,.34*Math.sin(phase-1.25+sign*.18))
    }
    const result=rig(rest,'a',{
      channels:d,clearance:false,ground:true,captureLocal:false,
      correctives:source.correctives,detail:source.custom?source.detail:null
    })
    const frame={...source,...result}
    frame.normals=normals(result.positions,body.triangles,shade)
    frame.ambientSway=true
    return frame
  }
  return {pose,period:PERIOD}
}
