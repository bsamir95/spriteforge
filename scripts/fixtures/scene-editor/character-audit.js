import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {makeSceneDemo} from './demo.js'

const output=process.argv[2] ?? 'output/character-audit'
const app=studio({database:':memory:'})
try {
  const {call,scene}=await makeSceneDemo(app)
  const options={motion:'modular-study',facing:'all',actionPack:'extended'}
  const farmer=await call('generator.create_character',{...options,archetype:'farmer'})
  const knight=await call('generator.create_character',{...options,archetype:'temple-knight'})
  scene.player={assetId:farmer.assetId}
  const {assetId}=await call('scene.stage.save',{scene,name:'Four-direction farm proof'})
  const before=unzipSync(Buffer.from((await call('scene.stage.export',{assetId})).data,'base64'))
  for(const [direction,id] of Object.entries(farmer.directionSet.members)){
    await call('character.swap_attachment',{assetId:id,sourceAssetId:knight.directionSet.members[direction],slot:'headwear'})
  }
  await mkdir(output,{recursive:true})
  for(const target of ['godot','phaser']){
    const result=await call('scene.stage.export',{assetId,target})
    const zip=Buffer.from(result.data,'base64')
    const files=unzipSync(zip)
    const prefix=target==='phaser'?'assets/':''
    assert.deepEqual(files[prefix+'scene.json'],before['scene.json'],'wardrobe swap must not change the scene or clip layout')
    const {player}=JSON.parse(Buffer.from(files[prefix+'scene.json']))
    for(const view of Object.values(player.views))
      assert.notDeepEqual(files[prefix+view.idle[0].image],before[view.idle[0].image])
    await writeFile(join(output,'farm-'+target+'.zip'),zip)
  }
  await writeFile(join(output,'farm-preview.png'),Buffer.from((await call('scene.stage.preview',{assetId})).data,'base64'))
  await writeFile(join(output,'farm.spriteforge'),Buffer.from((await call('project.export_file')).data,'base64'))
  console.log('Four-direction farmer exported in both engines after helmet swap; geometry, clips and events unchanged.')
} finally {await app.close()}
