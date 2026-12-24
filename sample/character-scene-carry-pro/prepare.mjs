import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
import {makeNativeCarryScene} from './fixture.mjs'
import {decode,png} from '../../core/raster.js'
const out=resolve(process.argv[2]??'output/scene-carry')
fs.mkdirSync(out,{recursive:true})
const f=makeNativeCarryScene()
try{
 const clear=process.argv.includes('--clear')
 const scene=clear?{...f.enabled,spawn:[3,5],props:f.enabled.props.map((prop,index)=>index===f.propIndex?{...prop,x:112+f.floorOffset[0],y:176+f.floorOffset[1]}:prop)}:f.enabled
 const saved=f.go('scene.stage.save',{scene,name:clear?'Willow Market · clear native carry visual proof':'Willow Market · native front carry QA'})
 const bytes=name=>Buffer.from(f.go('scene.stage.export',{assetId:saved.assetId,target:name}).data,'base64')
 const godot=bytes('godot'),phaser=bytes('phaser'),g=unzipSync(godot),p=unzipSync(phaser)
 assert.deepEqual(g['scene.json'],p['assets/scene.json'])
 const manifest=JSON.parse(Buffer.from(g['scene.json']))
 assert.deepEqual(decode(Buffer.from(g[manifest.props[f.propIndex].image])),f.crop)
 const portable=Buffer.from(f.go('project.export_file').data,'base64')
 const reopened=f.call('project.import_file',{data:portable.toString('base64')}).id
 assert.deepEqual(f.call('asset.inspect',{projectId:reopened,assetId:saved.assetId}).asset.sceneStage,scene)
 assert.deepEqual(unzipSync(Buffer.from(f.call('scene.stage.export',{projectId:reopened,assetId:saved.assetId,target:'godot'}).data,'base64')),g)
 fs.writeFileSync(join(out,'scene-carry.spriteforge'),portable)
 fs.writeFileSync(join(out,'godot.zip'),godot)
 fs.writeFileSync(join(out,'phaser.zip'),phaser)
 fs.writeFileSync(join(out,'scene-native-preview.png'),g['preview.png'])
 fs.writeFileSync(join(out,'ground-crate-native.png'),png(f.crop))
 f.assertSourceUnchanged()
 fs.writeFileSync(join(out,'fixture-proof.json'),JSON.stringify({sourceHash:f.sourceHash,sourceUnchanged:true,sceneId:saved.assetId,sourceActor:f.group.down,editableNative:true,portableReopenExact:true,portableHash:createHash('sha256').update(portable).digest('hex'),manifestExact:true,props:manifest.props.length,spawn:scene.spawn.map(v=>v*32+16),clearVisualVariant:clear,crateCrop:[9,6],carry:manifest.player.carry,originalMap:[manifest.width,manifest.height],actionFrameCount:Object.entries(manifest.player.views.down).filter(([k])=>['floor-pickup','floor-putdown','carry-idle','carry-walk'].includes(k)).reduce((n,[,rows])=>n+rows.length,0)},null,2))
 console.log('Prepared actual native Willow carry fixture',manifest.player.carry)
}finally{f.close()}
