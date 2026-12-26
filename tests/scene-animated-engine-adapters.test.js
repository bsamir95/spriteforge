import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {animatedPropFiles} from '../core/phaser-scene/animated-prop-patch.js'
import {scenePhaserProjectFiles} from '../core/scene-phaser-project.js'
import {sceneGodotProjectFiles} from '../core/scene-godot-project.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
function fixture(){
 const frames=[0,1].map((j)=>readFileSync('sample/blank-asset-benchmark/environment/wind-reed/frame-'+j+'.png'))
 const prop={image:'prop-0.png',width:32,height:32,anchor:[16,29],x:70,y:90,sha256:sha(frames[1]),
  animation:{tag:'wind',loop:true,phaseMs:150,frames:frames.map((b,i)=>({image:'prop-0-anim-'+i+'.png',sha256:sha(b),duration:[150,120][i]}))}}
 return {manifest:{props:[prop]},props:{'prop-0.png':frames[1],'prop-0-anim-0.png':frames[0],'prop-0-anim-1.png':frames[1]}}
}
test('animated decoration authenticates exact source PNG, initial phase, dimensions, paths and bounds',()=>{
 const f=fixture(),files=animatedPropFiles(f.manifest,f.props)
 assert.equal(files.size,2)
 assert.equal(sha(files.get('prop-0-anim-1.png')),f.manifest.props[0].sha256)
 for(const change of [
  x=>x.manifest.props[0].animation.phaseMs=270,
  x=>x.manifest.props[0].animation.phaseMs=0,
  x=>x.manifest.props[0].animation.frames[0].duration=0,
  x=>x.manifest.props[0].animation.frames[0].image='../bad.png',
  x=>x.manifest.props[0].animation.frames[0].sha256='f'.repeat(64),
  x=>x.manifest.props[0].width=31,
  x=>x.manifest.props[0].anchor=[16,29.5],
  x=>x.manifest.props[0].collision={width:1,height:1},
  x=>delete x.props['prop-0-anim-1.png'],
 ]){const f=fixture();change(f);assert.throws(()=>animatedPropFiles(f.manifest,f.props))}
})
test('only opt-in engine exports receive playback; static Godot bytes unchanged',()=>{
 const f=fixture(),p=scenePhaserProjectFiles({...f,tileset:{},map:{},atlas:Buffer.from([1])})
 assert.ok(p['assets/prop-0-anim-0.png'])
 assert.match(p['game.js'].toString(),/advanceLiveProps/)
 assert.match(p['game.js'].toString(),/sprite\.renderCanvas=function/)
 assert.match(p['game.js'].toString(),/finally\{camera\.roundPixels=true\}/)
 const base=sceneGodotProjectFiles({nativeTerrain:true,explicitPropAnchors:true,multiPropFootprints:true})
 assert.equal(sha(base['scene-main.gd']),'37f25a537d7e7e743bfee37ec1fd3483b42b9ff65d00581572fb7e63145cc096')
 const g=sceneGodotProjectFiles({nativeTerrain:true,explicitPropAnchors:true,multiPropFootprints:true,animatedProps:true})
 assert.match(g['scene-main.gd'],/func advance_live_props/)
 const s=fixture();delete s.manifest.props[0].animation
 const still=scenePhaserProjectFiles({...s,tileset:{},map:{},atlas:Buffer.from([1])})
 assert.equal(still['assets/prop-0-anim-0.png'],undefined)
 assert.doesNotMatch(still['game.js'].toString(),/advanceLiveProps/)
 assert.equal(sha(still['game.js']),'529879013ec647671531cc4f3c1b14066828b97ed7de1ed9c233646d19e31665')
})
