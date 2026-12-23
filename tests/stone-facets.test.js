import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {decode,bitmap,png} from '../core/raster.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
const palette=['#342a32','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#58804d']
const recipe={baseColors:[palette[3]],ramp:palette.slice(1,6),scale:13,seed:45,fractures:1,light:'upper-left'}
function fixture(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{locked:true,palette}})
 const create=(name,kind='boulder')=>{
  const a=call('asset.create',{name,width:64,height:48}).result.asset
  const input={assetId:a.id,layerId:a.layers[0].id}
  const draw=(points,color)=>call('draw.stroke',{...input,kind:'polygon',filled:true,color,points})
  if(kind==='boulder'){
   draw([[6,32],[10,21],[18,17],[23,8],[35,6],[49,13],[55,27],[52,37],[40,42],[19,40]],palette[0])
   draw([[8,32],[12,22],[20,18],[25,10],[35,8],[47,14],[53,27],[50,36],[40,40],[20,38]],palette[3])
  }else{
   // Concave split ledge, not a recolored version of the boulder.
   draw([[7,30],[11,16],[21,7],[31,12],[36,22],[42,18],[52,20],[57,33],[53,41],[33,40],[27,34],[16,39]],palette[0])
   draw([[9,30],[13,17],[21,9],[29,13],[35,24],[42,20],[50,22],[55,33],[51,39],[34,38],[27,32],[17,37]],palette[3])
  }
  draw([[18,22],[21,20],[24,22],[23,24],[19,24]],palette[6])
  call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:28,y:19,width:2,height:3})
  call('protected_regions.save',{assetId:a.id,name:'Guard'})
  call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:5,y:5,width:55,height:38})
  return input
 }
 const render=input=>decode(Buffer.from(call('render.preview',{assetId:input.assetId}).result.data,'base64'))
 return {e,call,create,render}
}
test('two different authored angular shapes retain exact silhouettes, contours, protected and unselected pixels; exact replay and undo',t=>{
 const {e,call,create,render}=fixture(t),shots=[]
 for(const kind of ['boulder','ledge']){
  const a=create(kind,kind),b=create(kind+' replay',kind),before=render(a)
  const v=call('workspace.inspect').version
  const r=call('draw.stone_facets',{...a,...recipe,expectedVersion:v})
  assert.equal(r.version,v+1)
  const after=render(a),stats=r.result
  assert.ok(stats.facets>=3&&stats.facets<=20);assert.ok(stats.changedPixels>90&&stats.facetPixels>90)
  assert.equal(stats.protectedPixels,6)
  let changes=0
  for(let y=0;y<48;y++)for(let x=0;x<64;x++){
   const i=(y*64+x)*4;assert.equal(before.data[i+3],after.data[i+3])
   if(before.data.readUInt32BE(i)===after.data.readUInt32BE(i))continue
   changes++
   assert.ok(x>5&&x<59&&y>5&&y<42)
   assert.ok(!(x>=28&&x<=29&&y>=19&&y<=21))
   assert.equal('#'+before.data.subarray(i,i+3).toString('hex'),palette[3])
   assert.ok(recipe.ramp.includes('#'+after.data.subarray(i,i+3).toString('hex')))
   for(const delta of [-64,64,-1,1])assert.equal('#'+before.data.subarray(i+4*delta,i+4*delta+3).toString('hex'),palette[3])
  }
  assert.equal(changes,stats.changedPixels);assert.equal(stats.facetPixels+stats.fracturePixels,changes)
  call('draw.stone_facets',{...b,...recipe});assert.deepEqual(render(b).data,after.data)
  call('history.undo');assert.deepEqual(render(b).data,before.data)
  const unchanged=call('workspace.inspect').version
  const bad=e.call('draw.stone_facets',{...b,...recipe,ramp:['#51505b','#6b6870','#8a8580','#ffffff']})
  assert.equal(bad.ok,false);assert.match(bad.error.message,/locked palette/);assert.equal(call('workspace.inspect').version,unchanged)
  const rev=e.call('draw.stone_facets',{...b,...recipe,ramp:recipe.ramp.slice().reverse()})
  assert.equal(rev.ok,false);assert.match(rev.error.message,/darkest to lightest/)
  call('draw.stone_facets',{...b,...recipe,light:'upper-right'});assert.notDeepEqual(render(b).data,after.data)
  call('history.undo');assert.deepEqual(render(b).data,before.data)
  const broad=call('draw.stone_facets',{...b,...recipe,scale:24,fractures:0,seed:99}).result
  assert.ok(broad.facets<stats.facets);assert.equal(broad.fracturePixels,0);assert.notDeepEqual(render(b).data,after.data)
  console.log(kind,JSON.stringify({facets:stats.facets,changedPixels:stats.changedPixels,fracturePixels:stats.fracturePixels,protectedPixels:stats.protectedPixels,contourPixels:stats.contourPixels}))
  shots.push(before,after)
 }
 if(process.env.STONE_FACETS_PROOF){
  const img=bitmap(128,96)
  for(let n=0;n<shots.length;n++)for(let y=0;y<48;y++)shots[n].data.copy(img.data,((Math.floor(n/2)*48+y)*128+(n%2)*64)*4,y*64*4,(y+1)*64*4)
  writeFileSync(process.env.STONE_FACETS_PROOF,png(img))
 }
})
test('actual SDK CLI REST compact MCP produce equal same native pixels and stats',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-stone-facet-')),database=join(dir,'pixels.sqlite')
 const {create,render}=fixture(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const assets=['sdk','cli','rest','mcp'].map(n=>create(n)),env={...process.env,SPRITEFORGE_DB:database}
 const sdk=studio({database}),client=new Client({name:'stone-facet-qa',version:'1'}),server=await testServer(database)
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const requests=[
   ()=>sdk.call('draw.stone_facets',{...assets[0],...recipe}),
   ()=>{const r=spawnSync(process.execPath,['cli.js','draw.stone_facets',JSON.stringify({...assets[1],...recipe})],{encoding:'utf8',env,maxBuffer:16_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)},
   async()=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool:'draw.stone_facets',args:{...assets[2],...recipe}})});assert.equal(r.status,200);return r.json()},
   async()=>{const r=await client.callTool({name:'system.invoke',arguments:{tool:'draw.stone_facets',args:{...assets[3],...recipe}}});assert.ok(!r.isError,JSON.stringify(r.structuredContent));return r.structuredContent}
  ]
  let expected
  for(const execute of requests){const r=await execute();assert.ok(r.ok,JSON.stringify(r.error));const stats=['facets','facetPixels','fracturePixels','changedPixels','protectedPixels','contourPixels'].map(k=>r.result[k]);if(!expected)expected=stats;else assert.deepEqual(stats,expected)}
  for(const a of assets.slice(1))assert.deepEqual(render(a).data,render(assets[0]).data)
 }finally{await client.close();await server.stop();sdk.close()}
})
