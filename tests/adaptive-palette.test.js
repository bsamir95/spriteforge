import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {adaptivePalette,applyAdaptivePalette,rgbNumber} from '../core/adaptive-palette.js'
import {bitmap,color,set,png,decode,get} from '../core/raster.js'
import {studio} from '../sdk.js'

function art(variant=0){
 const a=bitmap(12,10)
 const ramp=['#49372f','#5a4730','#795a43','#9a7150','#b88c63','#d0ac80','#73965f','#739663','#d4bd6e']
 for(let y=1;y<9;y++)for(let x=1;x<11;x++){
  const c=color(ramp[(x+2*y+variant)%ramp.length]);if(x===1)c[3]=83
  set(a,x,y,c)
 }
 set(a,0,0,[1,2,3,0]);return a
}
test('deterministic weighted shared OKLab medoids use exact source/locked RGB, pins, alpha and bounded errors',()=>{
 const a=art(),b=art(1),options={maxColors:4,pinnedColors:['#d4bd6e']}
 const r=adaptivePalette([a,b],options),same=adaptivePalette([b,a],options)
 assert.deepEqual(r.palette,same.palette);assert.deepEqual([...r.mapping],[...same.mapping])
 assert.equal(r.metrics.outputColors,4);assert.ok(r.palette.includes('#d4bd6e'))
 assert.equal(r.mapping.get(rgbNumber('#d4bd6e')),rgbNumber('#d4bd6e'))
 assert.ok(r.metrics.meanDeltaE<=r.metrics.maxDeltaE&&r.metrics.p95DeltaE<=r.metrics.maxDeltaE)
 const output=applyAdaptivePalette(a,r.mapping)
 for(let i=3;i<a.data.length;i+=4)assert.equal(output.data[i],a.data[i])
 assert.deepEqual(get(output,0,0),[0,0,0,0])
 assert.ok(r.metrics.changedPixels>0)
 const locked=['#49372f','#d0ac80','#73965f','#d4bd6e']
 const l=adaptivePalette([a,b],{...options,maxColors:3,allowedColors:locked})
 assert.ok(l.palette.every(c=>locked.includes(c)));assert.equal(l.metrics.outputColors,3)
 assert.throws(()=>adaptivePalette([a],{maxColors:2,pinnedColors:['#123456']}),/must occur/)
 assert.throws(()=>adaptivePalette([a],{maxColors:2,pinnedColors:['#49372f','#49372F']}),/distinct/)
 assert.throws(()=>adaptivePalette([a],{maxColors:2,pinnedColors:['#d4bd6e'],allowedColors:['#49372f']}),/outside/)
 const unchanged=adaptivePalette([a],{maxColors:16})
 assert.equal(unchanged.metrics.changedPixels,0)
 const many=bitmap(128,128)
 for(let i=0;i<many.data.length;i+=4)many.data.writeUInt32BE(((i/4)<<8)|255,i)
 assert.throws(()=>adaptivePalette([many],{maxColors:16}),/8192/)
})
test('actual SDK, CLI and compact lean MCP preview/create parity, two native images and no base64 duplicates',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-adaptive-palette-')),database=join(dir,'test.sqlite')
 const app=studio({database}),client=new Client({name:'adaptive-palette-qa',version:'1'})
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const env={...process.env,SPRITEFORGE_DB:database}
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const assets=[]
  for(let i=0;i<3;i++)assets.push((await app.call('image.import',{name:'Palette QA '+i,png:png(art()).toString('base64')})).result.assetId)
  const cli=(tool,args)=>{const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000});assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout)}
  const invoke=async(tool,args)=>{const {expectedVersion,...rest}=args;return client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})}
  const outputs=[]
  for(let i=0;i<3;i++){
   const args={assetId:assets[i],maxColors:4,pinnedColors:['#d4bd6e'],expectedVersion:(await app.call('workspace.inspect')).version}
   let p
   if(i===0)p=(await app.call('pixel_refinement.palette_preview',args)).result
   if(i===1)p=cli('pixel_refinement.palette_preview',args).result
   if(i===2){
    const r=await invoke('pixel_refinement.palette_preview',args)
    assert.ok(!r.isError,JSON.stringify(r.structuredContent))
    const images=r.content.filter(c=>c.type==='image')
    assert.equal(images.length,2)
    assert.equal(r.structuredContent.result.data,undefined);assert.equal(r.structuredContent.result.before,undefined)
    p={...r.structuredContent.result,data:images[0].data,before:images[1].data}
   }
   outputs.push([p.palette,p.data,p.before])
   const before=(await app.call('render.preview',{assetId:assets[i]})).result.data
   assert.equal(before,p.before)
   const req={...args,fingerprint:p.fingerprint,name:'Parity '+i}
   const done=i===0?await app.call('pixel_refinement.palette_create_copy',req):i===1?cli('pixel_refinement.palette_create_copy',req):(await invoke('pixel_refinement.palette_create_copy',req)).structuredContent
   assert.ok(done.ok,JSON.stringify(done.error))
   assert.equal((await app.call('render.preview',{assetId:done.result.assetId})).result.data,p.data)
   assert.equal((await app.call('render.preview',{assetId:assets[i]})).result.data,before)
   assert.equal(done.version,args.expectedVersion+1)
   const im=decode(Buffer.from(p.data,'base64')),orig=decode(Buffer.from(before,'base64'))
   for(let j=3;j<im.data.length;j+=4)assert.equal(im.data[j],orig.data[j])
  }
  assert.deepEqual(outputs[0],outputs[1]);assert.deepEqual(outputs[0],outputs[2])
 }finally{await client.close();app.close()}
})
