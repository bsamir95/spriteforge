import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'

const root=resolve(process.argv[2]??'sample/asset-production-pro/pilot8-terrain-variants')
const out=resolve(process.argv[3]??root)
const old=resolve('sample/asset-production-pro/pilot7-desert')
const bytes=s=>Buffer.from(s,'base64')
const sha=b=>createHash('sha256').update(b).digest('hex')
const config=JSON.parse(await readFile(join(root,'variants.json'),'utf8'))
const baseline=JSON.parse(await readFile(join(old,'proof.json'),'utf8'))
await mkdir(out,{recursive:true})
const write=(name,data)=>writeFile(join(out,name),data)
const app=studio({database:':memory:'})
try {
 const projectId=(await app.call('project.import_file',{data:(await readFile(join(old,'saffron-courtyard.spriteforge'))).toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args})
 const go=async(tool,args={})=>(await run(tool,args)).result
 const original=await go('scene.stage.preview',{assetId:baseline.savedId})
 assert.equal(sha(bytes(original.data)),baseline.sha256)
 const primary={foregroundAssetId:baseline.records.flagstone.assetId,backgroundAssetId:baseline.records.sand.assetId,variants:true}
 const variants={foregroundVariantAssetIds:[],backgroundVariantAssetIds:[]}
 const restored=[]
 for(const [material,files] of Object.entries(config)){
   for(const name of files){
     const raw=await readFile(join(root,name+'.sfasset.zip'))
     const preview=await run('editable_asset.preview',{data:raw.toString('base64')})
     assert.deepEqual(bytes(preview.result.data),await readFile(join(root,name+'.png')))
     const {assetId}=await go('editable_asset.restore',{data:raw.toString('base64'),fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
     assert.equal((await go('render.preview',{assetId})).data,preview.result.data)
     variants[material+'VariantAssetIds'].push(assetId)
     restored.push({material,name,assetId,sha:sha(bytes(preview.result.data))})
   }
 }
 const baseTiles={...primary,...variants}
 const mappings={}
 for(const [name,grid] of [
  ['courtyard',baseline.grid],
  ['sand',Array(32).fill('0'.repeat(32))],
  ['stone',Array(32).fill('1'.repeat(32))],
  ['mixed',Array.from({length:32},(_,y)=>Array.from({length:32},(_,x)=> {
    const center=15+Math.round(5*Math.sin(y*.31))
    return Math.abs(x-center)<6||Math.abs(y-15)<2||((x-7)**2+(y-7)**2<14)?'1':'0'
  }).join(''))]
 ]){
  const v=(await run('workspace.inspect')).version
  const prev=await run('tileset.preview',{baseTiles:primary,grid})
  const next=await run('tileset.preview',{baseTiles,grid})
  assert.equal(v,next.version)
  assert.equal(next.result.validation.seams,0)
  assert.equal(next.result.tileset.authored.distribution,'neighbor')
  assert.deepEqual(next.result,(await go('tileset.preview',{baseTiles,grid})))
  assert.deepEqual(next.result.map.grid,grid)
  await write(name+'-before.png',bytes(prev.result.data))
  await write(name+'-after.png',bytes(next.result.data))
  mappings[name]={before:prev.result.map,after:next.result.map,tileset:next.result.tileset,validation:next.result.validation}
 }
 const grid=baseline.grid
 const {assetId:mapId}=await go('tileset.save',{baseTiles,grid,name:'Saffron Courtyard · varied authored terrain'})
 const fresh=await go('tileset.preview',{assetId:mapId})
 assert.deepEqual(fresh.map,mappings.courtyard.after)
 const mapZip=await go('tileset.export',{assetId:mapId})
 await write('varied-tileset.zip',bytes(mapZip.data))
 const {assetId:importedMapId}=await go('tileset.import',{data:mapZip.data})
 assert.deepEqual((await go('tileset.preview',{assetId:importedMapId})).map,fresh.map)
 const scene={...original.scene,mapId}
 const draft=await run('scene.stage.preview',{scene})
 const {assetId:sceneId}=await go('scene.stage.save',{scene,name:'Saffron Courtyard · varied ground',expectedVersion:draft.version})
 const result=await go('scene.stage.preview',{assetId:sceneId})
 assert.equal(result.data,draft.result.data)
 assert.deepEqual(result.scene.props,original.scene.props)
 assert.deepEqual(result.scene.spawn,original.scene.spawn)
 assert.equal((await go('scene.stage.preview',{assetId:baseline.savedId})).data,original.data)
 await write('courtyard-scene-before.png',bytes(original.data))
 await write('courtyard-scene-after.png',bytes(result.data))
 const before=decode(bytes(original.data)),after=decode(bytes(result.data))
 const board=bitmap(before.w*2+8,before.h)
 blit(board,before,0,0);blit(board,after,before.w+8,0)
 await write('courtyard-side-by-side.png',png(board))
 for(const type of ['godot','phaser']){
   const result=await go('scene.stage.export',{assetId:sceneId,target:type})
   const archive=bytes(result.data)
   const files=unzipSync(archive), prefix=type==='phaser'?'assets/':''
   assert.deepEqual(JSON.parse(Buffer.from(files[prefix+'map.json'])).cells,fresh.map.cells)
   await write('varied-scene-'+type+'.zip',archive)
 }
 const file=await go('project.export_file')
 await write('varied-courtyard.spriteforge',bytes(file.data))
 const newId=(await app.call('project.import_file',{data:file.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:newId,assetId:sceneId})).result.data,result.data)
 assert.deepEqual((await app.call('tileset.preview',{projectId:newId,assetId:mapId})).result.map,fresh.map)
 await write('proof.json',JSON.stringify({baselineSha:baseline.sha256,sceneSha:sha(bytes(result.data)),sceneId,mapId,restored,mappings,exactZip:true,exactProject:true,unchangedOriginal:true,unchangedPropsAndSpawn:true},null,2)+'\n')
 console.log('Original scene preserved. Four maps deterministic, native project and ZIP round trip passed; same 15 props, new texture variants.')
} finally {app.close()}
