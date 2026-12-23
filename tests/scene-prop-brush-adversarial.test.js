import assert from 'node:assert/strict'
import test from 'node:test'
import {performance} from 'node:perf_hooks'
import {Engine} from '../core/index.js'
import {bounds,decode} from '../core/raster.js'
const tile=32
function fixture(t,grid){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const {assetId:mapId}=run('tileset.save',{name:'Brush adversarial terrain',materialPair:'grass-stone',seed:21,grid}).result
 const make=(name,w,h,rect,anchor,collision={})=>{
  const a=run('asset.create',{name,width:w,height:h}).result.asset
  run('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'rectangle',filled:true,color:'#58804d',points:[[rect[0],rect[1]],[rect[2],rect[3]]]})
  return {assetId:a.id,anchor,...collision}
 }
 const tree=make('Tall canopy',48,64,[7,3,39,58],[20,58],{collision:{width:11,height:9}})
 const rock=make('Two offset rock footprints',42,30,[3,3,37,26],[20,26],{collisionFootprints:[{dx:-8,dy:1,width:17,height:9},{dx:8,dy:-1,width:12,height:11}]})
 const small=make('Colliderless flower',16,16,[5,5,10,13],[8,14])
 const scene={mapId,spawn:[0,0],blocked:[],props:[]}
 const render=assetId=>decode(Buffer.from(run('render.preview',{assetId}).result.data,'base64'))
 return {e,run,make,tree,rock,small,scene,grid,render,width:grid[0].length*tile,height:grid.length*tile}
}
const key=(x,y)=>x+','+y
function rectangles(prop){
 const parts=prop.collisionFootprints??(prop.collision?[{...prop.collision,dx:0,dy:0}]:[])
 return parts.map(f=>({left:prop.x+f.dx-f.width/2,right:prop.x+f.dx+f.width/2,
  top:prop.y+f.dy-f.height/2,bottom:prop.y+f.dy+f.height/2}))
}
const overlap=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
function distanceToStroke(x,y,points){
 if(points.length===1)return Math.hypot(x-points[0][0],y-points[0][1])
 let best=Infinity
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],vx=b[0]-a[0],vy=b[1]-a[1],norm=vx*vx+vy*vy
  const t=norm?Math.min(1,Math.max(0,((x-a[0])*vx+(y-a[1])*vy)/norm)):0
  best=Math.min(best,Math.hypot(x-a[0]-t*vx,y-a[1]-t*vy))
 }
 return best
}
function covered(box){
 const cells=[]
 for(let y=Math.floor(box.top/tile);y<Math.ceil(box.bottom/tile);y++)
  for(let x=Math.floor(box.left/tile);x<Math.ceil(box.right/tile);x++)cells.push([x,y])
 return cells
}
function assertSafe(result,original,members,args,fixture){
 assert.deepEqual(result.scene.props.slice(0,original.props.length),original.props,'manual entries preserved exactly and in order')
 for(const field of ['mapId','spawn','blocked','player','style'])assert.deepEqual(result.scene[field],original[field])
 const additions=result.scene.props.slice(original.props.length)
 assert.ok(additions.length<=Math.min(args.requestedCount,32-original.props.length))
 assert.equal(result.requested,args.requestedCount);assert.equal(result.placed,additions.length)
 assert.equal(result.unplaced,args.requestedCount-additions.length)
 assert.equal(result.capacityLimited,Math.max(0,args.requestedCount-(32-original.props.length)))
 assert.ok(result.attempts<=result.attemptLimit&&result.attemptLimit<=8192)
 assert.equal(result.eligibleCount,additions.length)
 assert.equal(result.usage.reduce((n,m)=>n+m.count,0),additions.length)
 assert.deepEqual(result.added.map(({index,...p},i)=>{assert.equal(index,original.props.length+i);return p}),additions)
 const allowed=args.allowedCells?new Set(args.allowedCells.map(c=>key(...c))):null
 const blocked=new Set(original.blocked.map(c=>key(...c))),spawn=key(...original.spawn)
 const allowedTerrain=new Set(args.allowedTerrain??['0','1'])
 const assertCell=(x,y)=>{
  assert.ok(x>=0&&x<fixture.grid[0].length&&y>=0&&y<fixture.grid.length,'footprint cell inside map')
  assert.ok(allowedTerrain.has(fixture.grid[y][x]),'anchor and full collider avoid disallowed terrain')
  if(allowed)assert.ok(allowed.has(key(x,y)),'anchor and full collider within allowedCells')
  assert.ok(!blocked.has(key(x,y)),'avoid manually blocked cells')
  assert.notEqual(key(x,y),spawn,'avoid spawn cell')
 }
 const rasters=new Map(members.map(m=>[m.assetId,bounds(fixture.render(m.assetId))]))
 let prior=original.props.slice()
 for(const p of additions){
  const member=members.find(m=>m.assetId===p.assetId)
  assert.ok(member)
  for(const f of ['anchor','collision','collisionFootprints'])assert.deepEqual(p[f],member[f],'native placement contracts retained')
  assertCell(Math.floor(p.x/tile),Math.floor(p.y/tile))
  assert.ok(distanceToStroke(p.x,p.y,args.points)<=args.radius+1e-8,'native continuous stroke corridor')
  const b=rasters.get(p.assetId),left=Math.floor(p.x-p.anchor[0]),top=p.y-p.anchor[1]
  assert.ok(left+b.x>=0&&top+b.y>=0&&left+b.x+b.w<=fixture.width&&top+b.y+b.h<=fixture.height,'visible raster is not clipped at map edge')
  for(const box of rectangles(p)){
   for(const cell of covered(box))assertCell(...cell)
   for(const old of prior)for(const other of rectangles(old))assert.ok(!overlap(box,other),'native footprints do not overlap existing or generated footprints')
   const sx=original.spawn[0]*tile+16,sy=original.spawn[1]*tile+16
   const dx=Math.max(0,box.left-sx,sx-box.right),dy=Math.max(0,box.top-sy,sy-box.bottom)
   assert.ok(dx*dx+dy*dy>25,'player spawn 5px clearance preserved')
  }
  for(const old of prior)assert.ok((p.x-old.x)**2+(p.y-old.y)**2>=args.minSpacing**2,'minimum center spacing, including colliderless manual entries')
  prior.push(p)
 }
 return additions
}
test('mixed terrain, sparse allowed cells, manual offset colliders, clipped manual visual and spawn exclusion remain safe read-only',t=>{
 const grid=Array.from({length:10},(_,y)=>Array.from({length:12},(_,x)=>x===6||y===6?'1':'0').join(''))
 const f=fixture(t,grid),scene={...f.scene,spawn:[4,4],blocked:[[2,4],[3,2],[5,5]],props:[
  {...f.tree,x:80,y:80},{...f.rock,x:180,y:208},{...f.small,x:82,y:200},
  {...f.small,x:1,y:1}, // legacy manual prop is visibly clipped; must not be moved
 ]}
 const allowedCells=[]
 for(let y=1;y<9;y++)for(let x=1;x<11;x++)if((x+y)%5!==0)allowedCells.push([x,y])
 const members=[f.tree,f.rock,f.small],args={scene,members,points:[[16,16],[367,280]],radius:120,requestedCount:32,minSpacing:20,seed:81,maxNeighborDistance:96,allowedTerrain:['0'],allowedCells}
 const saved=f.run('scene.stage.save',{scene,name:'Manual scene'}).result.assetId
 const before=f.run('scene.stage.preview',{assetId:saved}).result,version=f.run('workspace.inspect').version
 const req={...args,scene:undefined,assetId:saved,expectedVersion:version}
 const a=f.run('scene.prop_brush.preview',req)
 assert.equal(a.version,version)
 const adds=assertSafe(a.result,scene,members,args,f)
 assert.ok(adds.length>=5,'nondegenerate productive brush')
 assert.deepEqual(f.run('scene.prop_brush.preview',req).result,a.result)
 assert.deepEqual(f.run('scene.stage.preview',{assetId:saved}).result,before)
 assert.equal(f.run('workspace.inspect').version,version)
 const exact=f.run('scene.stage.preview',{scene:a.result.scene}).result
 assert.equal(exact.data,a.result.data)
 for(const bad of [
  {...req,allowedCells:[[1,1],[1,1]]},
  {...req,allowedTerrain:['0','0']},
  {...req,members:[members[0],members[0]]},
  {...req,points:[[f.width,1]]},
  {...req,members:[{...members[0],collisionFootprints:[{dx:0,dy:0,width:1,height:1}]}]}
 ]){assert.equal(f.e.call('scene.prop_brush.preview',bad).ok,false);assert.equal(f.run('workspace.inspect').version,version)}
 console.log('mixed safe additions',adds.length)
})
test('visible alpha edge rather than transparent canvas padding; oversized opaque prop has zero feasible placements',t=>{
 const grid=['000','000','000'],f=fixture(t,grid),scene={...f.scene,spawn:[2,2]}
 const huge=f.make('Oversized visible sprite',128,128,[0,0,127,127],[64,126])
 const padded=f.make('Tiny visible pixels padded sprite',96,96,[46,46,49,49],[48,48])
 const base={scene,points:[[4,4]],radius:1,requestedCount:3,minSpacing:1,seed:7,maxNeighborDistance:96,allowedTerrain:['0']}
 const zero=f.run('scene.prop_brush.preview',{...base,members:[huge]}).result
 assert.equal(assertSafe(zero,scene,[huge],base,f).length,0)
 const a=f.run('scene.prop_brush.preview',{...base,members:[padded]}).result
 assert.ok(assertSafe(a,scene,[padded],base,f).length>0,'valid visible pixels despite large transparent padding')
})
test('32×32 maximum map dense stroke is bounded, respects hard prop cap, deterministic and returns partial capacity',t=>{
 const grid=Array.from({length:32},()=> '0'.repeat(32)),f=fixture(t,grid)
 const members=[f.tree,f.rock,f.small]
 for(let i=3;i<8;i++)members.push(f.make('Dense candidate '+i,20+i,24+i,[2,2,18,20],[8+i,22],{collision:{width:13+i,height:11}}))
 const points=Array.from({length:128},(_,i)=>[16+(i%16)*64,16+Math.floor(i/16)*128])
 const scene={...f.scene,spawn:[16,15],blocked:[]}
 const args={scene,members,points,radius:256,requestedCount:32,minSpacing:1,seed:99,maxNeighborDistance:256,allowedTerrain:['0']}
 const start=performance.now(),a=f.run('scene.prop_brush.preview',args).result,elapsed=performance.now()-start
 assert.ok(elapsed<15000,'one maximum candidate brush preview completes in bounded time: '+elapsed)
 const adds=assertSafe(a,scene,members,args,f);assert.equal(adds.length,32)
 assert.deepEqual(f.run('scene.prop_brush.preview',args).result,a)
 const manual={...scene,props:Array.from({length:31},(_,i)=>({...f.small,x:16+i*32,y:960}))}
 const capped=f.run('scene.prop_brush.preview',{...args,scene:manual}).result
 assert.equal(assertSafe(capped,manual,members,args,f).length,1)
 // All non-spawn cells explicitly blocked: deterministic empty result, not
 // a huge retries loop or invalid placement. Max-size sparse mask stress.
 const allBlocked={...scene,blocked:grid.flatMap((row,y)=>[...row].flatMap((_,x)=>key(x,y)===key(...scene.spawn)?[]:[[x,y]]))}
 const noStart=performance.now(),none=f.run('scene.prop_brush.preview',{...args,scene:allBlocked}).result
 const noElapsed=performance.now()-noStart
 assert.ok(noElapsed<15000,'fully blocked maximum map finishes')
 assert.equal(assertSafe(none,allBlocked,members,args,f).length,0)
 // Force the full member-validation loop with sparse admissible anchor cells
 // and 64px colliders; no covered collider can fit a checkerboard of allowed
 // cells. This catches unbounded retries or testing only the anchor terrain.
 const broadMembers=Array.from({length:8},(_,i)=>f.make('Wide footprint '+i,16,16,[5,4,10,12],[8,13],{collision:{width:64,height:64}}))
 const allowedCells=grid.flatMap((row,y)=>[...row].flatMap((_,x)=>(x+y)%2===0?[[x,y]]:[]))
 const hardArgs={...args,members:broadMembers,allowedCells}
 const hardStart=performance.now(),hard=f.run('scene.prop_brush.preview',hardArgs).result,hardElapsed=performance.now()-hardStart
 assert.equal(assertSafe(hard,scene,broadMembers,hardArgs,f).length,0)
 assert.equal(hard.attempts,hard.attemptLimit);assert.equal(hard.attemptLimit,8192)
 assert.ok(hard.memberRejected.terrainCell>10000)
 assert.ok(hardElapsed<15000,'maximum member rejection workload finishes')
 console.log('32x32 max brush ms',Math.round(elapsed),'blocked ms',Math.round(noElapsed),'member rejection ms',Math.round(hardElapsed),'rejected members',hard.memberRejected.terrainCell,'placed',adds.length)
})
