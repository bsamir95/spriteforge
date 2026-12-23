import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {Engine} from '../core/index.js'
import {decode,bounds} from '../core/raster.js'
import {expectedPlan,assertLogicalPlan,exactRects} from './fixtures/pilot15-building-qa/oracle.js'

// Unseen asymmetric L/T unions, not renderer examples or test snapshots.
const L={width:6,height:4,rooms:[
 {id:'hall',x:0,y:0,width:4,height:2,roof:'gable-x',wallHeight:28},
 {id:'wing',x:4,y:1,width:2,height:3,roof:'gable-y',wallHeight:24},
 {id:'entry',x:2,y:2,width:2,height:1,roof:'shed',kind:'porch',wallHeight:20}
]}
const T={width:5,height:4,rooms:[
 {id:'main',x:0,y:0,width:5,height:2,roof:'hip',wallHeight:24},
 {id:'stem',x:2,y:2,width:1,height:2,roof:'flat',wallHeight:20},
 {id:'deck',x:1,y:2,width:1,height:1,roof:'flat',kind:'terrace',wallHeight:12}
]}
const sha=b=>createHash('sha256').update(b).digest('hex')
function envFixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,`${tool}: ${r.error?.message}`);return r}
 const ver=()=>call('workspace.inspect').version
 // Existing unrelated native artwork is a canary for source mutation.
 const unrelated=call('asset.create',{name:'Unrelated preserved item',width:16,height:16}).result.asset
 call('draw.stroke',{assetId:unrelated.id,layerId:unrelated.layers[0].id,kind:'line',color:'#4d4537',points:[[2,2],[9,11]]})
 const oldAsset=call('asset.inspect',{assetId:unrelated.id}).result.asset
 const oldPng=call('render.preview',{assetId:unrelated.id}).result.data
 const unchanged=()=>{assert.deepEqual(call('asset.inspect',{assetId:unrelated.id}).result.asset,oldAsset);assert.equal(call('render.preview',{assetId:unrelated.id}).result.data,oldPng)}
 return {e,call,ver,unchanged}
}
// Actual public contract wrapped once settled.
const recipeFor=(plan,facade='plaster',seed=71,roofPitch=8)=>({name:'Adversarial '+plan.rooms[0].id,plan,appearance:{facade,seed,roofPitch,cellSize:16}})
function assertProjectedGeometry(p,sourcePlan){
 const expected=expectedPlan(sourcePlan),m=p.metadata,pr=m.projection
 const S=p.recipe.appearance.cellSize
 assert.equal(pr.cellSize,S);assert.equal(pr.depthStep,S/2);assert.equal(pr.depthSkew,S/4)
 assert.ok(pr.offset.every(Number.isInteger))
 const [ox,oy]=pr.offset,project=(x,y)=>[ox+x*S-y*S/4,oy+y*S/2]
 // Independently derive row-midpoint axis-aligned cell strips from input
 // occupancy (explicitly approximate the skewed polygon; no false exact-physics claim).
 const projected=[]
 for(const c of expected.occupied.values())if(c.kind==='room'){
  projected.push({x:project(c.x,c.y+.5)[0],y:project(c.x,c.y)[1],width:S,height:S/2})
 }
 assert.deepEqual(exactRects(p.collisionRects),exactRects(projected),'native collision row strips cover enclosed rooms, not porch/terrace')
 assert.deepEqual(exactRects(m.logicalCollisionRects),expected.enclosed)
 const invertPoly=poly=>{
  assert.equal(poly.length,4)
  const points=poly.map(([x,y])=>{const Y=(y-oy)/(S/2),X=(x-ox+Y*S/4)/S;assert.ok(Number.isInteger(X)&&Number.isInteger(Y),'footprint polygon vertex lies off native projected cell lattice');return [X,Y]})
  const [x,y]=points[0],w=points[1][0]-x,h=points[3][1]-y
  assert.deepEqual(points,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]])
  return {x,y,width:w,height:h}
 }
 assert.deepEqual(exactRects(m.footprintPolygons.map(invertPoly)),new Set(expected.occupied.keys()))
 assert.deepEqual(exactRects(m.collisionPolygons.map(invertPoly)),expected.enclosed)
 const allRoofCells=new Set(),unionGroups=[]
 // Independent BFS of roof-adjacent cells sharing kind/type/height.
 for(const c of expected.occupied.values())if(c.kind!=='terrace'&&!allRoofCells.has(`${c.x},${c.y}`)){
  const group=[],q=[c];allRoofCells.add(`${c.x},${c.y}`)
  for(let i=0;i<q.length;i++){
   const v=q[i];group.push(`${v.x},${v.y}`)
   for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
    const k=`${v.x+dx},${v.y+dy}`,n=expected.occupied.get(k)
    if(n&&n.kind===c.kind&&n.roof===c.roof&&n.wallHeight===c.wallHeight&&!allRoofCells.has(k)){allRoofCells.add(k);q.push(n)}
   }
  }
  unionGroups.push(group.sort().join(';'))
 }
 assert.deepEqual(m.roofGroups.map(g=>g.cells.map(c=>c.join(',')).sort().join(';')).sort(),unionGroups.sort())
 const dirs={n:[0,-1],e:[1,0],s:[0,1],w:[-1,0]},doors=m.openings.filter(o=>o.kind==='door')
 assert.equal(doors.length,1);assert.deepEqual(m.doorFoot,doors[0].foot)
 if(sourcePlan.rooms.some(r=>r.kind==='porch')){const [x,y]=doors[0].cell;assert.equal(doors[0].side,'s');assert.equal(expected.occupied.get(`${x},${y+1}`)?.kind,'porch','porch entrance should face its attached porch')}

 for(const o of m.openings){
  const [x,y]=o.cell,c=expected.occupied.get(`${x},${y}`),[dx,dy]=dirs[o.side],neighbor=expected.occupied.get(`${x+dx},${y+dy}`)
  assert.ok(c&&c.kind==='room'&&c.roomId===o.roomId,'opening on wrong room/extension')
  assert.ok(!neighbor||neighbor.kind!=='room','opening drawn on enclosed/enclosed interior join')
  assert.ok(o.nativeWidth>0&&o.nativeWidth<S&&o.nativeHeight>0&&o.nativeHeight<=c.wallHeight)
  assert.ok(o.foot[0]>=0&&o.foot[0]<=p.width&&o.foot[1]>=0&&o.foot[1]<=p.height)
 }
}
function assertNativePreview(p){
 const png=decode(Buffer.from(p.data,'base64'))
 assert.deepEqual([png.w,png.h],[p.width,p.height]);assert.ok(p.width>0&&p.height>0&&p.width<=256&&p.height<=256)
 const b=bounds(png);assert.ok(b&&b.w>0&&b.h>0)
 let transparent=0,opaque=0
 for(let i=3;i<png.data.length;i+=4){const a=png.data[i];assert.ok(a===0||a===255,'non-native partial alpha');if(a)opaque++;else transparent++}
 assert.ok(transparent>0&&opaque>0,'constructor must return meaningful transparent native sprite')
 assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=png.w&&b.y+b.h<=png.h)
 return {png,b,hash:sha(png.data)}
}

test('independent unseen logical footprints exactly cover room cells and distinguish porch extents',async()=>{
 const {normalizeBuildingPlan}=await import('../core/building-footprint.js')
 for(const p of [L,T]){
  const normalized=normalizeBuildingPlan(p)
  const expected=assertLogicalPlan(normalized,p)
  assert.ok(expected.exterior.size>0&&expected.joins.size>0)
  assert.deepEqual(normalized,normalizeBuildingPlan({...p,rooms:[...p.rooms].reverse()}),'canonical normalization must ignore room input order')
 }
})

// Authoring and persistence test exercises the actual user entry point. The
// independent expected geometry is derived from the requested rectangles.
test('constructor review, native roof changes, immutable layers and portable recovery',t=>{
 const {e,call,ver,unchanged}=envFixture(t)
 for(const sourcePlan of [L,T]){
  const expected=expectedPlan(sourcePlan),recipe=recipeFor(sourcePlan),version=ver()
  const preview=call('building_constructor.preview',{recipe,expectedVersion:version}).result
  assert.equal(ver(),version)
  const actual=assertNativePreview(preview)
  assertProjectedGeometry(preview,sourcePlan)
  assert.equal(preview.metrics.pixelSha256,actual.hash)
  assert.deepEqual(preview.metrics.bounds,actual.b)
  assert.equal(preview.metrics.cellCount,expected.occupied.size)
  assert.equal(preview.metrics.exposedEdgeCount,expected.exterior.size)
  assert.equal(preview.metrics.joinCount,expected.joins.size)
  assert.equal(preview.metrics.roomCount,sourcePlan.rooms.length)
  assert.ok(preview.pivot[0]>=0&&preview.pivot[0]<=preview.width&&preview.pivot[1]>=0&&preview.pivot[1]<=preview.height)
  assert.ok(preview.collisionRects.length>0)
  // All native blocking rectangles must be non-overlapping, inside the canvas.
  for(const [i,a] of preview.collisionRects.entries()){
   assert.ok(a.x>=0&&a.y>=0&&a.width>0&&a.height>0&&a.x+a.width<=preview.width&&a.y+a.height<=preview.height)
   for(const b of preview.collisionRects.slice(0,i))assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,'overlapping native colliders')
  }
  const repeat=call('building_constructor.preview',{recipe:preview.recipe,expectedVersion:version}).result
  assert.deepEqual(repeat,preview,'normal replay must give exact native pixels and review fingerprint')
  const rerooted={...recipe,plan:{...sourcePlan,rooms:[...sourcePlan.rooms].reverse()}}
  assert.deepEqual(call('building_constructor.preview',{recipe:rerooted,expectedVersion:version}).result,preview,'room ordering must not alter normalized output')
  const changedRoof={...recipe,plan:{...sourcePlan,rooms:sourcePlan.rooms.map((r,i)=>i===0?{...r,roof:r.roof==='flat'?'gable-x':'flat'}:r)}}
  const other=call('building_constructor.preview',{recipe:changedRoof,expectedVersion:version}).result
  assert.notEqual(other.metrics.pixelSha256,actual.hash,'changed roof shape must change native rendered art, not just metadata')
  assert.notEqual(other.fingerprint,preview.fingerprint)
  const newSeed=call('building_constructor.preview',{recipe:{...recipe,appearance:{...recipe.appearance,seed:12345}},expectedVersion:version}).result
  assert.notEqual(newSeed.metrics.pixelSha256,actual.hash,'seed should affect native material art')
  assert.equal(ver(),version);unchanged()
  assert.equal(e.call('building_constructor.apply',{recipe:changedRoof,expectedVersion:version,fingerprint:preview.fingerprint}).ok,false)
  assert.equal(ver(),version);unchanged()
  let rejected=e.call('building_constructor.apply',{recipe,expectedVersion:version,fingerprint:'0'.repeat(64)})
  assert.equal(rejected.ok,false);assert.equal(rejected.error.code,'CONFLICT');assert.equal(ver(),version)
  const saved=call('building_constructor.apply',{recipe:preview.recipe,expectedVersion:version,fingerprint:preview.fingerprint})
  assert.equal(saved.version,version+1)
  const a=saved.result.asset,assetId=saved.result.assetId
  assert.deepEqual([a.width,a.height],[preview.width,preview.height])
  assert.equal(a.layers.length,preview.metrics.layerCount);assert.ok(a.layers.length>=4)
  assert.equal(new Set(a.layers.map(l=>l.id)).size,a.layers.length)
  for(const l of a.layers){assert.equal(l.x,0);assert.equal(l.y,0);assert.equal(l.blend,'normal');assert.equal(l.vector??null,null)}
  assert.deepEqual(a.buildingConstruction.recipe,preview.recipe)
  assert.deepEqual(a.buildingConstruction.collisionRects,preview.collisionRects)
  assert.equal(a.buildingConstruction.originalPixelSha256,actual.hash)
  assert.deepEqual(a.buildingConstruction.originalPivot,preview.pivot)
  assert.deepEqual(a.pivot,[preview.pivot[0]/preview.width,preview.pivot[1]/preview.height])
  if(preview.collisionRects.length>1)assert.equal(a.collision??null,null,'multipart building must not claim one bounding-box collision')
  else assert.deepEqual(a.collision,preview.collisionRects[0])
  assert.equal(call('render.preview',{assetId}).result.data,preview.data);unchanged()
  rejected=e.call('building_constructor.apply',{recipe,expectedVersion:version,fingerprint:preview.fingerprint})
  assert.equal(rejected.ok,false);assert.equal(rejected.error.code,'CONFLICT');assert.equal(ver(),version+1)
  const portable=call('project.export_file').result
  const imported=call('project.import_file',{data:portable.data}).result.id
  const restored=call('asset.inspect',{projectId:imported,assetId}).result.asset
  assert.deepEqual(restored.buildingConstruction,a.buildingConstruction)
  assert.equal(call('render.preview',{projectId:imported,assetId}).result.data,preview.data)
  const pack=call('editable_asset.export',{assetId}).result
  const packPreview=call('editable_asset.preview',{data:pack.data}).result
  assert.equal(packPreview.data,preview.data)
  assert.deepEqual(packPreview.metadata.buildingConstruction,a.buildingConstruction)
  call('history.undo')
  assert.equal(e.call('asset.inspect',{assetId}).ok,false);unchanged()
  call('history.redo')
  assert.equal(call('render.preview',{assetId}).result.data,preview.data)
  assert.deepEqual(call('asset.inspect',{assetId}).result.asset.buildingConstruction,a.buildingConstruction)
  const archived=call('editable_asset.restore',{data:pack.data,fingerprint:packPreview.fingerprint,expectedVersion:ver()}).result
  assert.notEqual(archived.assetId,assetId)
  assert.deepEqual(archived.asset.buildingConstruction,a.buildingConstruction)
  assert.equal(call('render.preview',{assetId:archived.assetId}).result.data,preview.data)
 }
})

test('malformed plans, roof/style and review failures are atomic through public API',t=>{
 const {e,call,ver,unchanged}=envFixture(t)
 const base=recipeFor(T),version=ver(),review=call('building_constructor.preview',{recipe:base,expectedVersion:version}).result
 const r=(id,x,y,width,height,roof='hip')=>({id,x,y,width,height,roof})
 const badPlans=[
  {...T,rooms:[r('same',0,0,2,2),r('same',2,0,2,2)]},
  {...T,rooms:[r('a',0,0,3,2),r('b',2,1,2,2)]},
  {...T,rooms:[r('a',0,0,2,2),r('b',2,2,2,2)]},
  {...T,rooms:[r('a',0,0,1,1),r('b',3,2,2,2)]},
  {...T,rooms:[r('a',4,0,2,2)]},
  {...T,width:9},
  {...T,rooms:[r('a',0,0,3,1),r('b',0,1,1,2),r('c',2,1,1,2),r('d',1,2,1,1)]},
  {...T,rooms:[r('a',0,0,4,2,'not-a-roof')]},
  {...T,rooms:[{...T.rooms[0],wallHeight:49}]},
  {...T,rooms:[{...T.rooms[0],kind:'floating'}]},
  {...T,rooms:[]},
 ]
 const badRecipes=[...badPlans.map(plan=>({...base,plan})),
  {...base,appearance:{...base.appearance,cellSize:32}},
  {...base,appearance:{...base.appearance,roofPitch:99}},
  {...base,appearance:{...base.appearance,seed:-1}},
  {...base,appearance:{...base.appearance,facade:'candy'}},
  {...base,appearance:{...base.appearance,palette:{roof:'#gggggg'}}},
 ]
 for(const recipe of badRecipes){
  const p=e.call('building_constructor.preview',{recipe,expectedVersion:version});assert.equal(p.ok,false,`unexpected valid ${JSON.stringify(recipe)}`)
  const a=e.call('building_constructor.apply',{recipe,expectedVersion:version,fingerprint:review.fingerprint});assert.equal(a.ok,false)
  assert.equal(ver(),version);unchanged()
 }
 assert.equal(e.call('building_constructor.preview',{recipe:base}).ok,false)
 assert.equal(e.call('building_constructor.apply',{recipe:{...base,name:'different reviewed name'},expectedVersion:version,fingerprint:review.fingerprint}).ok,false)
 assert.equal(ver(),version);unchanged()
 // Incompatible style is not silently resampled or projected.
 call('style.update',{patch:{pixelScale:2}})
 const v2=ver();assert.equal(e.call('building_constructor.preview',{recipe:base,expectedVersion:v2}).ok,false)
 assert.equal(ver(),v2);unchanged()
})

test('four further native footprints and strict locked project palette',t=>{
 const {e,call,ver,unchanged}=envFixture(t)
 const room=(id,x,y,width,height,roof,wallHeight=28,kind='room')=>({id,x,y,width,height,roof,wallHeight,kind})
 const cases=[
  {width:4,height:3,rooms:[room('a',0,0,4,3,'gable-x')]},
  {width:5,height:3,rooms:[room('a',0,0,2,3,'gable-y'),room('b',2,1,3,2,'gable-y')]},
  {width:4,height:4,rooms:[room('a',0,0,4,2,'shed'),room('b',2,2,2,2,'hip')]},
  {width:3,height:4,rooms:[room('a',0,0,3,3,'flat'),room('b',1,3,2,1,'flat',12,'terrace')]}
 ]
 const palette=['#302932','#534539','#887554','#c4a879','#e2d3a9','#647d7a']
 call('style.update',{patch:{palette,locked:true}})
 const version=ver(), hashes=new Set()
 for(const [i,plan] of cases.entries()){
  const q=call('building_constructor.preview',{recipe:{...recipeFor(plan,['timber','plaster','stone','plaster'][i],42+i),appearance:{...recipeFor(plan,['timber','plaster','stone','plaster'][i],42+i).appearance,cellSize:i%2?24:16}},expectedVersion:version}).result
  const {png,hash}=assertNativePreview(q);assertProjectedGeometry(q,plan);hashes.add(hash)
  let colors=new Set()
  for(let j=0;j<png.data.length;j+=4)if(png.data[j+3]){
   const color='#'+png.data.subarray(j,j+3).toString('hex');assert.ok(palette.includes(color),color);colors.add(color)
  }
  assert.ok(colors.size>=2,'locked art must not collapse to one flat hue')
 }
 assert.equal(hashes.size,cases.length);assert.equal(ver(),version);unchanged()
})
test('actual constructor SDK CLI REST and compact lean MCP share native preview + reviewed save',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-building-independent-')),database=join(dir,'test.sqlite')
 const {testServer}=await import('../scripts/test-server.js')
 const {call,ver,unchanged}=envFixture(t,database)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},app=studio({database}),client=new Client({name:'building-independent',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const recipe=recipeFor(T,'stone',29,10),expectedVersion=ver(),req={recipe,expectedVersion}
  const local=call('building_constructor.preview',req).result
  assert.deepEqual((await app.call('building_constructor.preview',req)).result,local)
  const cli=spawnSync(process.execPath,['cli.js','building_constructor.preview',JSON.stringify(req)],{encoding:'utf8',env,maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,local)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'building_constructor.preview',args:req})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,local)
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'building_constructor.preview',expectedVersion,args:{recipe}}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent));const images=remote.content.filter(c=>c.type==='image')
  assert.equal(images.length,1,'compact preview must deliver exactly one native image')
  assert.equal(images[0].data,local.data)
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data},local)
  assert.equal(ver(),expectedVersion);unchanged()
  const applied=await client.callTool({name:'system.invoke',arguments:{tool:'building_constructor.apply',expectedVersion,args:{recipe,fingerprint:local.fingerprint}}})
  assert.ok(applied.structuredContent?.ok,JSON.stringify(applied.structuredContent))
  const id=applied.structuredContent.result.assetId
  assert.equal(call('render.preview',{assetId:id}).result.data,local.data)
  assert.equal(ver(),expectedVersion+1);unchanged()
 }finally{await client.close();await server.stop();app.close()}
})
