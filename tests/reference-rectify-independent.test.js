import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,decode,png,set} from '../core/raster.js'
const PRE='reference_rectify.preview', APPLY='reference_rectify.apply'
const read=s=>decode(Buffer.from(s,'base64'))
const cwd=new URL('../',import.meta.url)
const load=n=>decode(readFileSync(new URL('../sample/reference-multiface/stone/'+n+'.png',import.meta.url)))
const stone=load('stone-plinth-1x')
const points=[[12,20],[32,24],[12,32]],output={width:20,height:12}
const cross=([x,y],[a,b])=>x*b-y*a
const diff=([x,y],[a,b])=>[x-a,y-b]
const twice=([x,y])=>[x*2,y*2]
// Exhaustively scan the complete annotated aperture for each output pixel.
// No production candidate-search window, local distance implementation or source masks.
function oracle(im,source,{width:w,height:h}){
 const [a,b,c]=source.map(twice),u=diff(b,a),v=diff(c,a),det=cross(u,v),sgn=Math.sign(det)
 let boundaryCenters=0,nearestTies=0,adjustedSamples=0
 const valid=[],sourceMask=bitmap(im.w,im.h),lostMask=bitmap(im.w,im.h),out=bitmap(w,h),used=new Set()
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
  const q=diff([2*x+1,2*y+1],a),s=sgn*cross(q,v),t=sgn*cross(u,q)
  if(s<0||t<0||s>=Math.abs(det)||t>=Math.abs(det))continue
  if(s===0||t===0)boundaryCenters++
  valid.push({x,y,i:y*im.w+x});sourceMask.data[(y*im.w+x)*4+3]=255
 }
 const den=4*w*h
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const px=a[0]*2*w*h+u[0]*(2*x+1)*h+v[0]*(2*y+1)*w
  const py=a[1]*2*w*h+u[1]*(2*x+1)*h+v[1]*(2*y+1)*w
  // Distances are exact integer numerators. Native centers have denominator 2.
  let best=null,dist=Infinity,ties=0
  for(const p of valid){
   const dx=(2*p.x+1)*den/2-px,dy=(2*p.y+1)*den/2-py,dd=dx*dx+dy*dy
   if(dd<dist){best=p;dist=dd;ties=1}else if(dd===dist)ties++
  }
  assert.ok(best&&dist<=(1.5*den)**2)
  assert.equal(im.data[best.i*4+3],255)
  if(ties>1)nearestTies++
  if(best.x!==Math.floor(px/den)||best.y!==Math.floor(py/den))adjustedSamples++
  used.add(best.i);im.data.copy(out.data,(y*w+x)*4,best.i*4,best.i*4+4)
 }
 for(const p of valid)if(!used.has(p.i))lostMask.data[p.i*4+3]=255
 const colors=new Map(),lost=new Map(),projected=new Map()
 const color=(data,i)=>'#'+data.subarray(i*4,i*4+3).toString('hex')
 const inc=(m,k)=>m.set(k,(m.get(k)||0)+1)
 for(const p of valid){const k=color(im.data,p.i);inc(colors,k);if(!used.has(p.i))inc(lost,k)}
 for(let i=0;i<w*h;i++)inc(projected,color(out.data,i))
 const lostColorSummary=[...lost].map(([color,lostTexels])=>({color,sourceTexels:colors.get(color),lostTexels,projectedTexels:projected.get(color)})).sort((a,b)=>b.lostTexels-a.lostTexels||a.color.localeCompare(b.color))
 const rareColorTexelsLost=[...lost].reduce((a,[k,n])=>a+(colors.get(k)<=3?n:0),0)
 return {out,sourceMask,lostMask,valid,used,boundaryCenters,nearestTies,adjustedSamples,colors:colors.size,projectedColors:projected.size,lostColorSummary,rareColorTexelsLost}
}
function harness(database=':memory:'){
 const e=new Engine(database)
 const call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const snap=()=>structuredClone(e.store.load('woodland').p)
 const imported=(name,im)=>{const {asset:a}=call('image.import',{name,png:png(im).toString('base64')}).result;return {assetId:a.id,layerId:a.layers[0].id}}
 const render=(assetId,projectId)=>call('render.preview',{assetId,...projectId&&{projectId}}).result.data
 const refuse=(tool,args,re)=>{const old=snap(),v=ver(),r=e.call(tool,args);assert.equal(r.ok,false,'Unexpected success: '+JSON.stringify(args));if(re)assert.match(r.error.message,re);assert.deepEqual(snap(),old);assert.equal(ver(),v);return r.error?.message}
 return {e,call,ver,snap,imported,render,refuse}
}
function verify(p,O){
 assert.deepEqual(read(p.after),O.out)
 for(const [key,mask] of [['sourceMask',O.sourceMask],['lostMask',O.lostMask]]){
  const actual=read(p[key]);assert.equal(actual.w,mask.w);assert.equal(actual.h,mask.h)
  for(let i=3;i<actual.data.length;i+=4)assert.equal(actual.data[i],mask.data[i],key+' offset '+i)
 }
 assert.equal(p.metrics.sourceTexels,O.valid.length)
 assert.equal(p.metrics.distinctSourceTexelsSampled,O.used.size)
 assert.equal(p.metrics.droppedSourceTexels,O.valid.length-O.used.size)
 assert.equal(p.metrics.projectedTexels,O.out.w*O.out.h)
 assert.equal(p.metrics.duplicatedSourceTexels,O.out.w*O.out.h-O.used.size)
 for(const k of ['boundaryCenters','nearestTies','adjustedSamples'])assert.equal(p.metrics[k],O[k],k)
 assert.equal(p.metrics.sourceColors,O.colors);assert.equal(p.metrics.projectedColors,O.projectedColors)
 assert.deepEqual(p.metrics.lostColorSummary,O.lostColorSummary.slice(0,16));assert.equal(p.metrics.lostColorOmitted,Math.max(0,O.lostColorSummary.length-16));assert.equal(p.metrics.rareColorTexelsLost,O.rareColorTexelsLost)
 assert.equal(p.metrics.newColors,0);assert.equal(p.metrics.transparentHoles,0);assert.equal(p.metrics.entireColorsLost,0)
 assert.equal(p.metadataNeedsReview,true)
}
test('actual native stone face fits exhaustive affine oracle, transport parity, reviewed draft and reversible lifecycle',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-rectify-independent-')),database=join(dir,'qa.sqlite')
 const H=harness(database),{e,call,ver,snap,imported,render,refuse}=H,sdk=studio({database})
 const client=new Client({name:'rectify-independent',version:'1'}),env={...process.env,SPRITEFORGE_DB:database}
 let server
 try{
  const a=imported('Independent stone face',stone),v=ver(),old=snap(),before=render(a.assetId)
  const args={...a,planar:true,source:points,output,expectedVersion:v},p=call(PRE,args).result,O=oracle(stone,points,output)
  verify(p,O);assert.equal(p.before,before)
  assert.equal(O.valid.length,240);assert.equal(O.used.size,240)
  assert.deepEqual(O.out,load('front'))
  assert.deepEqual(snap(),old)
  server=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],cwd:fileURLToPath(cwd),env}))
  assert.deepEqual((await sdk.call(PRE,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{cwd,env,encoding:'utf8',maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const resp=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})})
  assert.equal(resp.status,200);assert.deepEqual((await resp.json()).result,p)
  const {expectedVersion,...rest}=args,invoke=(tool,params,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool,args:params,expectedVersion}})
  const mr=await invoke(PRE,rest,v)
  assert.equal(mr.structuredContent.ok,true,JSON.stringify(mr.structuredContent.error))
  const imgs=mr.content.filter(c=>c.type==='image').map(c=>c.data)
  const expanded={...mr.structuredContent.result}
  for(const k of ['before','after','sourceMask','lostMask']){assert.ok(imgs.includes(p[k]),'Missing '+k);assert.equal(expanded[k],undefined);expanded[k]=p[k]}
  assert.deepEqual(expanded,p)
  assert.deepEqual(snap(),old);assert.equal(ver(),v)
  refuse(APPLY,{...args,approved:false,fingerprint:p.fingerprint})
  refuse(APPLY,{...args,approved:true,fingerprint:'0'.repeat(64)})
  const r=await invoke(APPLY,{...rest,approved:true,fingerprint:p.fingerprint},v)
  assert.equal(r.structuredContent.ok,true,JSON.stringify(r.structuredContent.error));assert.equal(r.structuredContent.version,v+1)
  const id=r.structuredContent.result.assetId;assert.notEqual(id,a.assetId)
  assert.equal(render(id),p.after);assert.equal(render(a.assetId),before);assert.deepEqual(snap().assets[a.assetId],old.assets[a.assetId])
  call('history.undo');assert.deepEqual(snap(),old);call('history.redo');assert.equal(render(id),p.after)
  const opened=call('project.import_file',{data:call('project.export_file').result.data}).result.id
  assert.equal(render(id,opened),p.after);assert.equal(render(a.assetId,opened),before)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
test('source aperture losses, nearest-center ties, invalid geometry and pixel guards are accurate and atomic',t=>{
 const {e,call,ver,imported,snap,refuse}=harness();t.after(()=>e.store.db.close())
 const im=bitmap(14,14)
 for(let y=2;y<10;y++)for(let x=2;x<10;x++)set(im,x,y,x<6?[80,90,100,255]:[120,130,140,255])
 const a=imported('Synthetic half reduction',im),source=[[2,2],[10,2],[2,10]],output={width:4,height:4}
 const args={...a,planar:true,source,output,expectedVersion:ver()},old=snap(),p=call(PRE,args).result,O=oracle(im,source,output)
 verify(p,O);assert.equal(O.valid.length,64);assert.equal(O.used.size,16);assert.deepEqual(snap(),old)
 const reversed=[[10,2],[2,2],[10,10]],rev=call(PRE,{...args,source:reversed}).result;verify(rev,oracle(im,reversed,output))
 for(const override of [{planar:false},{source:[[2,2],[2,2],[2,10]]},{source:[[2,2],[10,2],[7,3]]},{source:[[2,2],[15,2],[2,10]]},{output:{width:2,height:4}},{output:{width:20,height:4}}])refuse(PRE,{...args,...override})
 const rare={...im,data:Buffer.from(im.data)};set(rare,3,3,[210,40,70,255]);const rareId=imported('Rare dropped color',rare)
 refuse(PRE,{...args,...rareId,expectedVersion:ver()},/entire source color/i)
 const damaged={...im,data:Buffer.from(im.data)};set(damaged,3,3,[80,90,100,127]);const b=imported('Partial alpha',damaged)
 refuse(PRE,{...args,...b,expectedVersion:ver()},/opaque/i)
 call('selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:3,y:3,width:1,height:1})
 call('protected_regions.save',{assetId:a.assetId,name:'QA protected'})
 refuse(PRE,{...args,expectedVersion:ver()},/protect/i)
 call('history.undo')
 const layerId=call('layer.create',{assetId:a.assetId,name:'Occluder'}).result.layerId
 call('draw.stroke',{assetId:a.assetId,layerId,kind:'pencil',color:'#46505a',points:[[3,3]]})
 refuse(PRE,{...args,expectedVersion:ver()},/isolated|visible|opaque/i)
 call('history.undo')
 const fresh=call(PRE,{...args,expectedVersion:ver()}).result
 call('asset.update',{assetId:a.assetId,patch:{description:'Changed after preview'}})
 refuse(APPLY,{...args,expectedVersion:ver(),approved:true,fingerprint:fresh.fingerprint},/review changed/i)
 call('style.update',{patch:{locked:true,palette:['#000000']}})
 refuse(PRE,{...args,expectedVersion:ver()},/palette/i)
})
