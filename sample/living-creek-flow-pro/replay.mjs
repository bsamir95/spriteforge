import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../sdk.js'
import {prepareWorldWaterMotion,worldWaterMotionAtlas} from '../../core/world-water-motion.js'
import {digest} from '../../core/store.js'
import {decode,png,blit,bitmap} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const out=resolve(process.argv[2]??'output/living-creek-proof')
mkdirSync(out,{recursive:true})
const write=(name,bytes)=>writeFileSync(join(out,name),bytes)
const app=studio({database:':memory:'})
const source=readFileSync('sample/blank-asset-benchmark/botany/botany.spriteforge')
try{
 const original=JSON.parse(readFileSync('tests/fixtures/living-creek-flow-recipe.json'))
 const mixed={...original,water:{...original.water,motionProfile:'mixed-flow-v1'}}
 const project=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const call=async(tool,args={})=>(await app.call(tool,{projectId:project,...args})).result
 const before=await call('terrain.world.preview',{recipe:original}),after=await call('terrain.world.preview',{recipe:mixed})
 assert.equal(before.data,after.data)
 assert.equal(before.fingerprint,after.fingerprint)
 const map=await call('terrain.world.save',{recipe:after.recipe,fingerprint:after.fingerprint,name:'Creek and secluded pond',expectedVersion:(await app.call('workspace.inspect',{projectId:project})).version})
 const ws=await call('workspace.inspect'),assets=Object.fromEntries(ws.assets.map(a=>[a.tags.at(-1),a]))
 const node=(x,y)=>after.metadata.anchors.find(n=>n.x===x&&n.y===y).pixel
 const placements=[]
 const add=(asset,cell)=>{const [x,y]=node(...cell);placements.push({assetId:asset.id,x,y,anchor:asset.anchor?[Math.round(asset.anchor[0]*asset.width),Math.round(asset.anchor[1]*asset.height)]:[asset.width>>1,asset.height]})}
 console.log(ws.assets.map(a=>[a.name,a.tags.at(-1)]))
 for(const [tag,cell] of [['willow',[1,6]],['birch',[10,3]],['summer',[3,9]],['birch',[1,8]],['willow',[8,9]],['dead',[5,8]]]) add(assets[tag],cell)
 for(const [name,cell] of [['cattail-reeds',[6,6]],['shore-stones',[11,6]],['driftwood',[9,9]],['cattail-reeds',[7,8]]]){
   const file='sample/blank-asset-benchmark/wetland/'+name+'.sfasset.zip'
   const data=readFileSync(file).toString('base64'),verified=await call('editable_asset.preview',{data});const imported=await call('editable_asset.restore',{data,fingerprint:verified.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:project})).version})
   add((await call('asset.inspect',{assetId:imported.assetId})).asset,cell)
 }
 const scene={mapId:map.assetId,spawn:[1,9],props:placements,blocked:[],worldGraph:{waterMotion:true}}
 const preview=await call('scene.stage.preview',{scene})
 const saved=await call('scene.stage.save',{name:'Living creek — original scene',scene,expectedVersion:(await app.call('workspace.inspect',{projectId:project})).version})
 const archived=await call('project.export_file',{assetIds:[saved.assetId]})
 const imported=await app.call('project.import_file',{data:archived.data})
 assert.equal((await app.call('scene.stage.preview',{projectId:imported.result.id,assetId:saved.assetId})).result.data,preview.data)
 const a=prepareWorldWaterMotion(original),b=prepareWorldWaterMotion(mixed)
 const A=worldWaterMotionAtlas(a),B=worldWaterMotionAtlas(b)
 const sourceWide=a.water.ripples.filter(r=>r.kind!=='short-flow')
 assert.deepEqual(b.water.ripples.filter(r=>r.kind!=='short-flow'),sourceWide)
 const report={staticHash:before.fingerprint,routingHash:digest(png(a.world.routing)),loopFrames:6,legacyWide:sourceWide.length,mixedShort:b.water.ripples.filter(r=>r.kind==='short-flow').length,nativeProps:placements.length,selectedProjectReopen:true,frames:[]}
 const godot=unzipSync(Buffer.from((await call('scene.stage.export',{assetId:saved.assetId,target:'godot'})).data,'base64'))
 const phaser=unzipSync(Buffer.from((await call('scene.stage.export',{scene:{...scene,worldGraph:{}},target:'phaser'})).data,'base64'))
 assert.deepEqual(godot['routing-mask.png'],phaser['routing-mask.png'])
 const overlay=decode(Buffer.from(godot['scene-overlay.png']))
 const sceneA=[],sceneB=[]
 for(let i=0;i<6;i++){
   const x=A.frames[i],y=B.frames[i],changed=[]
   for(let k=0;k<x.w*x.h;k++)if(x.data.readUInt32BE(k*4)!==y.data.readUInt32BE(k*4)){assert.equal(b.mask.data[k*4],255);changed.push(k)}
   const [ca,cb]=[x,y].map(frame=>blit(blit(bitmap(frame.w,frame.h),frame),overlay))
   sceneA.push(ca);sceneB.push(cb)
   report.frames.push({frame:i,changedPixels:changed.length,opaqueChanged:changed.filter(k=>overlay.data[k*4+3]===255).length,legacyHash:digest(x.data),mixedHash:digest(y.data)})
 }
 const board=bitmap(a.world.image.w*2,a.world.image.h)
 blit(board,sceneA[2],0,0);blit(board,sceneB[2],a.world.image.w,0)
 write('native-a-b.png',png(board));write('scene-native.png',Buffer.from(preview.data,'base64'));write('world-native.png',Buffer.from(after.data,'base64'))
 write('motion-mask.png',png(b.mask))
 const masks=bitmap(a.world.image.w*2,a.world.image.h)
 blit(masks,a.mask,0,0);blit(masks,b.mask,a.world.image.w,0);write('motion-mask-a-b.png',png(masks))
 write('proof.json',JSON.stringify(report,null,2)+'\n')
 for(const [key,files] of [['godot',godot],['phaser',phaser]]){
   const dir=join(out,key);mkdirSync(dir,{recursive:true})
   for(const [name,data] of Object.entries(files))writeFileSync(join(dir,name),data)
 }
 write('scene.spriteforge',Buffer.from(archived.data,'base64'))
 console.log(report)
}finally{await app.close()}
