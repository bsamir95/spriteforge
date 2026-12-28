import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {bitmap,decode,get,png,region,set} from '../core/raster.js'
import {materialCandidateGroups} from '../core/reference-material-proposal.js'

const decode64=s=>decode(Buffer.from(s,'base64'))
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const seed=(name,art)=>{const a=call('image.import',{name,png:png(art).toString('base64')}).result.asset;return {assetId:a.id,layerId:a.layers[0].id}}
 const select=(input,x,y,width,height)=>call('selection.create_mask',{assetId:input.assetId,mode:'rectangle',x,y,width,height})
 return {e,call,seed,select}
}
const wood=[[136,85,50,255],[155,99,59,255],[178,119,73,255]]
const glass=[[53,114,151,255],[65,137,174,255],[86,159,190,255]]
const metal=[[90,96,105,255],[111,119,130,255],[138,145,157,255]]
function patch(art,x,y,colors,variant=0,jitter=0){
 for(let v=0;v<6;v++)for(let u=0;u<6;u++){
  const tone=colors===wood?(Math.floor(v/2)+variant)%3:colors===glass?Math.min(2,Math.floor(u/2)):((u+v+variant)%6<2?0:(u+v+variant)%6<4?1:2)
  set(art,x+u,y+v,colors[tone].map((n,i)=>i===3?n:n+jitter))
 }
}
function sourceArt(){
 const b=bitmap(64,48)
 // Twenty-four disconnected original swatches: no top16 truncation.
 for(let i=0;i<24;i++)patch(b,2+i%8*8,2+Math.floor(i/8)*10,i%3===0?wood:i%3===1?glass:metal,i%2)
 // deliberately too-small unknown pixels, preserved as residual
 set(b,60,45,[240,60,141,255]);set(b,61,45,[240,60,141,255])
 return b
}

test('safe candidate grouping considers all disconnected groups, not top sixteen; protection/alpha/sibling pixels are barriers',()=>{
 const raw=sourceArt(),{w,h}=raw,before={...raw,data:Buffer.from(raw.data)},others=bitmap(w,h),protection=bitmap(w,h)
 set(protection,2,2,[255,255,255,255])
 // A partially transparent and overlapping source candidate.
 set(raw,3,2,[136,85,50,128]);set(before,3,2,[136,85,50,128])
 set(others,4,2,[99,99,99,255]);set(before,4,2,[99,99,99,255])
 const r=materialCandidateGroups({w,h,raw,before,others,protection})
 assert.ok(r.groups.length>=25)
 assert.equal(r.owner[2*w+2],-1);assert.equal(r.owner[2*w+3],-1);assert.equal(r.owner[2*w+4],-1)
 assert.equal(r.counts.sourcePixels,866)
 assert.equal(r.counts.safePixels,863)
 assert.equal(r.counts.protectedPixels,1);assert.equal(r.counts.unsafePixels,2)
 assert.equal(r.groups.reduce((n,g)=>n+g.queue.length,0),863)
 for(const g of r.groups)for(const i of g.queue)assert.equal(r.owner[i],g.index)
})
test('without confirmed v2 examples, preview abstains, source equals unassigned remainder and apply cannot write',t=>{
 const {e,call,seed}=fixture(t)
 const art=sourceArt(),input=seed('Original candidate',art)
 const support=call('reference_material.eligibility',input)
 assert.equal(support.result.eligibleExamples,0)
 assert.equal(support.result.eligibleMaterials.length,0)
 const req={...input,materials:['wood','glass','metal'],expectedVersion:support.version}
 const p=call('reference_material.preview',req)
 assert.equal(p.version,support.version)
 assert.equal(p.result.status,'abstain');assert.equal(p.result.canApply,false)
 assert.equal(p.result.reason,'insufficient-examples')
 assert.ok(p.result.counts.groupsConsidered>=24)
 assert.equal(p.result.counts.classifiedPixels,0)
 assert.equal(p.result.counts.residualPixels,866)
 const sheet=decode64(p.result.data)
 for(const cell of p.result.layout.cells)assert.deepEqual(region(sheet,cell.x,cell.y,cell.width,cell.height).data,art.data)
 assert.equal(e.call('reference_material.apply',{...req,fingerprint:p.result.fingerprint,approved:true}).ok,false)
 assert.equal(call('workspace.inspect').version,support.version)
})

function train({call,seed,select}){
 for(const [material,colors] of [['wood',wood],['glass',glass],['metal',metal]]){
  for(let variant=0;variant<2;variant++){
   const art=bitmap(18,16);patch(art,3+variant,4,colors,variant,variant?3:-3)
   // distinct authored sources, same material appearance but different anchor.
   set(art,15,13,[210,40+variant*25,140,255])
   const input=seed(material+' example '+variant,art),s=select(input,3+variant,4,6,6)
   call('material_samples.add',{...input,material,descriptor:'appearance-v2',confirmed:true,expectedVersion:s.version})
  }
 }
}
test('confirmed v2 samples can produce material-only masks, no top16 cap, exact copy and rollback',t=>{
 const {e,call,seed,select}=fixture(t);train({call,seed,select})
 const art=sourceArt(),input=seed('Independent candidate',art)
 const support=call('reference_material.eligibility',input)
 assert.equal(support.result.eligibleExamples,6)
 for(const label of ['wood','glass','metal'])assert.ok(support.result.eligibleMaterials.includes(label))
 const req={...input,materials:['wood','glass','metal'],expectedVersion:support.version}
 const p=call('reference_material.preview',req)
 assert.equal(p.version,support.version)
 assert.equal(p.result.status,'ready',JSON.stringify(p.result.counts))
 assert.ok(p.result.counts.groupsConsidered>16)
 assert.ok(p.result.counts.classifiedPixels>0)
 assert.ok(p.result.groups.length>=2)
 const local=call('reference_material.preview',{...req,method:'local-prototypes'})
 assert.equal(local.result.method,'local-prototypes')
 assert.ok(local.result.eligibility.eligiblePrototypes>=6)
 assert.notEqual(local.result.fingerprint,p.result.fingerprint)
 assert.ok(local.result.canApply,JSON.stringify(local.result.counts))
 console.log(JSON.stringify({syntheticCounts:p.result.counts,syntheticGroups:p.result.groups.map(g=>({material:g.material,pixels:g.pixels,regions:g.regions}))}))
 assert.ok(p.result.counts.residualPixels>=2)
 const sheet=decode64(p.result.data)
 for(const [k,g] of p.result.groups.entries()){
  const cell=p.result.layout.cells[k+2],im=region(sheet,cell.x,cell.y,cell.width,cell.height)
  for(let y=0;y<48;y++)for(let x=0;x<64;x++)if(get(im,x,y)[3]){
   const xx=Math.floor((x-2)/8),yy=Math.floor((y-2)/10),i=yy*8+xx
   assert.equal(g.material,i%3===0?'wood':i%3===1?'glass':'metal')
  }
 }
 const before=call('asset.inspect',{assetId:input.assetId}).result
 assert.equal(e.call('reference_material.apply',{...req,fingerprint:p.result.fingerprint}).ok,false)
 assert.equal(e.call('reference_material.apply',{...req,materials:['glass','wood','metal'],fingerprint:p.result.fingerprint,approved:true}).error.code,'CONFLICT')
 const saved=call('reference_material.apply',{...req,fingerprint:p.result.fingerprint,approved:true})
 assert.equal(saved.version,p.version+1)
 assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,png(art).toString('base64'))
 assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,before)
 call('history.undo');assert.equal(e.call('asset.inspect',{assetId:saved.result.assetId}).ok,false)
 assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,before)
})

test('v2 eligibility excludes relocated exact crops and same-origin evidence; direct layer overlap remains residual',t=>{
 const {e,call,seed,select}=fixture(t)
 // Two distinct imported assets with identical normalized crop appearance
 // do not constitute independent examples for generalization.
 for(let i=0;i<2;i++){
  const art=bitmap(18,16);patch(art,3+i,4,wood,0)
  set(art,14,12+i,[211,60,140,255])
  const r=seed('Relocated wood '+i,art),s=select(r,3+i,4,6,6)
  call('material_samples.add',{...r,material:'wood',descriptor:'appearance-v2',confirmed:true,expectedVersion:s.version})
 }
 const target=seed('Holdout',sourceArt())
 let support=call('reference_material.eligibility',target)
 const row=support.result.materials.find(r=>r.material==='wood')
 assert.equal(row.distinctOrigins,2);assert.equal(row.independentOrigins,1);assert.equal(row.eligible,false)
 train({call,seed,select})
 const guard=select(target,3,3,1,1)
 call('protected_regions.save',{assetId:target.assetId,name:'Guarded swatch pixel',expectedVersion:guard.version})
 const top=call('layer.create',{assetId:target.assetId,name:'Visible sibling'}).result.layerId
 select(target,11,3,2,2)
 call('draw.stroke',{assetId:target.assetId,layerId:top,kind:'rectangle',filled:true,color:'#cccccc',points:[[11,3],[12,4]]})
 support=call('reference_material.eligibility',target)
 const req={...target,materials:['wood','glass','metal'],expectedVersion:support.version}
 const p=call('reference_material.preview',req)
 assert.equal(p.result.counts.protectedPixels,1);assert.ok(p.result.counts.unsafePixels>=1)
 const sheet=decode64(p.result.data)
 for(const cell of p.result.layout.cells.filter(c=>c.kind==='part')){
  assert.equal(get(sheet,cell.x+3,cell.y+3)[3],0)
  assert.equal(get(sheet,cell.x+11,cell.y+3)[3],0)
 }
 const rem=p.result.layout.cells[1],original=decode64(call('render.preview',{assetId:target.assetId}).result.data)
 assert.deepEqual(get(sheet,rem.x+3,rem.y+3),get(original,3,3))
 assert.deepEqual(get(sheet,rem.x+11,rem.y+3),get(original,11,3))
 select(target,0,0,1,1)
 assert.equal(e.call('reference_material.apply',{...req,approved:true,fingerprint:p.result.fingerprint}).error.code,'CONFLICT')
})

test('SDK, CLI, REST and compact/lean MCP eligibility and both material preview methods are byte-identical',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-material-proposal-')),database=join(dir,'parity.sqlite')
 const {call,seed,select}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
 train({call,seed,select})
 const input=seed('Independent parity candidate',sourceArt())
 const support=call('reference_material.eligibility',input)
 const version=support.version,opts={...input,materials:['wood','glass','metal'],expectedVersion:version}
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'material-proposal-parity',version:'1'})
 const server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  for(const [tool,args] of [['reference_material.eligibility',input],['reference_material.preview',opts],['reference_material.preview',{...opts,method:'local-prototypes'}],['reference_material.preview',{...opts,method:'reviewed-swatches',swatches:[['wood',wood],['glass',glass],['metal',metal]].map(([material,colors])=>({material,colors:colors.map(v=>'#'+Buffer.from(v.slice(0,3)).toString('hex'))}))}]]){
   const expected=call(tool,args).result
   assert.deepEqual((await sdk.call(tool,args)).result,expected)
   const out=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:16_000_000})
   assert.equal(out.status,0,out.stderr||out.stdout)
   assert.deepEqual(JSON.parse(out.stdout).result,expected)
   // The independent request follows a blocking CLI subprocess; don't reuse
   // an HTTP socket whose keep-alive close event may still be queued.
   const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args})})
   assert.equal(response.status,200)
   assert.deepEqual((await response.json()).result,expected)
   const {expectedVersion,...rest}=args
   const remote=await client.callTool({name:'system.invoke',arguments:{tool,args:rest,...(expectedVersion===undefined?{}:{expectedVersion})}})
   assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error))
   const images=remote.content.filter(c=>c.type==='image')
   if(expected.data){
    assert.deepEqual(images.map(i=>i.data),[expected.data])
    assert.ok(!('data' in remote.structuredContent.result))
    assert.deepEqual({...remote.structuredContent.result,data:images[0].data},expected)
   }else{
    assert.equal(images.length,0)
    assert.deepEqual(remote.structuredContent.result,expected)
   }
  }
  assert.equal(call('workspace.inspect').version,version)
 }finally{await client.close();await server.stop();sdk.close()}
})
