import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {decode} from '../core/raster.js'
const W=24,H=20,A='#896341',B='#8b6542',C='#c69d67',D='#63462f'
const rgba=(hex,alpha=255)=>[...Buffer.from(hex.slice(1),'hex'),alpha]
const idx=(x,y)=>y*W+x
const coords=i=>[i%W,Math.floor(i/W)]
const area=(x,y,w,h)=>{const result=new Set();for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)result.add(idx(i,j));return result}
const union=(...sets)=>new Set(sets.flatMap(s=>[...s]))
const difference=(a,b)=>new Set([...a].filter(v=>!b.has(v)))
const intersection=(a,b)=>new Set([...a].filter(v=>b.has(v)))
const bytes=(w=W,h=H)=>Buffer.alloc(w*h*4)
const put=(buf,where,hex,alpha=255)=>{for(const i of where)buf.set(rgba(hex,alpha),i*4)}
const pngSet=data=>{const im=decode(Buffer.from(data,'base64')),out=new Set();assert.deepEqual([im.w,im.h],[W,H]);for(let i=0;i<W*H;i++){const a=im.data[i*4+3];assert.ok(a===0||a===255,'binary mask alpha');if(a)out.add(i)}return out}
function neighbors(i){const [x,y]=coords(i),out=[];if(x>0)out.push(i-1);if(x+1<W)out.push(i+1);if(y>0)out.push(i-W);if(y+1<H)out.push(i+W);return out}
function seedConnected(eligible,seeds){const seen=new Set(seeds.filter(i=>eligible.has(i))),q=[...seen];for(let k=0;k<q.length;k++)for(const j of neighbors(q[k]))if(eligible.has(j)&&!seen.has(j)){seen.add(j);q.push(j)}return seen}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const asset=(name,width=W,height=H)=>call('asset.create',{name,width,height}).result.asset
 const append=(a,name)=>call('layer.create',{assetId:a.id,name}).result.layerId
 const write=(a,layerId,raw)=>call('canvas.write_region',{assetId:a.id,layerId,x:0,y:0,width:a.width,height:a.height,rgba:raw.toString('base64')})
 const raw=(assetId,layerId)=>{const a=e.store.load('woodland').p.assets[assetId];return Buffer.from(e.store.pixels(a,a.layers.find(l=>l.id===layerId).pixels).data)}
 const mask=assetId=>{const a=e.store.load('woodland').p.assets[assetId],set=new Set();if(a.selection){const data=e.store.pixels(a,a.selection).data;for(let i=0;i<a.width*a.height;i++){assert.ok(data[4*i+3]===0||data[4*i+3]===255);if(data[4*i+3])set.add(i)}}return set}
 const image=assetId=>call('render.preview',{assetId}).result.data
 const selection=(assetId,x,y,width,height)=>call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
 return {e,call,ver,asset,append,write,raw,mask,image,selection}
}
function maskFixture(f,name='Unknown mixed components'){
 const a=f.asset(name),background=a.layers[0].id,chosen=f.append(a,'Unlabelled selected component'),top=f.append(a,'Unrelated foreground')
 const bg=bytes(),middle=bytes(),front=bytes()
 const sameUnder=new Set([idx(8,6)]),sameTop=new Set([idx(4,3)]),otherTop=new Set([idx(6,3)]),partialTop=new Set([idx(7,3)])
 const hole=new Set([idx(5,4)]),nearColor=new Set([idx(4,6)]),partialTarget=new Set([idx(3,3)])
 const selectedColor=union(area(2,2,7,6),area(13,2,4,3),new Set([idx(9,8)]))
 put(bg,sameUnder,A);put(middle,selectedColor,A);put(middle,nearColor,B);put(middle,partialTarget,A,128)
 for(const i of hole)middle.fill(0,i*4,i*4+4)
 put(front,sameTop,A);put(front,otherTop,B);put(front,partialTop,C,128)
 f.write(a,background,bg);f.write(a,chosen,middle);f.write(a,top,front)
 const protectedPixels=area(3,5,1,1);f.selection(a.id,3,5,1,1);f.call('protected_regions.save',{assetId:a.id,name:'Independent guard'})
 const prior=area(1,1,5,5);f.selection(a.id,1,1,5,5)
 const eligible=difference(selectedColor,union(sameUnder,sameTop,otherTop,partialTop,hole,nearColor,partialTarget,protectedPixels))
 return {a,background,chosen,top,protectedPixels,prior,eligible,middle,bg,front}
}
test('unknown material mask selection uses exact colors, conservative contribution and 4-connected seeds, never semantic guesses',t=>{
 const f=fixture(t),s=maskFixture(f),version=f.ver(),before=f.image(s.a.id)
 const base={assetId:s.a.id,layerIds:[s.chosen],colors:[A]}
 const seeded=seedConnected(s.eligible,[idx(2,2)])
 assert.ok(seeded.size<s.eligible.size);assert.ok(!seeded.has(idx(9,8)),'diagonal-only join excluded')
 const expected={replace:seeded,add:difference(union(s.prior,seeded),s.protectedPixels),
  subtract:difference(difference(s.prior,seeded),s.protectedPixels),intersect:difference(intersection(s.prior,seeded),s.protectedPixels)}
 const all=f.call('material_masks.preview',{...base,expectedVersion:version}).result
 assert.deepEqual(pngSet(all.mask),s.eligible)
 for(const [combine,wanted] of Object.entries(expected)){
  const r=f.call('material_masks.preview',{...base,seeds:[[2,2]],combine,expectedVersion:version}).result
  assert.deepEqual(pngSet(r.mask),wanted,combine)
  assert.equal(r.selectedPixels,wanted.size);assert.equal(r.candidatePixels,seeded.size)
  assert.equal(f.ver(),version);assert.equal(f.image(s.a.id),before);assert.deepEqual(f.mask(s.a.id),s.prior)
 }
 const p=f.call('material_masks.preview',{...base,seeds:[[2,2]],combine:'replace',expectedVersion:version}).result
 assert.deepEqual(f.call('material_masks.preview',{...base,colors:[A,A],expectedVersion:version}).result,all)
 const bad=[{...base,layerIds:[s.chosen,s.chosen]}, {...base,seeds:[[100,2]]}]
 for(const q of bad){assert.equal(f.e.call('material_masks.preview',{...q,expectedVersion:version}).ok,false);assert.equal(f.ver(),version)}
 const saved=f.call('material_masks.save',{...base,seeds:[[2,2]],combine:'replace',name:'Exact color region',fingerprint:p.fingerprint,expectedVersion:version}).result
 assert.ok(saved.maskId);assert.equal(f.image(s.a.id),before);assert.deepEqual(f.mask(s.a.id),s.prior)
 const id=saved.maskId
 assert.ok(f.call('material_masks.list',{assetId:s.a.id}).result.masks.some(m=>m.id===id))
 const activated=f.call('material_masks.activate',{assetId:s.a.id,maskId:id});assert.equal(f.image(s.a.id),before);assert.deepEqual(f.mask(s.a.id),seeded)
 f.call('history.undo');assert.deepEqual(f.mask(s.a.id),s.prior);f.call('history.redo');assert.deepEqual(f.mask(s.a.id),seeded)
 // Archive metadata and current selection must survive a new immutable copy.
 const archive=f.call('editable_asset.export',{assetId:s.a.id}).result,review=f.call('editable_asset.preview',{data:archive.data}).result
 const restored=f.call('editable_asset.restore',{data:archive.data,fingerprint:review.fingerprint,expectedVersion:f.ver()}).result
 assert.equal(f.image(restored.assetId),before);assert.deepEqual(f.mask(restored.assetId),seeded)
 const savedMasks=f.call('material_masks.list',{assetId:restored.assetId}).result.masks
 assert.equal(savedMasks.length,1)
 // Newly protected pixels are excluded on activation, stored selected geometry otherwise unchanged.
 const [nx,ny]=coords([...seeded][0]);f.selection(s.a.id,nx,ny,1,1);f.call('protected_regions.save',{assetId:s.a.id,name:'New guard'})
 f.call('material_masks.activate',{assetId:s.a.id,maskId:id})
 assert.deepEqual(f.mask(s.a.id),difference(seeded,new Set([idx(nx,ny)])))
 assert.equal(f.image(s.a.id),before);assert.deepEqual(f.raw(s.a.id,s.chosen),s.middle)
 // Preview on stale selection no longer approves a new stored mask.
 const v=f.ver(),p2=f.call('material_masks.preview',{...base,combine:'add',expectedVersion:v}).result
 f.selection(s.a.id,1,1,1,1);const changed=f.ver()
 assert.equal(f.e.call('material_masks.save',{...base,combine:'add',name:'stale',fingerprint:p2.fingerprint,expectedVersion:v}).ok,false)
 assert.equal(f.e.call('material_masks.save',{...base,combine:'add',name:'stale current version',fingerprint:p2.fingerprint,expectedVersion:changed}).ok,false)
 assert.equal(f.ver(),changed);assert.equal(f.image(s.a.id),before)
})
function brushFixture(f,name='Unknown surface'){
 const a=f.asset(name),target=a.layers[0].id,top=f.append(a,'unrelated occluder')
 const surface=bytes(),front=bytes()
 const base=area(3,3,17,13),other=area(14,7,3,4),hole=new Set([idx(11,6)]),partial=new Set([idx(7,9)]),occluded=new Set([idx(9,10),idx(9,11)])
 put(surface,base,A);put(surface,other,B);put(surface,partial,A,128)
 for(const i of hole)surface.fill(0,i*4,i*4+4)
 put(front,occluded,B)
 f.write(a,target,surface);f.write(a,top,front)
 const source=f.asset('Authored small stamp',5,5),sourceLayer=source.layers[0].id,stamp=bytes(5,5)
 const pixels=[[0,0,C],[2,0,D],[1,1,C],[0,2,D],[2,2,C]]
 for(const [x,y,c] of pixels)stamp.set(rgba(c),(y*5+x)*4)
 f.write(source,sourceLayer,stamp)
 const guard=area(10,8,1,1);f.selection(a.id,10,8,1,1);f.call('protected_regions.save',{assetId:a.id,name:'surface guard'})
 const selection=area(4,4,15,11);f.selection(a.id,4,4,15,11)
 const eligible=intersection(selection,difference(base,union(other,hole,partial,occluded,guard)))
 // Margin 1: one four-neighbor inset from the eligible set.
 const interior=new Set([...eligible].filter(i=>neighbors(i).length===4&&neighbors(i).every(n=>eligible.has(n))))
 return {a,target,top,source,sourceLayer,stamp,surface,front,pixels,eligible,interior,guard}
}
const requestFor=s=>({assetId:s.a.id,layerId:s.target,baseColors:[A],sourceAssetId:s.source.id,sourceLayerId:s.sourceLayer,sourceRect:{x:0,y:0,width:3,height:3},points:[[5,6],[7,6],[10,8],[15,8],[18,14]],spacing:1,rotation:0,variation:'fixed',seed:0,margin:1})
function changedIndices(a,b){const out=new Set();for(let i=0;i<a.length;i+=4)if(a.readUInt32BE(i)!==b.readUInt32BE(i))out.add(i/4);return out}
test('unknown material stamps cannot escape confirmed raw color, selection, opacity, occlusion, protected mask or contour margin',t=>{
 const f=fixture(t),s=brushFixture(f),request=requestFor(s),v=f.ver(),before=f.image(s.a.id),sourceBefore=f.image(s.source.id)
 const preview=f.call('material_brush.preview',{...request,expectedVersion:v}).result
 assert.equal(f.ver(),v);assert.equal(f.image(s.a.id),before);assert.equal(f.image(s.source.id),sourceBefore)
 assert.deepEqual(f.call('material_brush.preview',{...request,expectedVersion:v}).result,preview)
 const saved=f.call('material_brush.apply',{...request,fingerprint:preview.fingerprint,expectedVersion:v})
 assert.equal(saved.version,v+1)
 const after=f.raw(s.a.id,s.target),changed=changedIndices(s.surface,after)
 assert.ok(changed.size>0)
 assert.deepEqual(pngSet(preview.changedMask),changed)
 assert.equal(preview.metrics.changedPixels,changed.size)
 for(const i of changed){assert.ok(s.interior.has(i),'stamp wrote blocked pixel '+coords(i));assert.ok([C,D].some(c=>after.subarray(i*4,i*4+4).equals(Buffer.from(rgba(c)))))}
 for(let i=3;i<after.length;i+=4)assert.equal(after[i],s.surface[i],'alpha must not change')
 assert.deepEqual(f.raw(s.a.id,s.top),s.front);assert.equal(f.image(s.source.id),sourceBefore)
 assert.equal(f.image(s.a.id),preview.after)
 f.call('history.undo');assert.equal(f.image(s.a.id),before);assert.deepEqual(f.raw(s.a.id,s.target),s.surface)
 f.call('history.redo');assert.equal(f.image(s.a.id),preview.after)
 const v2=f.ver(),stampAfter=f.raw(s.source.id,s.sourceLayer)
 assert.equal(f.e.call('material_brush.apply',{...request,rotation:90,fingerprint:preview.fingerprint,expectedVersion:v}).ok,false)
 const invalid=[{...request,sourceRect:{x:4,y:4,width:3,height:3}},
  {...request,points:[[100,100]]},{...request,baseColors:[A,A]},{...request,rotation:45},{...request,margin:4}]
 for(const q of invalid){assert.equal(f.e.call('material_brush.preview',{...q,expectedVersion:v2}).ok,false);assert.equal(f.ver(),v2)}
 assert.deepEqual(f.raw(s.source.id,s.sourceLayer),stampAfter);assert.equal(f.image(s.a.id),preview.after)
 const fresh={...request,points:[[6,11]],margin:0}
 const reviewed=f.call('material_brush.preview',{...fresh,expectedVersion:v2}).result
 f.call('draw.stroke',{assetId:s.source.id,layerId:s.sourceLayer,kind:'pencil',color:'#d6bd7d',points:[[0,0]]})
 const sourceChanged=f.ver()
 assert.equal(f.e.call('material_brush.apply',{...fresh,fingerprint:reviewed.fingerprint,expectedVersion:sourceChanged}).ok,false)
 assert.equal(f.ver(),sourceChanged);assert.equal(f.image(s.a.id),preview.after)
})
test('brush rotated stamp has exact independent pixel oracle, same seed deterministic and different seed changes varied placement',t=>{
 const f=fixture(t),s=brushFixture(f),v=f.ver()
 const q={...requestFor(s),points:[[7,6]],rotation:90,margin:0}
 const p=f.call('material_brush.preview',{...q,expectedVersion:v}).result
 f.call('material_brush.apply',{...q,fingerprint:p.fingerprint,expectedVersion:v})
 const after=f.raw(s.a.id,s.target),changed=changedIndices(s.surface,after),wanted=new Set()
 for(const [x,y,c] of s.pixels){
  const i=idx(7+(2-y)-1,6+x-1)
  if(s.eligible.has(i)){wanted.add(i);assert.deepEqual([...after.subarray(i*4,i*4+4)],rgba(c))}
 }
 assert.deepEqual(changed,wanted)
 f.call('history.undo');assert.deepEqual(f.raw(s.a.id,s.target),s.surface)
 const vary={...requestFor(s),variation:'mirror-xy',points:[[6,6],[7,6],[8,6],[9,6],[10,6]],seed:4}
 const vv=f.ver(),a=f.call('material_brush.preview',{...vary,expectedVersion:vv}).result
 assert.deepEqual(f.call('material_brush.preview',{...vary,expectedVersion:vv}).result,a)
 const differences=[5,6,7,8,9].map(seed=>f.call('material_brush.preview',{...vary,seed,expectedVersion:vv}).result.after)
 assert.ok(differences.some(data=>data!==a.after),'seed should alter asymmetric mirror choices')
 assert.equal(f.ver(),vv);assert.deepEqual(f.raw(s.a.id,s.target),s.surface)
})

test('same-layer material source is a frozen original crop, not an evolving feedback stamp; palette and layer guard atomicity',t=>{
 const f=fixture(t),a=f.asset('Self-source raster'),layer=a.layers[0].id
 const surface=bytes();put(surface,area(4,4,13,5),A);put(surface,new Set([idx(7,5)]),B)
 f.write(a,layer,surface);f.selection(a.id,4,4,13,5)
 const q={assetId:a.id,layerId:layer,baseColors:[A],sourceAssetId:a.id,sourceLayerId:layer,
  sourceRect:{x:6,y:5,width:3,height:1},points:[[8,5],[12,5]],spacing:4,margin:0}
 f.call('style.update',{patch:{palette:[A],locked:true}})
 const v=f.ver();assert.equal(f.e.call('material_brush.preview',{...q,expectedVersion:v}).ok,false);assert.equal(f.ver(),v);assert.deepEqual(f.raw(a.id,layer),surface)
 f.call('style.update',{patch:{palette:[A,B],locked:true}})
 const vv=f.ver(),preview=f.call('material_brush.preview',{...q,expectedVersion:vv}).result
 f.call('material_brush.apply',{...q,expectedVersion:vv,fingerprint:preview.fingerprint})
 const after=f.raw(a.id,layer);assert.deepEqual(changedIndices(surface,after),new Set([idx(8,5),idx(12,5)]))
 assert.deepEqual([...after.subarray(idx(13,5)*4,idx(13,5)*4+4)],rgba(A),'later stamp incorrectly sampled already changed crop')
 f.call('history.undo');assert.deepEqual(f.raw(a.id,layer),surface)
 f.call('layer.update',{assetId:a.id,layerId:layer,patch:{x:1}})
 const offsetVersion=f.ver();assert.equal(f.e.call('material_brush.preview',{...q,expectedVersion:offsetVersion}).ok,false)
 assert.equal(f.e.call('material_masks.preview',{assetId:a.id,layerIds:[layer],colors:[A],expectedVersion:offsetVersion}).ok,false)
 assert.equal(f.ver(),offsetVersion);assert.deepEqual(f.raw(a.id,layer),surface)
 f.call('layer.update',{assetId:a.id,layerId:layer,patch:{x:0}})
 const source=f.asset('Unsafe partial alpha',2,2),sourceLayer=source.layers[0].id,b=bytes(2,2);b.set(rgba(B,128),0);f.write(source,sourceLayer,b)
 const partial={...q,sourceAssetId:source.id,sourceLayerId:sourceLayer,sourceRect:{x:0,y:0,width:2,height:2}}
 const v3=f.ver();assert.equal(f.e.call('material_brush.preview',{...partial,expectedVersion:v3}).ok,false);assert.equal(f.ver(),v3)
})
test('actual SDK, CLI, REST and compact lean MCP return identical material mask and brush previews',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-pilot17-independent-')),database=join(dir,'test.sqlite'),f=fixture(t,database)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const ms=maskFixture(f),bs=brushFixture(f)
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'material-independent',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const req=async(tool,args)=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args})});assert.equal(r.status,200);return (await r.json()).result}
  const invoke=async(tool,args,expectedVersion)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r}
  for(const [tool,q,imageKeys] of [
   ['material_masks.preview',{assetId:ms.a.id,layerIds:[ms.chosen],colors:[A],seeds:[[2,2]]},['data','mask']],
   ['material_brush.preview',requestFor(bs),['before','after','changedMask']]
  ]){
   const version=f.ver(),args={...q,expectedVersion:version}
   const local=f.call(tool,args).result
   assert.deepEqual((await sdk.call(tool,args)).result,local)
   assert.deepEqual(await req(tool,args),local)
   const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,local)
   const remote=await invoke(tool,q,version),images=remote.content.filter(c=>c.type==='image')
   assert.equal(images.length,imageKeys.length,'MCP must present review PNGs as actual image content, not base64 JSON')
   const merged={...remote.structuredContent.result}
   for(const [i,key] of imageKeys.entries()){
    assert.equal(typeof merged[key],'undefined','MCP duplicated base64 PNG in structured content')
    merged[key]=images[i].data
   }
   assert.deepEqual(merged,local);assert.equal(f.ver(),version)
   if(tool==='material_masks.preview'){
    const r=await invoke('material_masks.save',{...q,name:'MCP saved independent selection',fingerprint:local.fingerprint},version)
    const id=r.structuredContent.result.maskId
    assert.equal(f.ver(),version+1);assert.deepEqual(f.mask(ms.a.id),ms.prior)
    await invoke('material_masks.activate',{assetId:ms.a.id,maskId:id},f.ver())
    assert.deepEqual(f.mask(ms.a.id),pngSet(local.mask))
   }else{
    await invoke('material_brush.apply',{...q,fingerprint:local.fingerprint},version)
    assert.equal(f.image(bs.a.id),local.after);assert.equal(f.ver(),version+1)
   }
  }
 }finally{await client.close();await server.stop();sdk.close()}
})
