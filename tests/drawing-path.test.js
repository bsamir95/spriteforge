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
import {decode,get} from '../core/raster.js'
const polygon=(...vertices)=>({start:vertices[0],segments:vertices.slice(1).map(to=>({kind:'line',to})),closed:true})
const rect=(x,y,w,h)=>polygon([x,y],[x+w,y],[x+w,y+h],[x,y+h])
const compound={contours:[rect(3,4,23,20),rect(9,9,8,9),rect(11,11,3,4)],fill:'#734f39'}
const open={contours:[{start:[5,30],segments:[{kind:'quadratic',control:[14,8],to:[24,18]},{kind:'cubic',control1:[30,24],control2:[42,4],to:[47,13]}],closed:false}],stroke:{color:'#817a52',startWidth:7,endWidth:1}}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const create=(name)=>{const a=call('asset.create',{name,width:64,height:64}).result.asset;return {assetId:a.id,layerId:a.layers[0].id}}
 const preview=input=>call('render.preview',{assetId:input.assetId}).result.data
 return {e,call,create,preview,ver:()=>call('workspace.inspect').version}
}
function image(data){return decode(Buffer.from(data,'base64'))}
function checkBinary(img){for(let i=3;i<img.data.length;i+=4)assert.ok(img.data[i]===0||img.data[i]===255)}
test('compound even-odd nested holes, exact editable preview and one atomic Undo',t=>{
 const {call,create,preview,ver,e}=fixture(t),input=create('Blank native compound')
 const before=preview(input),version=ver()
 const p=call('draw.native_path_preview',{...input,...compound,expectedVersion:version}).result
 assert.equal(ver(),version);assert.equal(preview(input),before)
 assert.deepEqual(call('draw.native_path_preview',{...input,...compound,expectedVersion:version}).result,p)
 const im=image(p.data);checkBinary(im)
 // Independent rectangle set, not a reuse of the implementation scanline.
 let n=0
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
  const outer=x>=3&&x<26&&y>=4&&y<24,hole=x>=9&&x<17&&y>=9&&y<18,island=x>=11&&x<14&&y>=11&&y<15
  const painted=(outer&&!hole)||island
  assert.deepEqual(get(im,x,y),painted?[115,79,57,255]:[0,0,0,0]);n+=Number(painted)
 }
 assert.equal(p.changedPixels,n);assert.equal(p.paintPixels,n)
 assert.deepEqual(p.bounds,{x:3,y:4,w:23,h:20})
 const reversed={...compound,contours:[...compound.contours].reverse()}
 assert.equal(call('draw.native_path_preview',{...input,...reversed,expectedVersion:version}).result.data,p.data)
 assert.equal(e.call('draw.native_path',{...input,...compound,fill:'#000000',fingerprint:p.fingerprint,expectedVersion:version}).ok,false)
 assert.equal(ver(),version);assert.equal(preview(input),before)
 const out=call('draw.native_path',{...input,...compound,fingerprint:p.fingerprint,expectedVersion:version})
 assert.equal(out.version,version+1);assert.equal(preview(input),p.data)
 call('history.undo');assert.equal(preview(input),before)
 call('history.redo');assert.equal(preview(input),p.data)
 const archive=call('editable_asset.export',{assetId:input.assetId}).result
 const reviewed=call('editable_asset.preview',{data:archive.data}).result
 assert.equal(reviewed.data,p.data)
 const restored=call('editable_asset.restore',{data:archive.data,fingerprint:reviewed.fingerprint,expectedVersion:ver()}).result
 assert.notEqual(restored.assetId,input.assetId);assert.equal(preview(restored),p.data)
})
test('tapered open quadratic and cubic curves have crisp connected geometry and preserve unrelated layers',t=>{
 const {call,create,preview,ver}=fixture(t),input=create('Blank native compound')
 call('draw.stroke',{...input,kind:'rectangle',filled:true,color:'#a96332',points:[[1,45],[12,55]]})
 const before=preview(input)
 const created=call('layer.create',{assetId:input.assetId,name:'Curve'}).result.asset
 const curve={...input,layerId:created.layers.at(-1).id}
 const p=call('draw.native_path_preview',{...curve,...open,expectedVersion:ver()}).result
 const im=image(p.data);checkBinary(im)
 for(let y=45;y<=55;y++)for(let x=1;x<=12;x++)assert.deepEqual(get(im,x,y),[169,99,50,255])
 // Exact endpoints; the thick branch covers more local rows than its thin end.
 assert.deepEqual(get(im,5,30),[129,122,82,255]);assert.deepEqual(get(im,47,13),[129,122,82,255])
 const count=(x,cy)=>Array.from({length:11},(_,i)=>get(im,x,cy+i-5)).filter(p=>p[0]===129&&p[3]===255).length
 assert.ok(count(5,30)>count(47,13))
 // Independently BFS the entire stroke: no breaks introduced by flattening.
 const pixels=new Set()
 for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(get(im,x,y)[0]===129)pixels.add(y*64+x)
 const q=[pixels.values().next().value];pixels.delete(q[0])
 for(let i=0;i<q.length;i++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const j=q[i]+dy*64+dx;if(pixels.delete(j))q.push(j)
 }
 assert.equal(pixels.size,0,'tapered curve must be a connected native stroke')
 const applied=call('draw.native_path',{...curve,...open,fingerprint:p.fingerprint,expectedVersion:ver()}).result
 assert.deepEqual(applied.changedLayers,[curve.layerId]);assert.equal(preview(input),p.data)
 call('history.undo');assert.equal(preview(input),before)
})
test('strict bounds, palette lock, protection, invalid and stale geometry leave original project unchanged',t=>{
 const {call,create,preview,ver,e}=fixture(t),input=create('Locked native test')
 call('style.update',{patch:{palette:['#734f39','#817a52'],locked:true}})
 call('selection.create_mask',{assetId:input.assetId,mode:'rectangle',x:7,y:8,width:15,height:15})
 const v=ver(),before=preview(input)
 const req={...input,contours:[rect(3,4,23,20)],fill:'#8a5940'}
 const p=call('draw.native_path_preview',{...req,expectedVersion:v}).result
 assert.equal(p.changedPixels,225);assert.equal(p.clippedPixels,23*20-225)
 const im=image(p.data)
 for(let y=0;y<64;y++)for(let x=0;x<64;x++)assert.deepEqual(get(im,x,y),x>=7&&x<22&&y>=8&&y<23?[115,79,57,255]:[0,0,0,0])
 assert.equal(ver(),v);assert.equal(preview(input),before)
 call('draw.native_path',{...req,fingerprint:p.fingerprint,expectedVersion:v})
 call('protected_regions.save',{assetId:input.assetId,name:'guarded'})
 call('selection.create_mask',{assetId:input.assetId,mode:'clear'})
 const version=ver(),saved=preview(input)
 const invalid=[
  {...req,fill:'#817a52'}, // protected selected region
  {...req,contours:[rect(63,3,2,3)]}, // offcanvas point
  {...req,contours:[polygon([3,3],[4,4],[5,5])]}, // collinear
  {...input,contours:[{start:[0,20],segments:[{kind:'line',to:[4,20]}],closed:false}],stroke:{color:'#817a52',startWidth:6,endWidth:6}}, // outside stroke
  {...input,contours:[open.contours[0]],fill:'#817a52'}, // fill open
  {...input,contours:[rect(1,1,6,6)],stroke:{color:'#817a52',startWidth:2,endWidth:3}}, // discontinuous closed taper
  {...input,contours:[{start:[3,3],segments:[{kind:'line',to:[3,3]}],closed:false}],stroke:open.stroke},
  {...req,contours:[{...open.contours[0],start:[3.5,10]}],stroke:open.stroke},
  {...req,contours:Array.from({length:17},()=>rect(1,1,4,4))}
 ]
 for(const q of invalid){
  assert.equal(e.call('draw.native_path_preview',{...q,expectedVersion:version}).ok,false)
  assert.equal(e.call('draw.native_path',{...q,expectedVersion:version}).ok,false)
  assert.equal(ver(),version);assert.equal(preview(input),saved)
 }
 assert.equal(e.call('draw.native_path',{...req,fingerprint:p.fingerprint,expectedVersion:v}).ok,false)
 assert.equal(ver(),version);assert.equal(preview(input),saved)
})
test('actual SDK, CLI, REST and compact lean MCP equivalent native path operations',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-native-path-')),database=join(dir,'test.sqlite')
 const {call,create,preview,ver}=fixture(t,database),inputs=['SDK','CLI','REST','MCP'].map(create)
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database}),client=new Client({name:'native-path-qa',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const q=inputs.map(input=>({...input,...open})),request=async(tool,args)=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args})});assert.equal(r.status,200);return r.json()}
  const invoke=async(tool,args,expectedVersion)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r}
  const previews=[]
  for(let i=0;i<4;i++){
   const args={...q[i],expectedVersion:ver()},tool='draw.native_path_preview'
   let result
   if(i===0)result=(await sdk.call(tool,args)).result
   if(i===1){const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);result=JSON.parse(r.stdout).result}
   if(i===2)result=(await request(tool,args)).result
   if(i===3){const r=await invoke(tool,q[i],args.expectedVersion),im=r.content.filter(c=>c.type==='image');assert.equal(im.length,1);result={...r.structuredContent.result,data:im[0].data}}
   assert.equal(result.data,call(tool,args).result.data)
   previews.push(result)
   const application={...q[i],fingerprint:result.fingerprint,expectedVersion:args.expectedVersion}
   let done
   if(i===0)done=await sdk.call('draw.native_path',application)
   if(i===1){const r=spawnSync(process.execPath,['cli.js','draw.native_path',JSON.stringify(application)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);done=JSON.parse(r.stdout)}
   if(i===2)done=await request('draw.native_path',application)
   if(i===3)done=(await invoke('draw.native_path',{...q[i],fingerprint:result.fingerprint},args.expectedVersion)).structuredContent
   assert.ok(done.ok,JSON.stringify(done.error));assert.equal(preview(inputs[i]),result.data)
  }
  assert.ok(previews.every(p=>p.data===previews[0].data))
 }finally{await client.close();await server.stop();sdk.close()}
})
