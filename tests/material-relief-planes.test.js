import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,color,decode,get} from '../core/raster.js'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {runVolumeProof} from '../scripts/blank-asset-benchmark/architecture-volume-relief.js'
const ramp=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0']
const W=12,H=8
const rgba=(fn)=>{const b=bitmap(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=fn(x,y);if(v!==null)b.data.set(Array.isArray(v)?v:[v,v,v,255],(y*W+x)*4)}return b.data.toString('base64')}
const image=q=>decode(Buffer.from(q,'base64'))
async function fixture(t,database=':memory:'){
 const app=studio({database});t.after(()=>app.close())
 const run=(tool,args={})=>app.call(tool,args),go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{palette:ramp,locked:true}})
 const a=await go('asset.create',{name:'Volume plane test',width:W,height:H})
 const target={assetId:a.assetId,layerId:a.asset.layers[0].id}
 await go('draw.stroke',{...target,kind:'rectangle',filled:true,points:[[0,0],[W-1,H-1]],color:ramp[2]})
 await go('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:0,y:0,width:W,height:H})
 const guide=await go('asset.create',{name:'Analytic two local planes',width:W,height:H}),guideLayerId=guide.asset.layers[0].id,planeLayerId=(await go('layer.create',{assetId:guide.assetId,name:'Plane IDs'})).layerId
 const write=async(layerId,fn)=>go('canvas.write_region',{assetId:guide.assetId,layerId,x:0,y:0,width:W,height:H,rgba:rgba(fn)})
 const flat=(x)=>x<6?40:210,labels=(x)=>x<6?1:2
 await write(guideLayerId,flat);await write(planeLayerId,labels)
 const recipe={...target,guideAssetId:guide.assetId,guideLayerId,guidePlaneLayerId:planeLayerId,baseColors:[ramp[2]],ramp,light:'left',depth:8,radius:1,maxSteps:1,threshold:8}
 const preview=(args={})=>run('material_relief.preview',{...recipe,...args})
 const read=async (id=a.assetId,l)=>image((await go('render.preview',{assetId:id,...(l?{layerId:l}:{})})).data)
 return {app,run,go,recipe,preview,write,read,flat,labels,guide,guideLayerId,planeLayerId,target}
}
test('plane labels prevent false flat offsets and preserve genuine slope without crossing labels or changing legacy',async t=>{
 const f=await fixture(t),original=await f.read()
 const legacy=await f.preview({guidePlaneLayerId:undefined}),safe=await f.preview()
 assert.equal(legacy.result.metrics.changedPixels,16)
 assert.equal(safe.result.metrics.changedPixels,0)
 assert.equal(safe.result.metrics.planeBoundaryPixels,16);assert.equal(safe.result.metrics.planeCount,2)
 assert.equal(legacy.result.metrics.planeCount,undefined)
 assert.deepEqual(image(safe.result.after).data,original.data)
 await f.write(f.guideLayerId,(x)=>x<6?30+x*25:210)
 const q=await f.preview(),after=image(q.result.after)
 assert.ok(q.result.metrics.changedPixels>0)
 assert.deepEqual(get(after,3,3),color(ramp[3]))
 assert.deepEqual(get(after,5,3),color(ramp[2]),'seam does not create horizontal slope')
 for(let y=0;y<H;y++)for(let x=6;x<W;x++)assert.deepEqual(get(after,x,y),get(original,x,y))
 // A label hole between two points of the same label cannot be skipped at radius 2.
 await f.write(f.planeLayerId,x=>x===4?2:1)
 const radius=await f.preview({radius:2}),r=image(radius.result.after)
 assert.deepEqual(get(r,3,3),color(ramp[2]))
 assert.deepEqual(get(r,5,3),color(ramp[2]))
 await f.write(f.planeLayerId,f.labels)
 const reviewed=await f.preview()
 const labelBefore=await f.read(f.guide.assetId,f.planeLayerId)
 await f.go('material_relief.apply',{...f.recipe,fingerprint:reviewed.result.fingerprint,expectedVersion:reviewed.version})
 assert.deepEqual((await f.read()).data,image(reviewed.result.after).data)
 assert.deepEqual((await f.read(f.guide.assetId,f.planeLayerId)).data,labelBefore.data)
 await f.go('history.undo');assert.deepEqual((await f.read()).data,original.data)
 await f.go('history.redo');assert.deepEqual((await f.read()).data,image(reviewed.result.after).data)
})
test('plane label contract rejects colored, zero, partial, mismatched alpha, self-alias and stale label review',async t=>{
 const f=await fixture(t),original=await f.read()
 for(const [value,regex] of [[0,/nonzero grayscale/],[[1,2,1,255],/nonzero grayscale/],[[1,1,1,128],/fully opaque/],[null,/alpha coverage/]]){
  await f.write(f.planeLayerId,(x,y)=>x===3&&y===3?value:f.labels(x))
  await assert.rejects(f.preview(),regex)
 }
 await f.write(f.planeLayerId,f.labels)
 await assert.rejects(f.preview({guidePlaneLayerId:f.guideLayerId}),/distinct/)
 // Opaque label over a transparent height sample is also invalid.
 await f.write(f.guideLayerId,(x,y)=>x===3&&y===3?null:f.flat(x))
 await assert.rejects(f.preview(),/alpha coverage/)
 await f.write(f.guideLayerId,x=>x<6?30+x*25:210)
 const q=await f.preview()
 await f.write(f.planeLayerId,x=>x<6?10:11)
 const v=(await f.run('workspace.inspect')).version
 await assert.rejects(()=>f.go('material_relief.apply',{...f.recipe,fingerprint:q.result.fingerprint,expectedVersion:v}),/changed; preview again/)
 const same=(await f.go('layer.create',{assetId:f.target.assetId,name:'Plane IDs on target'})).layerId
 const hg=(await f.go('layer.create',{assetId:f.target.assetId,name:'Height on target'})).layerId
 for(const [layerId,fn] of [[same,f.labels],[hg,f.flat]])await f.go('canvas.write_region',{assetId:f.target.assetId,layerId,x:0,y:0,width:W,height:H,rgba:rgba(fn)})
 await f.go('layer.update',{assetId:f.target.assetId,layerId:hg,patch:{visible:false}})
 await assert.rejects(f.preview({guideAssetId:f.target.assetId,guideLayerId:hg,guidePlaneLayerId:same}),/Hide a same-asset plane/)
 await f.go('layer.update',{assetId:f.target.assetId,layerId:same,patch:{visible:false}})
 const safe=await f.preview({guideAssetId:f.target.assetId,guideLayerId:hg,guidePlaneLayerId:same})
 assert.equal(safe.result.changed,false)
 assert.deepEqual((await f.read()).data,original.data)
})
test('native benchmark castle, greenhouse and anvil local-flat false shading 50→0 and genuine slope retained',async t=>{
 const out=await mkdtemp(join(tmpdir(),'sf-relief-native-planes-'));t.after(()=>rm(out,{recursive:true,force:true}))
 const r=await runVolumeProof(out)
 assert.deepEqual(r.results.map(x=>x.legacyFalseChanges),[30,6,14])
 assert.deepEqual(r.results.map(x=>x.segmentedFalseChanges),[0,0,0])
 assert.deepEqual(r.results.map(x=>x.realSlopeChanges),[75,64,11])
 assert.ok(r.results.every(x=>x.sourceUnchanged&&x.labelsAndGuideUnchanged&&x.undoRedoExact&&x.portableExact))
 for(const name of ['castle','greenhouse','anvil-tongs'])for(const f of ['source.png','height.png','plane-labels.png','legacy-false-relief.png','segmented-flat.png','segmented-slope.png']){
  assert.deepEqual(await readFile(join(out,name+'-'+f)),await readFile(new URL('../sample/material-relief-plane-pilot/'+name+'-'+f,import.meta.url)))
 }
})
test('SDK, CLI and compact MCP opt-in authored plane label parity and reviewed commit',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'sf-relief-plane-parity-'));const database=join(dir,'studio.sqlite')
 const f=await fixture(t,database),recipe=f.recipe
 let client;t.after(async()=>{try{await client?.close()}finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}})
 await f.write(f.guideLayerId,x=>x<6?30+x*25:210)
 const q=await f.preview()
 const cli=(tool,args)=>{const r=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env:{...process.env,SPRITEFORGE_DB:database}}));assert.ok(r.ok,r.error?.message);return r}
 const cp=cli('material_relief.preview',recipe);assert.equal(cp.result.fingerprint,q.result.fingerprint);assert.equal(cp.result.after,q.result.after)
 client=new Client({name:'plane-parity',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{PATH:process.env.PATH,SPRITEFORGE_DB:database}}))
 const invoke=async(tool,args,expectedVersion)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.ok(r.structuredContent?.ok,r.structuredContent?.error?.message);return r}
 const mp=await invoke('material_relief.preview',recipe);const p=mp.structuredContent.result
 assert.equal(p.fingerprint,q.result.fingerprint);assert.deepEqual(p.metrics,q.result.metrics)
 const images=mp.content.filter(c=>c.type==='image');assert.equal(p.after??images[1]?.data,q.result.after)
 await invoke('material_relief.apply',{...recipe,fingerprint:p.fingerprint},mp.structuredContent.version)
 assert.deepEqual((await f.read()).data,image(q.result.after).data)
})
