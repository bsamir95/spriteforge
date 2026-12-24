import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {makeFieldScene,facings,fieldTags} from './fixture.mjs'
import {decode,png} from '../../core/raster.js'
const out=resolve(process.argv[2]??'output/scene-field')
fs.mkdirSync(out,{recursive:true})
const f=makeFieldScene()
try{
 const saved=f.go('scene.stage.save',{scene:f.field,name:'Willow Market · native field QA'})
 const bytes=target=>Buffer.from(f.go('scene.stage.export',{assetId:saved.assetId,target}).data,'base64')
 const godot=bytes('godot'),phaser=bytes('phaser'),g=unzipSync(godot),p=unzipSync(phaser)
 const m=JSON.parse(Buffer.from(g['scene.json']));assert.deepEqual(g['scene.json'],p['assets/scene.json'])
 for(const [path,im] of [[m.player.field.dugImage,f.art.dugImage],[m.player.field.wetImage,f.art.wetImage]]){assert.deepEqual(decode(Buffer.from(g[path])),im);assert.deepEqual(g[path],p['assets/'+path]);fs.writeFileSync(join(out,path),g[path])}
 fs.writeFileSync(join(out,'field-bare.png'),png(f.baseCell))
 const portable=Buffer.from(f.go('project.export_file').data,'base64'),reopened=f.call('project.import_file',{data:portable.toString('base64')}).id
 assert.deepEqual(f.call('asset.inspect',{projectId:reopened,assetId:saved.assetId}).asset.sceneStage,f.field)
 for(const [target,z] of [['godot',g],['phaser',p]])assert.deepEqual(unzipSync(Buffer.from(f.call('scene.stage.export',{projectId:reopened,assetId:saved.assetId,target}).data,'base64')),z)
 f.assertSourceUnchanged()
 const sha=b=>createHash('sha256').update(b).digest('hex')
 fs.writeFileSync(join(out,'godot.zip'),godot);fs.writeFileSync(join(out,'phaser.zip'),phaser);fs.writeFileSync(join(out,'scene-field.spriteforge'),portable)
 fs.writeFileSync(join(out,'scene-native-preview.png'),g['preview.png'])
 fs.writeFileSync(join(out,'fixture-proof.json'),JSON.stringify({sourceHash:f.sourceHash,sourceUnchanged:true,sceneId:saved.assetId,sourceActor:f.group.down,editableNative:true,portableReopenExact:true,portableHash:sha(portable),manifestExact:true,props:m.props.length,spawn:f.spawn,field:m.player.field,fieldArtHashes:f.art.hashes,world:[m.width,m.height],actionFrameCount:facings.reduce((n,d)=>n+Object.entries(m.player.views[d]).filter(([tag])=>fieldTags.includes(tag)).reduce((s,[,v])=>s+v.length,0),0),godotZipHash:sha(godot),phaserZipHash:sha(phaser)},null,2))
 console.log('Prepared native field scene',m.player.field)
}finally{f.close()}
