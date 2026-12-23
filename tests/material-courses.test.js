import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {decode, bitmap, png} from '../core/raster.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
const palette=['#614837','#9c7652','#705137','#bd9569','#d3aa7d']
const recipe={baseColors:[palette[1]],joint:palette[2],highlight:palette[3],course:7,length:14,jointJitter:1,seed:42}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{locked:true,palette}})
 const create=(name,kind='wall')=>{
  const a=call('asset.create',{name,width:64,height:64}).result.asset
  const input={assetId:a.id,layerId:a.layers[0].id}
  const draw=(points,color)=>call('draw.stroke',{...input,kind:'polygon',filled:true,color,points})
  if(kind==='wall'){
    draw([[8,11],[53,11],[53,49],[8,49]],palette[0])
    draw([[10,13],[51,13],[51,47],[10,47]],palette[1])
  }else{
    draw([[20,7],[45,15],[55,42],[45,55],[9,50],[9,24]],palette[0])
    draw([[20,10],[43,17],[52,42],[44,52],[12,47],[12,25]],palette[1])
  }
  // Existing detail intentionally excludes this color from material brush.
  draw([[29,26],[35,26],[35,33],[29,33]],palette[4])
  call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:7,y:9,width:49,height:48})
  return input
 }
 const render=input=>decode(Buffer.from(call('render.preview',{assetId:input.assetId}).result.data,'base64'))
 return {e,call,create,render}
}
test('two different authored surfaces: selected base only, protected and contour pixels untouched, exact replay and undo',t=>{
 const {e,call,create,render}=fixture(t)
 const shots=[]
 for(const kind of ['wall','plank']){
  const a=create(kind,kind),b=create(kind+' replay',kind)
  for(const i of [a,b]){
   call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:18,y:17,width:3,height:5})
   call('protected_regions.save',{assetId:i.assetId,name:'Guard'})
   call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:15,y:15,width:34,height:30})
  }
  const before=render(a),opts={...recipe,axis:kind==='wall'?'horizontal':'vertical'}
  const v=call('workspace.inspect').version
  const result=call('draw.material_courses',{...a,...opts,expectedVersion:v})
  assert.equal(result.version,v+1)
  const after=render(a),stats=result.result
  assert.ok(stats.jointPixels>10&&stats.highlightPixels>3&&stats.protectedPixels===15)
  let changes=0
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const i=(y*64+x)*4
   if(before.data.readUInt32BE(i)===after.data.readUInt32BE(i))continue
   changes++
   assert.ok(x>15&&x<48&&y>15&&y<44)
   assert.ok(!(x>=18&&x<=20&&y>=17&&y<=21))
   assert.equal(before.data.subarray(i,i+3).toString('hex'),palette[1].slice(1))
   assert.ok([palette[2],palette[3]].includes('#'+after.data.subarray(i,i+3).toString('hex')))
   assert.equal(after.data[i+3],before.data[i+3])
   for(const delta of [-64,64,-1,1])assert.equal('#'+before.data.subarray(i+4*delta,i+4*delta+3).toString('hex'),palette[1])
  }
  assert.equal(changes,stats.changedPixels)
  call('draw.material_courses',{...b,...opts})
  assert.deepEqual(render(b).data,after.data)
  call('history.undo');assert.deepEqual(render(b).data,before.data)
  const unchanged=call('workspace.inspect').version
  const bad=e.call('draw.material_courses',{...b,...opts,joint:'#ffffff'})
  assert.equal(bad.ok,false);assert.match(bad.error.message,/locked palette/)
  assert.equal(call('workspace.inspect').version,unchanged)
  console.log(kind,JSON.stringify({jointPixels:stats.jointPixels,highlightPixels:stats.highlightPixels,protectedPixels:stats.protectedPixels,contourPixels:stats.contourPixels}))
  shots.push(before,after)
 }
 if(process.env.COURSES_PROOF){
  const img=bitmap(256,64)
  for(let n=0;n<shots.length;n++)for(let y=0;y<64;y++)shots[n].data.copy(img.data,(y*256+n*64)*4,y*64*4,(y+1)*64*4)
  writeFileSync(process.env.COURSES_PROOF,png(img))
 }
})
test('actual SDK CLI REST compact MCP native drawing identical PNG',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-courses-')),database=join(dir,'pixels.sqlite')
 const {call,create,render}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const assets=['sdk','cli','rest','mcp'].map(n=>create(n)),env={...process.env,SPRITEFORGE_DB:database}
 const sdk=studio({database}),client=new Client({name:'material-course-qa',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const requests=[
   ()=>sdk.call('draw.material_courses',{...assets[0],...recipe}),
   ()=>{const r=spawnSync(process.execPath,['cli.js','draw.material_courses',JSON.stringify({...assets[1],...recipe})],{encoding:'utf8',env,maxBuffer:16_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)},
   async()=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'draw.material_courses',args:{...assets[2],...recipe}})});assert.equal(r.status,200);return r.json()},
   async()=>{const r=await client.callTool({name:'system.invoke',arguments:{tool:'draw.material_courses',args:{...assets[3],...recipe}}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r.structuredContent}
  ]
  let expected
  for(const execute of requests){
   const r=await execute();assert.ok(r.ok,JSON.stringify(r.error))
   const stats=['jointPixels','highlightPixels','changedPixels','protectedPixels','contourPixels'].map(k=>r.result[k])
   if(!expected)expected=stats;else assert.deepEqual(stats,expected)
  }
  for(const a of assets.slice(1))assert.deepEqual(render(a).data,render(assets[0]).data)
 }finally{await client.close();await server.stop();sdk.close()}
})
