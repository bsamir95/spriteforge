import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {unzipSync} from 'fflate'

const out=resolve(process.argv[3]??'output/asset-variants')
const config=JSON.parse(await readFile(process.argv[2],'utf8'))
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const old=JSON.parse(await readFile(config.originalManifest,'utf8'))
 const {id:projectId}=(await app.call('project.import_file',{data:(await readFile(config.originalProject)).toString('base64')})).result
 const call=(tool,args={})=>app.call(tool,{projectId,...args})
 const byRole=Object.fromEntries(old.records.map(r=>[r.role,r.assetId]))
 for(const [role,file] of Object.entries(config.variants)){
  const data=(await readFile(file.archive)).toString('base64')
  const p=await call('editable_asset.preview',{data})
  assert.deepEqual(Buffer.from(p.result.data,'base64'),await readFile(file.png))
  byRole[role]=(await call('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})).result.assetId
 }
 const read=async assetId=>(await call('render.preview',{assetId})).result.data
 const sources=new Map(),meta=new Map()
 for(const role of [...new Set([...config.families.flatMap(f=>f.roles),...config.placements.map(x=>x.role)])]){
  const assetId=byRole[role];assert.ok(assetId,'Unknown role '+role)
  const a=(await call('asset.inspect',{assetId})).result.asset
  sources.set(assetId,await read(assetId))
  // Choose an integer-centered rectangle contained inside the authored native
  // collision box; odd dimensions are reduced by one pixel, and dimensions exceeding the scene's 64px bound use a centered inset, rather than
  // extending the body beyond the source foot geometry.
  const anchor=a.pivot.map((n,i)=>Math.round(n*(i?a.height:a.width)))
  const c=a.collision
  let collisionFootprints
  if(c){
   const width=Math.min(64,c.width-(c.width%2&&c.width>1?1:0)),height=Math.min(64,c.height-(c.height%2&&c.height>1?1:0))
   const dx=Math.floor(c.x+c.width/2)-anchor[0],dy=Math.floor(c.y+c.height/2)-anchor[1]
   collisionFootprints=[{dx,dy,width,height}]
   assert.ok(width>=1&&width<=64&&height>=1&&height<=64)
  }
  meta.set(role,{assetId,anchor,...(collisionFootprints?{collisionFootprints}:{})})
 }
 const kit=await call('quality.review_prop_kit',{items:Object.entries(config.review).map(([role,ranges])=>{
  const {shapeReference,...rest}=ranges
  return {assetId:byRole[role],...rest,...(shapeReference?{shapeReference:byRole[shapeReference]}:{})}
 })})
 assert.equal(kit.result.validation.status,'Passed',JSON.stringify(kit.result.validation))
 for(const item of kit.result.items){
  if(item.shapeComparison){
   assert.equal(item.shapeComparison.native.exact,false,'Variant is only a recolor')
   assert.equal(item.shapeComparison.reflected.exact,false,'Variant is only a reflection')
  }
 }
 await writeFile(join(out,'kit-review.json'),JSON.stringify(kit.result,null,2))
 const terrain={materialPair:'grass-soil',surface:'natural',preset:'project',seed:73,grid:config.grid}
 const mapId=(await call('tileset.save',{...terrain,name:'Variation proof · fixed native ground'})).result.assetId
 const scene={mapId,spawn:config.spawn,blocked:[],props:config.placements.map(({role,x,y})=>({...meta.get(role),x,y}))}
 const baseline=await call('scene.stage.preview',{scene})
 const original=await call('scene.stage.save',{scene,name:'Variant proof · original repetitions',expectedVersion:baseline.version})
 const families=config.families.map(({id,roles})=>({id,members:roles.map(r=>meta.get(r))}))
 const args={assetId:original.result.assetId,families,seed:config.seed,maxNeighborDistance:config.maxNeighborDistance}
 const proposal=await call('scene.prop_variants.preview',args)
 assert.equal(proposal.version,original.version,'Preview must not change scene')
 assert.ok(proposal.result.beforeSameNeighborPairs>proposal.result.afterSameNeighborPairs)
 assert.ok(proposal.result.changes.length>0)
 const repeat=await call('scene.prop_variants.preview',args)
 assert.equal(repeat.result.data,proposal.result.data)
 assert.deepEqual(repeat.result.scene,proposal.result.scene)
 const alternate=await call('scene.prop_variants.preview',{...args,seed:config.seed+1})
 assert.notDeepEqual(alternate.result.scene,proposal.result.scene)
 assert.deepEqual(proposal.result.scene.props.map(p=>[p.x,p.y]),scene.props.map(p=>[p.x,p.y]))
 const originalAgain=await call('scene.stage.preview',{assetId:original.result.assetId})
 assert.equal(originalAgain.result.data,baseline.result.data)
 const saved=await call('scene.stage.save',{scene:proposal.result.scene,name:'Variant proof · authored families',expectedVersion:proposal.version})
 assert.equal(saved.version,proposal.version+1)
 await call('history.undo')
 await assert.rejects(call('scene.stage.preview',{assetId:saved.result.assetId}))
 // Original scene remains identical and the change can be redone atomically.
 assert.equal((await call('scene.stage.preview',{assetId:original.result.assetId})).result.data,baseline.result.data)
 await call('history.redo')
 const final=await call('scene.stage.preview',{assetId:saved.result.assetId})
 assert.equal(final.result.data,proposal.result.data)
 for(const [assetId,data] of sources)assert.equal(await read(assetId),data,'Source art changed')
 const before=decode(Buffer.from(baseline.result.data,'base64')),after=decode(Buffer.from(final.result.data,'base64'))
 const board=bitmap(before.w*2+8,before.h)
 blit(board,before,0,0);blit(board,after,before.w+8,0)
 await writeFile(join(out,'variant-before.png'),Buffer.from(baseline.result.data,'base64'))
 await writeFile(join(out,'variant-after-native.png'),Buffer.from(final.result.data,'base64'))
 await writeFile(join(out,'variant-comparison.png'),png(board))
 await writeFile(join(out,'variant-after-2x.png'),png(resize(after,after.w*2,after.h*2)))
 for(const type of ['godot','phaser']){
  const r=await call('scene.stage.export',{assetId:saved.result.assetId,target:type})
  const zip=Buffer.from(r.result.data,'base64'),entries=unzipSync(zip),prefix=type==='phaser'?'assets/':''
  const exported=JSON.parse(Buffer.from(entries[prefix+'scene.json']).toString())
  for(const [i,p] of exported.props.entries()){
   const expected=proposal.result.scene.props[i]
   assert.deepEqual(p.anchor,expected.anchor)
   assert.deepEqual(p.collisionFootprints,expected.collisionFootprints)
   assert.deepEqual(Buffer.from(entries[prefix+p.image]),Buffer.from(sources.get(expected.assetId),'base64'))
  }
  await writeFile(join(out,'variant-after-'+type+'.zip'),zip)
 }
 const project=(await call('project.export_file')).result.data
 await writeFile(join(out,'variant-families.spriteforge'),Buffer.from(project,'base64'))
 const reopened=(await app.call('project.import_file',{data:project})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.result.assetId})).result.data,final.result.data)
 const {data,...plan}=proposal.result
 await writeFile(join(out,'variant-plan.json'),JSON.stringify({seed:args.seed,maxNeighborDistance:args.maxNeighborDistance,baseline:scene,plan,originalAssetId:original.result.assetId,savedAssetId:saved.result.assetId},null,2))
 console.log(JSON.stringify({before:plan.beforeSameNeighborPairs,after:plan.afterSameNeighborPairs,changed:plan.changes.length,usage:plan.usage},null,2))
}finally{app.close()}
