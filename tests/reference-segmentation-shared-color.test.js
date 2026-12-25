import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {Engine} from '../core/index.js'
import {bitmap,color,decode,png,region,set} from '../core/raster.js'
const raw=s=>decode(Buffer.from(s,'base64'))
const point=(x,y)=>({x,y})
const red='#9e4c2f',blue='#3e7ea8',shared='#202528'
const callFor=e=>(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
function part(r,name){
 const c=r.layout.cells.find(c=>c.kind==='part'&&c.name===name)
 assert.ok(c);return region(raw(r.contactSheet),c.x,c.y,c.width,c.height)
}
test('shared explicit RGB cannot bridge otherwise unseeded native material islands; legacy contract preserved',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close());const go=callFor(e)
 const art=bitmap(16,10)
 for(let y=2;y<6;y++)for(let x=2;x<12;x++)set(art,x,y,color(x<5||x>=8?red:shared))
 for(let y=6;y<9;y++)for(let x=9;x<12;x++)set(art,x,y,color(blue))
 // Extra residual on edge, not a seed or material.
 set(art,1,0,color('#332b28'))
 const a=go('image.import',{name:'Authored shape with shared bridge',png:png(art).toString('base64')}).result.asset,assetId=a.id
 const version=go('workspace.inspect').version,parts=[
  {name:'Timber',seeds:[point(3,3)],allowedColors:[red,shared]},
  {name:'Metal',seeds:[point(10,7)],allowedColors:[blue,shared]}
 ]
 const args={assetId,layerId:a.layers[0].id,expectedVersion:version,parts,includeContactSheet:true},q={...args,sharedColorPolicy:'residual'}
 const old=go('reference_segmentation.preview',args)
 assert.deepEqual(go('reference_segmentation.preview',{...args,sharedColorPolicy:'local'}).result,old.result)
 const p=go('reference_segmentation.preview',q),r=p.result
 assert.equal(r.canApply,true);assert.deepEqual(r.sharedColors,[shared]);assert.equal(r.counts.sharedColorPixels,12)
 assert.equal(r.counts.unseededPixels,16)
 assert.deepEqual(r.parts.map(p=>p.pixels),[12,9])
 const selected=part(r,'Timber'),metal=part(r,'Metal')
 for(let y=2;y<6;y++)for(let x=2;x<12;x++){
  assert.equal(selected.data[(y*16+x)*4+3],x<5?255:0)
  assert.equal(metal.data[(y*16+x)*4+3],0)
 }
 const fail=e.call('reference_segmentation.apply',{...args,approved:true,fingerprint:r.fingerprint})
 assert.equal(fail.ok,false);assert.equal(fail.error.code,'CONFLICT')
 const before=go('render.preview',{assetId}).result.data
 const made=go('reference_segmentation.apply',{...q,approved:true,fingerprint:r.fingerprint})
 assert.equal(go('render.preview',{assetId:made.result.assetId}).result.data,before)
 assert.equal(go('render.preview',{assetId}).result.data,before)
 go('history.undo');assert.equal(go('workspace.inspect').result.assets.some(a=>a.id===made.result.assetId),false)
})
test('shared seed and incomplete allowlists reject, unknown/shared/protection/exclusion counts cannot overlap',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close());const go=callFor(e)
 const art=bitmap(16,10)
 for(let y=2;y<8;y++)for(let x=2;x<14;x++)set(art,x,y,color(x<7?red:x<9?shared:blue))
 const a=go('image.import',{name:'Shared native boundary',png:png(art).toString('base64')}).result.asset,assetId=a.id
 go('selection.create_mask',{assetId,mode:'rectangle',x:7,y:2,width:1,height:1});go('protected_regions.save',{assetId,name:'Keep boundary'})
 const parts=[{name:'Wood',seeds:[point(4,4)],allowedColors:[red,shared]},{name:'Glass',seeds:[point(11,4)],allowedColors:[blue,shared]}]
 const args={assetId,layerId:a.layers[0].id,expectedVersion:go('workspace.inspect').version,parts,sharedColorPolicy:'residual',excluded:[point(8,2)],includeContactSheet:true}
 const p=go('reference_segmentation.preview',args)
 assert.equal(p.result.counts.protectedPixels,1);assert.equal(p.result.counts.excludedPixels,1);assert.equal(p.result.counts.sharedColorPixels,10)
 assert.equal(p.result.counts.assignedPixels,60)
 assert.equal(p.result.counts.sourcePixels,72)
 const snap=go('workspace.inspect')
 for(const partial of [
  {...args,parts:[{name:'Wood',seeds:[point(4,4)]},parts[1]]},
  {...args,parts:[{...parts[0],seeds:[point(7,3)]},parts[1]]},
 ])assert.equal(e.call('reference_segmentation.preview',partial).ok,false)
 assert.equal(go('workspace.inspect').version,snap.version)
 assert.deepEqual(go('workspace.inspect').result,snap.result)
})
test('real flattened fence, explicit shared-color residual preview exact SDK/CLI/MCP parity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-shared-seg-')),database=join(dir,'qa.sqlite'),e=new Engine(database),app=studio({database})
 const go=callFor(e),client=new Client({name:'shared-seg-qa',version:'1'}),env={...process.env,SPRITEFORGE_DB:database}
 try{
 const source=readFileSync(new URL('../sample/blank-asset-benchmark/architecture/fence-gate.png',import.meta.url))
 const a=go('image.import',{name:'Unseen flattened cedar gate',png:source.toString('base64')}).result.asset
 const parts=[
  {name:'Cedar',seeds:[[8,10],[18,16],[25,15],[37,19]].map(([x,y])=>point(x,y)),allowedColors:['#694936','#896047','#b47b52','#d9a36a','#eac58a','#342a32']},
  {name:'Hardware',seeds:[[11,16],[11,22],[31,19]].map(([x,y])=>point(x,y)),allowedColors:['#503c42','#b18b52','#342a32']}
 ]
 const expectedVersion=go('workspace.inspect').version,args={assetId:a.id,layerId:a.layers[0].id,expectedVersion,parts,sharedColorPolicy:'residual',includeContactSheet:true}
 const p=go('reference_segmentation.preview',args).result
 assert.deepEqual(p.parts.map(x=>x.pixels),[508,16]);assert.equal(p.counts.sharedColorPixels,154)
 assert.deepEqual((await app.call('reference_segmentation.preview',args)).result,p)
 const cli=spawnSync(process.execPath,['cli.js','reference_segmentation.preview',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000})
 assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const {expectedVersion:v,...rest}=args,remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_segmentation.preview',args:rest,expectedVersion:v}})
 assert.ok(remote.structuredContent.ok)
 assert.deepEqual(new Set(remote.content.filter(c=>c.type==='image').map(c=>c.data)),new Set([p.data,p.contactSheet]))
 assert.deepEqual({...remote.structuredContent.result,data:p.data,contactSheet:p.contactSheet},p)
 assert.equal(go('workspace.inspect').version,expectedVersion)
 }finally{await client.close();await app.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
