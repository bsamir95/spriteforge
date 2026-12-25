import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync,mkdtempSync,rmSync } from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {Engine} from '../core/index.js'
import {normalizeBuildingPlan} from '../core/building-footprint.js'
import {renderBuilding,BUILDING_PALETTE} from '../core/building-render.js'
import {roofProfileDistance,openingMask,BUILDING_ROOF_FORMS,ROOF_COVER_PALETTES} from '../core/building-architecture.js'
import {bitmap,blit,bounds,decode,png} from '../core/raster.js'
import {testServer} from '../scripts/test-server.js'

const base=(roof='gable-y')=>({width:4,height:3,rooms:[{id:'main',x:0,y:0,width:4,height:3,wallHeight:34,roof}]})
const recipes=JSON.parse(readFileSync(new URL('../sample/night-building-variations/recipes.json',import.meta.url),'utf8'))
const clearanceRecipes=JSON.parse(readFileSync(new URL('../sample/night-building-clearance/recipes.json',import.meta.url),'utf8'))
function composite(r){const im=bitmap(r.width,r.height);for(const l of r.layers)blit(im,l.image,0,0);return im}
const sha=d=>createHash('sha256').update(d).digest('hex'),imageHash=r=>sha(composite(r).data)
const alpha=im=>Buffer.from(Array.from(im.data).filter((v,i)=>i%4===3))
function inspect(r,allowed){
 const im=composite(r),b=bounds(im)
 assert.ok(b&&b.x>0&&b.y>0&&b.x+b.w<im.w&&b.y+b.h<im.h)
 for(let i=3;i<im.data.length;i+=4){assert.ok(im.data[i]===0||im.data[i]===255);assert.ok(r.layers.slice(1).filter(l=>l.image.data[i]).length<=1);if(allowed&&im.data[i])assert.ok(allowed.has(im.data.subarray(i-3,i).toString('hex')))}
 // Flood-fill transparent background independently; closed rooms cannot
 // have isolated transparent holes accidentally introduced by tessellation.
 const seen=new Uint8Array(im.w*im.h),q=[0];seen[0]=1
 for(let i=0;i<q.length;i++){const x=q[i]%im.w,y=Math.floor(q[i]/im.w)
  for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&u<im.w&&v>=0&&v<im.h){const p=v*im.w+u;if(!seen[p]&&!im.data[p*4+3]){seen[p]=1;q.push(p)}}}
 let holes=0;for(let i=0;i<seen.length;i++)if(!seen[i]&&!im.data[i*4+3])holes++
 assert.equal(holes,0,'Closed room has enclosed transparent raster hole')
 for(const l of r.layers)assert.deepEqual([l.image.w,l.image.h],[r.width,r.height])
 return im
}
const render=(p,a={},lock)=>renderBuilding(normalizeBuildingPlan(p),a,lock)
test('new roof profiles have distinct native silhouette, monotonic height, same ridge, no cracks; split union exact',()=>{
 for(const type of ['gambrel-x','gambrel-y','barrel-x','barrel-y']){
  const h=48,ys=Array.from({length:h+1},(_,d)=>roofProfileDistance(type,d,h))
  assert.equal(ys[0],0);assert.equal(ys.at(-1),h);assert.ok(ys.every((v,i)=>i===0||v>=ys[i-1]))
  assert.notEqual(ys[12],12);assert.ok(ys[12]>12);assert.ok(ys[12]-ys[11]>ys[40]-ys[39])
  const a=render(base(type),{seed:9,roofPitch:11,chimney:'none'}),b=render(base(type),{seed:9,roofPitch:11,chimney:'none'})
  const g=render(base(type.endsWith('x')?'gable-x':'gable-y'),{seed:9,roofPitch:11,chimney:'none'})
  const ai=inspect(a),gi=inspect(g)
  // Projection of a curved profile can move the top bound before the
  // world-space ridge (same height). Align by the unchanged ground pivot.
  const anchored=(im,p)=>{const out=[];for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++)if(im.data[(y*im.w+x)*4+3])out.push((x-p[0])+','+(y-p[1]));return out.sort()}
  assert.notDeepEqual(anchored(ai,a.pivot),anchored(gi,g.pivot),'A new roof must change silhouette, not only texture')
  assert.equal(imageHash(a),imageHash(b))
  const split={...base(type),rooms:[{...base(type).rooms[0],id:'a',width:2},{...base(type).rooms[0],id:'b',x:2,width:2}]}
  const c=render(split,{seed:9,roofPitch:11,chimney:'none'})
  assert.equal(c.metadata.roofGroups.length,1);assert.equal(imageHash(c),imageHash(a))
 }
 assert.equal(BUILDING_ROOF_FORMS.length,9)
})
test('room-scoped materials share continuous roof geometry, cover and wall variation are real, classic clay exact',()=>{
 const recipe=base('gable-y'),flat=render(recipe,{seed:11})
 const explicitClay=render(recipe,{seed:11,roofCover:'clay-tiles'})
 assert.equal(imageHash(flat),imageHash(explicitClay),'explicit old clay option must preserve pixels')
 const split={...recipe,rooms:[{...recipe.rooms[0],id:'left',width:2,roofCover:'slate',facade:'stone'},
  {...recipe.rooms[0],id:'right',x:2,width:2,roofCover:'thatch',facade:'timber'}]}
 const changed=render(split,{seed:11})
 assert.equal(changed.metadata.roofGroups.length,1,'material boundary must not split the roof field')
 assert.deepEqual(changed.collisionRects,flat.collisionRects);assert.deepEqual(changed.metadata.footprintPolygons,flat.metadata.footprintPolygons)
 const im=inspect(changed)
 assert.deepEqual(alpha(im),alpha(composite(flat)),'same roof structure must preserve alpha silhouette')
 const nativeColors=l=>{const out=new Set();for(let i=0;i<l.image.data.length;i+=4)if(l.image.data[i+3])out.add(l.image.data.subarray(i,i+3).toString('hex'));return out}
 const roofs=nativeColors(changed.layers[2]),walls=nativeColors(changed.layers[1])
 for(const cover of ['slate','thatch'])assert.ok(Object.values(ROOF_COVER_PALETTES[cover]).filter(c=>roofs.has(c.slice(1))).length>=3)
 assert.ok(walls.has(BUILDING_PALETTE.wood.slice(1)));assert.ok(walls.has(BUILDING_PALETTE.stone.slice(1)))
 assert.notEqual(imageHash(changed),imageHash(flat))
 const lock=['#403f40','#686c66','#847258','#b39871','#ded3b8']
 inspect(render(split,{seed:12,doorStyle:'double',windowStyle:'pointed',ornament:'stone-band'},lock),new Set(lock.map(x=>x.slice(1))))
})
test('shaped architecture uses real connected masks, explicit entrance and gable ornament fit checks',()=>{
 const counts={}
 for(const style of ['pointed','round','oval','rectangle']){
  const m=openingMask(style,12,18),xs=[]
  for(let y=0;y<18;y++)for(let x=0;x<12;x++)if(m.contains(x,y))xs.push([x,y])
  assert.ok(xs.length>80);counts[style]=xs.length
  const keys=new Set(xs.map(v=>v.join(','))),seen=new Set([xs[0].join(',')]),q=[xs[0]]
  for(let i=0;i<q.length;i++)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const n=[q[i][0]+a,q[i][1]+b],k=n.join(',');if(keys.has(k)&&!seen.has(k)){seen.add(k);q.push(n)}}
  assert.equal(seen.size,keys.size)
  assert.equal(m.contains(-1,0),false)
 }
 assert.ok(counts.pointed<counts.rectangle);assert.ok(counts.oval<counts.round)
 const p=base('gambrel-y'),common={chimney:'none',gableDetail:'louver',roofPitch:12,entrance:{x:0,y:2,side:'s'}}
 const a=render(p,{...common,doorStyle:'double',windowStyle:'shutters',ornament:'timber-brace'}),b=render(p,{...common,doorStyle:'round',windowStyle:'oval'})
 inspect(a);inspect(b)
 const door=a.metadata.openings.find(o=>o.kind==='door')
 assert.deepEqual(door.cell,[0,2]);assert.equal(door.side,'s');assert.equal(door.nativeWidth,20);assert.equal(door.style,'double')
 assert.equal(a.metadata.architectureProfile.gableDetails.length,1);assert.equal(a.metadata.chimneys.length,0)
 assert.equal(b.metadata.openings.find(o=>o.kind==='door').style,'round');assert.notEqual(imageHash(a),imageHash(b))
 assert.equal(render(p,{...common,windowStyle:'none'}).metadata.openings.filter(o=>o.kind==='window').length,0)
 assert.throws(()=>render(p,{...common,entrance:{x:1,y:1,side:'s'}}),/visible exterior/)
 assert.throws(()=>render(p,{windowStyle:'magic'}),/windowStyle/)
 const low=render(base('flat'),{gableDetail:'oculus'})
 assert.deepEqual(low.metadata.architectureProfile.gableDetails,[])
})
test('legacy frozen four constructor artworks retain exact native pixel hashes',()=>{
 const expected=JSON.parse(readFileSync(new URL('../sample/asset-production-pro/pilot15-constructor/proof.json',import.meta.url),'utf8'))
 const oldRecipes=JSON.parse(readFileSync(new URL('../sample/asset-production-pro/pilot15-constructor/recipes.json',import.meta.url),'utf8'))
 // Frozen artifacts were built with the original project material palette;
 // compare native renderer with preview on the restored original provenance.
 for(const recipe of oldRecipes) {
  const slug=recipe.name.toLowerCase().replaceAll(' ','-')
  const original=decode(readFileSync(new URL('../sample/asset-production-pro/pilot15-constructor/'+slug+'.png',import.meta.url)))
  const actual=composite(render(recipe.plan,recipe.appearance))
  assert.deepEqual([actual.w,actual.h],[original.w,original.h])
  assert.equal(sha(original.data),sha(actual.data),slug)
  assert.ok(expected.results.find(r=>r.recipe.name===recipe.name))
 }
})
test('native three unseen pilots, preview/apply/standalone/portable exact and fail-closed invalid overrides',async()=>{
 const e=new Engine(':memory:');const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 try{
  const projectId=call('project.create',{name:'Modular architecture testing'}).result.id
  const run=(tool,args={})=>call(tool,{projectId,...args}),ver=()=>run('workspace.inspect').version,go=(t,a)=>run(t,a).result
  run('style.update',{patch:{perspective:'Three-quarter',pixelScale:1,worldScale:32,tileSize:32,lighting:'Upper left',shadow:'Lower right',locked:false}})
  const checked=[]
  for(const recipe of recipes){
   const v=ver(),p=go('building_constructor.preview',{recipe,expectedVersion:v}),raw=render(recipe.plan,recipe.appearance)
   inspect(raw);assert.equal(ver(),v)
   assert.equal(p.metadata.architectureProfile.doorStyle,recipe.appearance.doorStyle)
   const d=p.metadata.openings.find(o=>o.kind==='door')
   assert.deepEqual(d.cell,[recipe.appearance.entrance.x,recipe.appearance.entrance.y])
   const state=run('building_constructor.apply',{recipe:p.recipe,fingerprint:p.fingerprint,expectedVersion:v})
   assert.equal(state.version,v+1);assert.equal(state.result.asset.layers.length,5)
   const assetId=state.result.assetId
   assert.equal(go('render.preview',{assetId}).data,p.data)
   const archive=go('editable_asset.export',{assetId});assert.equal(go('editable_asset.preview',{data:archive.data}).data,p.data)
   const bad={...p.recipe,appearance:{...p.recipe.appearance,entrance:{x:0,y:0,side:'e'}}}
   assert.equal(e.call('building_constructor.preview',{projectId,recipe:bad,expectedVersion:ver()}).ok,false)
   const changed=structuredClone(p.recipe);changed.appearance.roofCover='slate';changed.appearance.seed++
   assert.equal(e.call('building_constructor.apply',{projectId,recipe:changed,fingerprint:p.fingerprint,expectedVersion:ver()}).ok,false)
   assert.equal(ver(),v+1)
   assert.equal(go('building_constructor.placement',{assetId,x:300,y:220}).prop.assetId,assetId)
   checked.push({assetId,data:p.data})
  }
  assert.equal(new Set(checked.map(r=>r.data)).size,3)
  const imported=call('project.import_file',{data:go('project.export_file').data}).result.id
  for(const r of checked)assert.equal(call('render.preview',{projectId:imported,assetId:r.assetId}).result.data,r.data)
  const terrace={width:2,height:1,rooms:[{...base().rooms[0],width:1,height:1},{id:'deck',x:1,y:0,width:1,height:1,kind:'terrace',roof:'flat',roofCover:'thatch'}]}
  assert.throws(()=>normalizeBuildingPlan(terrace),/no roof covering/)
  terrace.rooms[1].roofCover=undefined;terrace.rooms[1].facade='stone'
  assert.throws(()=>normalizeBuildingPlan(terrace),/enclosed room/)
 }finally{e.store.db.close()}
})
test('actual CLI REST and compact lean MCP accept new explicit architecture schema and exact native bytes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-new-architecture-')),database=join(dir,'state.db')
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database}
 const app=studio({database}),client=new Client({name:'new-building-variants',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const recipe=clearanceRecipes[1],expectedVersion=(await app.call('workspace.inspect')).version,req={recipe,expectedVersion}
  const local=(await app.call('building_constructor.preview',req)).result
  const cli=spawnSync(process.execPath,['cli.js','building_constructor.preview',JSON.stringify(req)],{encoding:'utf8',env,maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,local)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'building_constructor.preview',args:req})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,local)
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'building_constructor.preview',expectedVersion,args:{recipe}}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent))
  const images=remote.content.filter(c=>c.type==='image');assert.equal(images.length,1);assert.equal(images[0].data,local.data)
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data},local)
  const applied=await client.callTool({name:'system.invoke',arguments:{tool:'building_constructor.apply',expectedVersion,args:{recipe,fingerprint:local.fingerprint}}})
  assert.ok(applied.structuredContent?.ok,JSON.stringify(applied.structuredContent))
  assert.equal((await app.call('render.preview',{assetId:applied.structuredContent.result.assetId})).result.data,local.data)
 }finally{await client.close();await server.stop();app.close()}
})

test('character-scale native clearance verifies the actual projected interior and rejects inadequate and occluded walls',()=>{
 const request={width:18,height:28,margin:1},plan=base('gable-y');plan.rooms[0].wallHeight=48
 for(const side of ['s','e'])for(const style of ['double','pointed','round']){
  const result=render(plan,{doorStyle:style,doorClearance:request,entrance:side==='s'?{x:1,y:2,side}:{x:3,y:1,side}})
  const door=result.metadata.openings.find(o=>o.kind==='door'),c=door.clearance
  assert.deepEqual([c.nativeWidth,c.nativeHeight],[20,30])
  assert.deepEqual([c.projectedClearance.width,c.projectedClearance.height],side==='s'?[20,30]:[5,38])
  assert.equal(c.requiredPixels,side==='s'?600:150);assert.equal(c.visiblePixels,c.requiredPixels)
  assert.equal(door.nativeWidth,22);assert.ok(door.nativeHeight>=32)
  // Inspect every independently projected pixel-center in the actual
  // architecture layer (not metadata or the full opaque wall).
  const {x,y,width:w,height:h}=c.projectedClearance,{height:imH,width:imW}=result
  let n=0
  for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
    if(side==='e'){
      const col=u-x,low=y+(w-1-col)*2
      if(v<low||v>=low+30)continue
    }
    assert.ok(u>=0&&v>=0&&u<imW&&v<imH)
    assert.equal(result.layers[3].image.data[(v*imW+u)*4+3],255)
    n++
  }
  assert.equal(n,c.requiredPixels)
 }
 const low=base('flat');low.rooms[0].wallHeight=32
 assert.throws(()=>render(low,{doorClearance:request}),/does not fit/)
 assert.throws(()=>render(plan,{doorClearance:request,cellSize:16}),/does not fit/)
 assert.throws(()=>render(plan,{doorClearance:{...request,height:64}}),/does not fit/)
 const occluded={width:1,height:2,rooms:[{id:'a',x:0,y:0,width:1,height:1,roof:'flat',wallHeight:48},{id:'b',x:0,y:1,width:1,height:1,roof:'flat',wallHeight:30,kind:'porch'}]}
 assert.throws(()=>render(occluded,{doorClearance:request,entrance:{x:0,y:0,side:'s'}}),/occluded/)
 const oldManifest=JSON.parse(readFileSync(new URL('../sample/night-building-variations/manifest.json',import.meta.url),'utf8'))
 for(let i=0;i<recipes.length;i++){
  assert.equal(imageHash(render(recipes[i].plan,recipes[i].appearance)),oldManifest.assets[i].pixelSha256)
  const b=render(clearanceRecipes[i].plan,clearanceRecipes[i].appearance)
  assert.equal(b.metadata.openings.find(o=>o.kind==='door').clearance.visiblePixels,600);inspect(b)
 }
})
