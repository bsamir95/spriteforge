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
const palette=['#28483d','#3e6548','#305441','#58804d','#79a15a','#d3aa7d']
const recipe={baseColors:[palette[1]],shadow:palette[2],mid:palette[3],highlight:palette[4],size:11,density:70,seed:42}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{locked:true,palette}})
 const create=(name,kind='crown')=>{
  const a=call('asset.create',{name,width:64,height:64}).result.asset
  const input={assetId:a.id,layerId:a.layers[0].id}
  const draw=(points,color)=>call('draw.stroke',{...input,kind:'polygon',filled:true,color,points})
  if(kind==='crown'){
    draw([[8,29],[12,17],[22,11],[30,7],[42,10],[52,18],[57,30],[52,43],[42,51],[26,54],[13,45]],palette[0])
    draw([[11,29],[15,18],[23,14],[30,10],[41,13],[49,20],[54,30],[49,41],[41,48],[26,51],[16,43]],palette[1])
  }else{
    draw([[7,43],[10,26],[18,21],[28,27],[36,15],[47,18],[55,24],[58,43],[47,52],[19,53]],palette[0])
    draw([[10,42],[13,28],[18,24],[28,30],[36,18],[46,21],[52,26],[55,42],[47,49],[19,50]],palette[1])
  }
  // Existing detail intentionally excludes this color from material brush.
  draw([[29,26],[35,26],[35,33],[29,33]],palette[5])
  call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:7,y:9,width:49,height:48})
  return input
 }
 const render=input=>decode(Buffer.from(call('render.preview',{assetId:input.assetId}).result.data,'base64'))
 return {e,call,create,render}
}
test('two different authored surfaces: selected base only, protected and contour pixels untouched, exact replay and undo',t=>{
 const {e,call,create,render}=fixture(t)
 const shots=[]
 for(const kind of ['crown','shrub']){
  const a=create(kind,kind),b=create(kind+' replay',kind)
  for(const i of [a,b]){
   call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:24,y:35,width:3,height:5})
   call('protected_regions.save',{assetId:i.assetId,name:'Guard'})
   call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:15,y:15,width:34,height:30})
  }
  const before=render(a),opts={...recipe,light:kind==='crown'?'upper-left':'upper-right'}
  const v=call('workspace.inspect').version
  const result=call('draw.foliage_clusters',{...a,...opts,expectedVersion:v})
  assert.equal(result.version,v+1)
  const after=render(a),stats=result.result
  assert.ok(stats.tones.mid>10&&stats.tones.highlight>3&&stats.tones.shadow>3&&stats.protectedPixels>0)
  let changes=0
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const i=(y*64+x)*4
   if(before.data.readUInt32BE(i)===after.data.readUInt32BE(i))continue
   changes++
   assert.ok(x>15&&x<48&&y>15&&y<44)
   assert.ok(!(x>=24&&x<=26&&y>=35&&y<=39))
   assert.equal(before.data.subarray(i,i+3).toString('hex'),palette[1].slice(1))
   assert.ok([palette[2],palette[3],palette[4]].includes('#'+after.data.subarray(i,i+3).toString('hex')))
   assert.equal(after.data[i+3],before.data[i+3])
   for(const delta of [-64,64,-1,1])assert.equal('#'+before.data.subarray(i+4*delta,i+4*delta+3).toString('hex'),palette[1])
  }
  assert.equal(changes,stats.changedPixels)
  call('draw.foliage_clusters',{...b,...opts})
  assert.deepEqual(render(b).data,after.data)
  call('history.undo');assert.deepEqual(render(b).data,before.data)
  const unchanged=call('workspace.inspect').version
  const bad=e.call('draw.foliage_clusters',{...b,...opts,highlight:'#ffffff'})
  assert.equal(bad.ok,false);assert.match(bad.error.message,/locked palette/)
  assert.equal(call('workspace.inspect').version,unchanged)
  console.log(kind,JSON.stringify({tones:stats.tones,protectedPixels:stats.protectedPixels,contourPixels:stats.contourPixels}))
  shots.push(before,after)
 }
 if(process.env.FOLIAGE_PROOF){
  const img=bitmap(256,64)
  for(let n=0;n<shots.length;n++)for(let y=0;y<64;y++)shots[n].data.copy(img.data,(y*256+n*64)*4,y*64*4,(y+1)*64*4)
  writeFileSync(process.env.FOLIAGE_PROOF,png(img))
 }
})
test('seed, density and light change native masks without changing alpha; guard against invalid ramps',t=>{
 const {e,call,create,render}=fixture(t)
 const inputs=['base','seed','density','light'].map(n=>create(n))
 const before=render(inputs[0])
 const patches=[{}, {seed:91},{density:35},{light:'upper-right'}]
 const outputs=inputs.map((a,i)=>{call('draw.foliage_clusters',{...a,...recipe,...patches[i]});return render(a)})
 for(const out of outputs){
  for(let at=3;at<out.data.length;at+=4)assert.equal(out.data[at],before.data[at])
 }
 for(const out of outputs.slice(1))assert.notDeepEqual(out.data,outputs[0].data)
 const v=call('workspace.inspect').version,r=e.call('draw.foliage_clusters',{...inputs[0],...recipe,shadow:recipe.highlight,highlight:recipe.shadow})
 assert.equal(r.ok,false);assert.match(r.error.message,/dark to light/);assert.equal(call('workspace.inspect').version,v)
})
test('optional per-connected volume has directional shading, legacy zero parity and stable guard',t=>{
 const {call,create,render}=fixture(t)
 const legacy=create('local default'),zero=create('explicit zero'),volume=create('volume'),replay=create('repeat')
 call('draw.foliage_clusters',{...legacy,...recipe})
 call('draw.foliage_clusters',{...zero,...recipe,volume:0})
 assert.deepEqual(render(legacy).data,render(zero).data)
 for(const i of [volume,replay]){
  call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:24,y:35,width:3,height:5})
  call('protected_regions.save',{assetId:i.assetId,name:'Guard'})
  call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:7,y:9,width:49,height:48})
 }
 const before=render(volume)
 call('draw.foliage_clusters',{...volume,...recipe,volume:70})
 call('draw.foliage_clusters',{...replay,...recipe,volume:70})
 const after=render(volume)
 assert.deepEqual(after.data,render(replay).data)
 assert.notDeepEqual(after.data,render(legacy).data)
 let topLight=0,bottomLight=0,topDark=0,bottomDark=0
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const at=(y*64+x)*4
  assert.equal(before.data[at+3],after.data[at+3])
  if(x>=24&&x<=26&&y>=35&&y<=39)assert.equal(before.data.readUInt32BE(at),after.data.readUInt32BE(at))
  if(before.data.readUInt32BE(at)===after.data.readUInt32BE(at))continue
  assert.equal(before.data.subarray(at,at+3).toString('hex'),palette[1].slice(1))
  const ink='#'+after.data.subarray(at,at+3).toString('hex')
  if(ink===palette[4]){if(y<32)topLight++;else bottomLight++}
  if(ink===palette[2]){if(y<32)topDark++;else bottomDark++}
 }
 assert.ok(topLight>bottomLight*2&&bottomDark>topDark*2,{topLight,bottomLight,topDark,bottomDark})
 call('history.undo');assert.deepEqual(render(replay).data,before.data)
 console.log('volume tonal direction',JSON.stringify({topLight,bottomLight,topDark,bottomDark}))
})
test('actual SDK CLI REST compact MCP native drawing identical PNG',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-foliage-')),database=join(dir,'pixels.sqlite')
 const {call,create,render}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const assets=['sdk','cli','rest','mcp'].map(n=>create(n)),env={...process.env,SPRITEFORGE_DB:database}
 const sdk=studio({database}),client=new Client({name:'foliage-qa',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const requests=[
   ()=>sdk.call('draw.foliage_clusters',{...assets[0],...recipe,volume:70}),
   ()=>{const r=spawnSync(process.execPath,['cli.js','draw.foliage_clusters',JSON.stringify({...assets[1],...recipe,volume:70})],{encoding:'utf8',env,maxBuffer:16_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)},
   async()=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'draw.foliage_clusters',args:{...assets[2],...recipe,volume:70}})});assert.equal(r.status,200);return r.json()},
   async()=>{const r=await client.callTool({name:'system.invoke',arguments:{tool:'draw.foliage_clusters',args:{...assets[3],...recipe,volume:70}}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r.structuredContent}
  ]
  let expected
  for(const execute of requests){
   const r=await execute();assert.ok(r.ok,JSON.stringify(r.error))
   const stats=['tones','changedPixels','protectedPixels','contourPixels'].map(k=>r.result[k])
   if(!expected)expected=stats;else assert.deepEqual(stats,expected)
  }
  for(const a of assets.slice(1))assert.deepEqual(render(a).data,render(assets[0]).data)
 }finally{await client.close();await server.stop();sdk.close()}
})
