import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {digest} from '../core/store.js'
import {villageWorld} from './fixtures/village-world.js'
const dir=resolve(process.argv[2]??'output/village-world')
mkdirSync(dir,{recursive:true})
const app=studio({database:':memory:'})
try{
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const version=(await app.call('workspace.inspect')).version
 const p=await call('terrain.world.preview',{recipe:villageWorld})
 const png=Buffer.from(p.data,'base64')
 assert.equal(p.metadata.worldWidth,768);assert.equal(p.metadata.worldHeight,640)
 assert.equal(p.fingerprint,digest(png));assert.equal(p.metadata.crossings.length,1)
 assert.ok(p.metadata.elevatedPath.paintedPixels>1000)
 assert.equal(p.recipe.elevation.lateralRamps.length,2)
 assert.ok(p.recipe.materials.some(r=>r.includes('t')))
 assert.equal((await call('terrain.world.preview',{recipe:p.recipe})).data,p.data)
 const saved=await app.call('terrain.world.save',{recipe:p.recipe,fingerprint:p.fingerprint,expectedVersion:version,name:'Riverbend village terrain'})
 assert.equal(saved.version,version+1)
 assert.equal((await call('terrain.world.open',{assetId:saved.result.assetId})).data,p.data)
 await app.call('history.undo')
 await assert.rejects(call('terrain.world.open',{assetId:saved.result.assetId}))
 const packed=await call('terrain.world.export',{recipe:villageWorld}),files=unzipSync(Buffer.from(packed.data,'base64'))
 assert.deepEqual(Buffer.from(files['world.png']),png)
 assert.ok(files['elevated-path-mask.png'])
 for(const [name,bytes] of Object.entries(files))writeFileSync(join(dir,name),bytes)
 const godot=await call('terrain.world.engine_export',{recipe:villageWorld,target:'godot'}),engine=unzipSync(Buffer.from(godot.data,'base64'))
 assert.deepEqual(engine['world.png'],files['world.png'])
 assert.deepEqual(engine['routing-mask.png'],files['routing-mask.png'])
 mkdirSync(join(dir,'godot'),{recursive:true});for(const [name,bytes] of Object.entries(engine))writeFileSync(join(dir,'godot',name),bytes)
 console.log('Village terrain deterministic/save/open/undo/export/native engine package PASS',JSON.stringify({map:[p.metadata.worldWidth,p.metadata.worldHeight],links:p.metadata.links.length,crossings:p.metadata.crossings.length}))
}finally{await app.close()}
