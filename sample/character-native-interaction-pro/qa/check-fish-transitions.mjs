// Independent actual portable continuity across cast/wait/reel, including
// composited visible reel housing and path topology, not just donor proof claims.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {solveSkeleton} from '../../../core/skeleton.js'
const root=new URL('../',import.meta.url),read=n=>fs.readFileSync(new URL(n,root)),sha=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:')
function open(folder,name){
 const raw=read(folder+'/'+name+'.spriteforge'),q=JSON.parse(read(folder+'/proof.json'))
 assert.equal(sha(raw),q.projectHash)
 const r=e.call('project.import_file',{data:raw.toString('base64')});assert.ok(r.ok,r.error?.message)
 return {q,a:e.store.load(r.result.id).p.assets[q.assetId]}
}
const pos=k=>[k%32,Math.floor(k/32)],k=(x,y)=>y*32+x
function owned(a,i){
 const owner=new Map(),color=Buffer.alloc(4096),f=a.frames[i]
 for(const id of f.layerOrder??a.layers.map(x=>x.id)){
  const l=a.layers.find(x=>x.id===id),opacity=l.opacity*(f.overrides[id]?.opacity??1)
  if(!l.visible||!opacity)continue
  assert.equal(opacity,1);assert.equal(l.blend,'normal')
  const im=e.store.render(a,i,id);for(let j=0;j<1024;j++)if(im.data[4*j+3]){assert.equal(im.data[4*j+3],255);owner.set(j,l.name);im.data.copy(color,4*j,4*j,4*j+4)}
 }
 assert.deepEqual(color,e.store.render(a,i).data)
 return name=>new Set([...owner].filter(([,n])=>n===name).map(([v])=>v))
}
const touch=(a,b)=>[...a].some(i=>[...b].some(j=>Math.abs(i%32-j%32)+Math.abs(Math.floor(i/32)-Math.floor(j/32))<=1))
function path(s,start,end){
 const seen=new Set([start]),queue=[start]
 while(queue.length){const [x,y]=pos(queue.pop());for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const u=x+dx,v=y+dy,j=k(u,v);if(u>=0&&u<32&&v>=0&&v<32&&s.has(j)&&!seen.has(j)){seen.add(j);queue.push(j)}}}
 return seen.has(end)
}
try{
 const cast=open('fish-right','fish'),wr=open('fish-wait-reel-right','fish-wait-reel')
 const ca=cast.a,wa=wr.a,c=ca.clips.find(x=>x.tag==='fish-cast'),w=wa.clips.find(x=>x.tag==='fish-wait'),r=wa.clips.find(x=>x.tag==='fish-reel')
 assert.equal(w.loop,true);assert.equal(r.loop,false);assert.equal(c.loop,false)
 assert.deepEqual(wa.layers.map(l=>l.name),ca.layers.map(l=>l.name));assert.deepEqual(wa.anchor,ca.anchor);assert.deepEqual(wa.pivot,ca.pivot)
 const edges=[]
 for(const [label,x,xi,y,yi]of [['cast→wait',ca,c.order.at(-1),wa,w.order[0]],['cast→reel',ca,c.order.at(-1),wa,r.order[0]],['reel→cast',wa,r.order.at(-1),ca,c.order[0]]]){
  assert.deepEqual(e.store.render(x,xi),e.store.render(y,yi))
  for(const l of x.layers)assert.deepEqual(e.store.render(x,xi,l.id),e.store.render(y,yi,y.layers.find(v=>v.name===l.name).id),label+' isolated '+l.name)
  // Bone world pose equality independently of possibly generated IK chain IDs.
  const jx=solveSkeleton(x.skeleton,x.frames[xi]),jy=solveSkeleton(y.skeleton,y.frames[yi])
  for(const [id,j]of jx){const z=jy.get(id);assert.ok(Math.hypot(j.x-z.x,j.y-z.y)<1e-8);assert.ok(Math.abs(j.angle-z.angle)<1e-8)}
  edges.push({edge:label,exactComposite:true,exactIsolatedLayers:x.layers.length,worldPoseExact:true})
 }
 let farContacts=0,events=[],lineRows=[]
 for(const i of [...w.order,...r.order]){
  const q=wr.q.records.find(x=>x.frame===i),f=wa.frames[i],mine=owned(wa,i),rod=mine('Fishing rod'),near=mine('Near hand'),far=mine('Far hand'),line=mine('Fishing line'),bobber=mine('Fishing bobber')
  const tip=k(...q.tip),float=k(...q.float)
  assert.ok(rod.has(tip));assert.ok(bobber.has(float));assert.ok(touch(near,rod));assert.ok(path(new Set([...line,tip,float]),tip,float),'Actual visible line broken')
  let contact=false
  if(q.support){
   const hand=solveSkeleton(wa.skeleton,f).get('near-hand'),hx=Math.round(hand.x),hy=Math.round(hand.y)
   const housing=new Set([[hx+1,hy+2],[hx+2,hy+2],[hx+1,hy+3]].map(([x,y])=>k(x,y)).filter(p=>rod.has(p)))
   assert.ok(housing.size>0&&touch(far,housing),'Far hand misses actual reel housing');farContacts++;contact=true
  }
  if(f.event){events.push({frame:i,clipIndex:r.order.indexOf(i),event:f.event});assert.ok(contact,'Reel action event without housing contact')}
  lineRows.push({frame:i,linePixels:line.size,tip:q.tip,float:q.float,actualTipFloatConnected:true,reelHousingContact:contact})
 }
 assert.deepEqual(events,[{frame:r.order[2],clipIndex:2,event:'fishing_reel'}]);assert.equal(farContacts,3)
 assert.ok(lineRows.find(x=>x.frame===r.order[2]).linePixels<lineRows.find(x=>x.frame===r.order[1]).linePixels,'Line not retracting in event frame')
 let waitLoopBodyExact=0
 for(const l of wa.layers.filter(x=>!x.name.startsWith('Fishing '))){
  const first=e.store.render(wa,w.order[0],l.id)
  for(const i of w.order)assert.deepEqual(e.store.render(wa,i,l.id),first,'Wait body changed '+l.name)
  waitLoopBodyExact++
 }
 const report={castPortableHash:cast.q.projectHash,waitReelPortableHash:wr.q.projectHash,events,exactEdges:edges,waitLoopBodyExact,actualVisibleLineContinuousFrames:lineRows.length,actualReelHousingContactFrames:farContacts,lineRows}
 const out=process.argv[2]??new URL('fish-transition-proof.json',import.meta.url)
 fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,lineRows:undefined}))
}finally{e.store.db.close()}
