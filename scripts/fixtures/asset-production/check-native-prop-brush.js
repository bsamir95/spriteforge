import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
import {unzipSync} from 'fflate'

const config=JSON.parse(await readFile(process.argv[2],'utf8')),out=resolve(process.argv[3]??'output/native-prop-brush')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const {id:projectId}=(await app.call('project.import_file',{data:(await readFile(config.project)).toString('base64')})).result
 const call=(tool,args={})=>app.call(tool,{projectId,...args})
 const frozen=JSON.parse(await readFile(config.review,'utf8'))
 const prev=JSON.parse(await readFile(config.priorManifest,'utf8'))
 const ids=new Map([...frozen.items,...prev.kitReview.items].map(r=>[r.name,r.assetId]))
 const sources=new Map(),meta=new Map()
 for(const name of [...new Set([...config.members,...config.fixed.map(x=>x.name)])]){
  const assetId=ids.get(name);assert.ok(assetId,'Missing native artwork '+name)
  const asset=(await call('asset.inspect',{assetId})).result.asset
  const anchor=asset.pivot.map((n,i)=>Math.round(n*(i?asset.height:asset.width)))
  let collisionFootprints
  if(asset.collision){
   const c=asset.collision
   // Explicit integer-centered footprint contained within native authored foot.
   const even=n=>Math.min(64,n>1?n-n%2:n)
   collisionFootprints=[{dx:Math.floor(c.x+c.width/2)-anchor[0],dy:Math.floor(c.y+c.height/2)-anchor[1],width:even(c.width),height:even(c.height)}]
  }
  meta.set(name,{assetId,anchor,...(collisionFootprints?{collisionFootprints}:{})})
  sources.set(assetId,(await call('render.preview',{assetId})).result.data)
 }
 const terrain={materialPair:'grass-soil',surface:'natural',preset:'project',seed:73,grid:config.grid}
 const mapId=(await call('tileset.save',{...terrain,name:'Prop brush · fixed native ground'})).result.assetId
 const baselineScene={mapId,spawn:config.spawn,blocked:config.blocked??[],props:config.fixed.map(({name,x,y})=>({...meta.get(name),x,y}))}
 const base=await call('scene.stage.preview',{scene:baselineScene})
 const savedBase=await call('scene.stage.save',{scene:baselineScene,name:'Quarry clearing · before brush',expectedVersion:base.version})
 const args={assetId:savedBase.result.assetId,members:config.members.map(x=>meta.get(x)),...config.brush}
 const result=await call('scene.prop_brush.preview',args)
 const p=result.result
 assert.equal(result.version,savedBase.version,'brush preview must not write')
 const next=p.scene,newProps=next.props.slice(baselineScene.props.length)
 assert.deepEqual(next.props.slice(0,baselineScene.props.length),baselineScene.props)
 assert.equal(next.mapId,mapId)
 assert.deepEqual(next.spawn,baselineScene.spawn)
 assert.deepEqual(next.blocked,baselineScene.blocked)
 assert.ok(newProps.length>=config.minAccepted,'Brush produced too few valid placements: '+newProps.length)
 assert.ok(new Set(newProps.map(x=>x.assetId)).size>=2,'Expected real authored family variants')
 // Independently check actual placement constraints, not only the tool report.
 const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const box=(p,f)=>({left:p.x+f.dx-f.width/2,right:p.x+f.dx+f.width/2,top:p.y+f.dy-f.height/2,bottom:p.y+f.dy+f.height/2})
 const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
 const all=next.props
 for(let i=baselineScene.props.length;i<all.length;i++){
  const prop=all[i],f=prop.collisionFootprints[0],b=box(prop,f)
  assert.ok(near(prop,{x:config.spawn[0]*32+16,y:config.spawn[1]*32+16})>5)
  const x0=Math.floor(b.left/32),x1=Math.ceil(b.right/32)-1
  const y0=Math.floor(b.top/32),y1=Math.ceil(b.bottom/32)-1
  assert.ok(x0>=0&&y0>=0&&x1<config.grid[0].length&&y1<config.grid.length)
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   assert.ok(config.brush.allowedTerrain.includes(config.grid[y][x]),'footprint touches excluded terrain')
   assert.ok(!(config.blocked??[]).some(([bx,by])=>bx===x&&by===y),'footprint touches blocked cell')
  }
  for(let j=0;j<i;j++){
   const previous=all[j]
   assert.ok(near(prop,previous)>=config.brush.minSpacing,'spacing violated')
   for(const prevFoot of previous.collisionFootprints??[])assert.ok(!intersects(b,box(previous,prevFoot)),'colliders overlap')
  }
 }
 const repeat=await call('scene.prop_brush.preview',args)
 assert.equal(repeat.result.data,p.data)
 assert.deepEqual(repeat.result.scene,p.scene)
 const alternate=await call('scene.prop_brush.preview',{...args,seed:args.seed+1})
 assert.notDeepEqual(alternate.result.scene,p.scene,'alternate demonstration seed did not change layout')
 const saved=await call('scene.stage.save',{scene:p.scene,name:'Quarry clearing · authored prop brush',expectedVersion:result.version})
 assert.equal(saved.version,result.version+1)
 await call('history.undo')
 await assert.rejects(call('scene.stage.preview',{assetId:saved.result.assetId}))
 assert.equal((await call('scene.stage.preview',{assetId:savedBase.result.assetId})).result.data,base.result.data)
 await call('history.redo')
 const after=await call('scene.stage.preview',{assetId:saved.result.assetId})
 assert.equal(after.result.data,p.data)
 for(const [assetId,data] of sources)assert.equal((await call('render.preview',{assetId})).result.data,data)
 const before=decode(Buffer.from(base.result.data,'base64')),finished=decode(Buffer.from(after.result.data,'base64'))
 const board=bitmap(before.w*2+8,before.h)
 blit(board,before,0,0);blit(board,finished,before.w+8,0)
 await writeFile(join(out,'quarry-before.png'),Buffer.from(base.result.data,'base64'))
 await writeFile(join(out,'quarry-after-native.png'),Buffer.from(after.result.data,'base64'))
 await writeFile(join(out,'quarry-after-2x.png'),png(resize(finished,finished.w*2,finished.h*2)))
 await writeFile(join(out,'quarry-comparison.png'),png(board))
 // Deliberately regular equal-count comparator uses original slate at
 // author-specified positions; only an illustrative repeated baseline.
 const regularProps=config.regular.slice(0,newProps.length).map(([x,y])=>({...meta.get(config.members[0]),x,y}))
 const regular=await call('scene.stage.preview',{scene:{...baselineScene,props:[...baselineScene.props,...regularProps]}})
 const regularBoard=bitmap(before.w*2+8,before.h)
 blit(regularBoard,decode(Buffer.from(regular.result.data,'base64')),0,0);blit(regularBoard,finished,before.w+8,0)
 await writeFile(join(out,'quarry-regular-comparison.png'),png(regularBoard))
 for(const type of ['godot','phaser']){
  const r=await call('scene.stage.export',{assetId:saved.result.assetId,target:type})
  const zip=Buffer.from(r.result.data,'base64'),entries=unzipSync(zip),prefix=type==='phaser'?'assets/':''
  const manifest=JSON.parse(Buffer.from(entries[prefix+'scene.json']).toString())
  assert.equal(manifest.props.length,all.length)
  for(const [i,q] of manifest.props.entries()){
   const expected=all[i]
   assert.deepEqual(q.anchor,expected.anchor)
   assert.deepEqual(q.collisionFootprints,expected.collisionFootprints)
   assert.deepEqual(Buffer.from(entries[prefix+q.image]),Buffer.from(sources.get(expected.assetId),'base64'))
  }
  await writeFile(join(out,'quarry-after-'+type+'.zip'),zip)
 }
 const project=(await call('project.export_file')).result.data
 await writeFile(join(out,'quarry-brush.spriteforge'),Buffer.from(project,'base64'))
 const reopened=(await app.call('project.import_file',{data:project})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.result.assetId})).result.data,after.result.data)
 const {data,...plan}=p
 await writeFile(join(out,'quarry-plan.json'),JSON.stringify({args,baseline:baselineScene,plan,newProps,originalAssetId:savedBase.result.assetId,savedAssetId:saved.result.assetId,deterministic:true,sourcePreserved:true},null,2))
 console.log(JSON.stringify({requested:config.brush.requestedCount,placed:newProps.length,existing:baselineScene.props.length,variants:new Set(newProps.map(x=>x.assetId)).size,sourcePreserved:true},null,2))
}finally{app.close()}
