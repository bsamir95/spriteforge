import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../sdk.js'
import {renderWorld,worldExample} from '../core/terrain-world.js'
import {decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'

const output=resolve(process.argv[2]??'output/terrain-pro-integration')
mkdirSync(output,{recursive:true})
const app=studio({database:':memory:'})
try {
 let recipe={...worldExample,decoration:'meadow',materialArt:'organic'}
 const start=(await app.call('workspace.inspect')).version
 const call=async(tool,args)=>(await app.call(tool,args)).result
 // Safe, deliberately distinct sample patches; terrain safety is enforced by the core.
 for(const stroke of [
  {kind:'soil',points:[[6,11],[7,11],[8,11]],radius:1},
  {kind:'gravel',points:[[10,9],[10,10],[10,11]]},
  {kind:'flagstone',points:[[16,2],[17,2],[18,2]]},
 ]) recipe=(await call('terrain.world.material_stroke',{recipe,stroke})).recipe
 const p=await call('terrain.world.preview',{recipe})
 const w=renderWorld(recipe)
 assert.equal(w.metadata.worldWidth,640);assert.equal(w.metadata.worldHeight,448)
 assert.ok(w.decorationMask)
 for(let y=0;y<w.metadata.worldHeight;y++)for(let x=0;x<w.metadata.worldWidth;x++){
   if(recipe.materials[y>>5][x>>5]!=='g')assert.equal(w.decorationMask.data[((y+w.metadata.originY)*w.image.w+x)*4+3],0)
 }
 assert.equal((await app.call('workspace.inspect')).version,start)
 const saved=await app.call('terrain.world.save',{recipe,fingerprint:p.fingerprint,name:'Terrain Pro mixed',expectedVersion:start})
 assert.equal(saved.version,start+1)
 const opened=await call('terrain.world.open',{assetId:saved.result.assetId})
 assert.equal(opened.data,p.data)
 await app.call('history.undo')
 await assert.rejects(call('terrain.world.open',{assetId:saved.result.assetId}))
 const pack=await call('terrain.world.export',{recipe}),files=unzipSync(Buffer.from(pack.data,'base64'))
 assert.equal(Buffer.from(files['world.png']).toString('base64'),p.data)
 assert.ok(files['decoration-mask.png'])
 for(const [name,bytes] of Object.entries(files))writeFileSync(join(output,name),bytes)
 writeFileSync(join(output,'terrain-pro-world.zip'),Buffer.from(pack.data,'base64'))
 const motion=await call('terrain.world.motion_export',{recipe})
 const mf=unzipSync(Buffer.from(motion.data,'base64')),meta=JSON.parse(Buffer.from(mf['world-motion.json']))
 assert.equal(meta.frameCount,6)
 assert.deepEqual(Buffer.from(mf['routing-mask.png']),Buffer.from(files['routing-mask.png']))
 for(const [name,bytes] of Object.entries(mf))writeFileSync(join(output,name),bytes)
 writeFileSync(join(output,'terrain-pro-motion.zip'),Buffer.from(motion.data,'base64'))
 for(const target of ['godot','tiled','phaser']){
   const engine=await call('terrain.world.engine_export',{recipe,target})
   const ef=unzipSync(Buffer.from(engine.data,'base64'))
   assert.deepEqual(Buffer.from(ef['world.png']),Buffer.from(files['world.png']))
   assert.deepEqual(Buffer.from(ef['routing-mask.png']),Buffer.from(files['routing-mask.png']))
   mkdirSync(join(output,target),{recursive:true});for(const [name,bytes] of Object.entries(ef))writeFileSync(join(output,target,name),bytes)
 }
 console.log('Terrain Pro integrated source, saved replay, masks, motion and 3 exports: PASS',JSON.stringify({dimensions:[w.image.w,w.image.h],materials:recipe.materials.length,decoration:w.metadata.decoration.stats,frames:meta.frameCount,links:w.metadata.links.length}))
} finally {await app.close()}
