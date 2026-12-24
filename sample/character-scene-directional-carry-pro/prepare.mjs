import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {makeDirectionalCarryScene,facings,actionTags} from './fixture.mjs'
import {decode} from '../../core/raster.js'
const out=resolve(process.argv[2]??'output/scene-directional-carry')
fs.mkdirSync(out,{recursive:true})
const f=makeDirectionalCarryScene()
try{
 const saved=f.go('scene.stage.save',{scene:f.directional,name:'Willow Market · three native carry QA'})
 const bytes=target=>Buffer.from(f.go('scene.stage.export',{assetId:saved.assetId,target}).data,'base64')
 const godot=bytes('godot'),phaser=bytes('phaser'),g=unzipSync(godot),p=unzipSync(phaser)
 const m=JSON.parse(Buffer.from(g['scene.json']));assert.deepEqual(g['scene.json'],p['assets/scene.json'])
 for(const d of facings){const profile=m.player.carry.variants[d];assert.deepEqual(decode(Buffer.from(g[profile.image])),f.variants[d].crop);assert.deepEqual(g[profile.image],p['assets/'+profile.image]);fs.writeFileSync(join(out,d+'-ground-crate-native.png'),g[profile.image])}
 const portable=Buffer.from(f.go('project.export_file').data,'base64'),reopened=f.call('project.import_file',{data:portable.toString('base64')}).id
 assert.deepEqual(f.call('asset.inspect',{projectId:reopened,assetId:saved.assetId}).asset.sceneStage,f.directional)
 assert.deepEqual(unzipSync(Buffer.from(f.call('scene.stage.export',{projectId:reopened,assetId:saved.assetId,target:'godot'}).data,'base64')),g)
 f.assertSourceUnchanged()
 const sha=b=>createHash('sha256').update(b).digest('hex')
 fs.writeFileSync(join(out,'godot.zip'),godot);fs.writeFileSync(join(out,'phaser.zip'),phaser);fs.writeFileSync(join(out,'scene-directional-carry.spriteforge'),portable)
 fs.writeFileSync(join(out,'scene-native-preview.png'),g['preview.png'])
 fs.writeFileSync(join(out,'fixture-proof.json'),JSON.stringify({sourceHash:f.sourceHash,sourceUnchanged:true,sceneId:saved.assetId,sourceActor:f.group.down,editableNative:true,portableReopenExact:true,portableHash:sha(portable),manifestExact:true,props:m.props.length,spawn:f.spawn,carry:m.player.carry,world:[m.width,m.height],actionFrameCount:facings.reduce((n,d)=>n+Object.entries(m.player.views[d]).filter(([tag])=>actionTags.includes(tag)).reduce((s,[,v])=>s+v.length,0),0),godotZipHash:sha(godot),phaserZipHash:sha(phaser)},null,2))
 console.log('Prepared three native carry directions',m.player.carry)
}finally{f.close()}
