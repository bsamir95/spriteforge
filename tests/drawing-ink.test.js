import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { studio } from '../sdk.js'
import { bitmap, color, decode, get, set, stroke } from '../core/raster.js'

const ramp = ['#302838','#68485c','#a97878','#dfb7a0']
const base = ramp[1], mid = ramp[2]
const read = data => decode(Buffer.from(data,'base64'))
const ink = {inkMode:'shade-ramp',shadeRamp:ramp,shadeStep:1}
const shade = (args={})=>({...ink,...args})
async function fixture(t,w=12,h=10){
 const app=studio({database:':memory:'})
 t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 await call('style.update',{patch:{locked:false}})
 const {assetId,asset}=await call('asset.create',{name:'Original test drawing',width:w,height:h})
 const ref={assetId,layerId:asset.layers[0].id}
 const draw=async(args)=>call('draw.stroke',{...ref,...args})
 const image=async(frame=0)=>read((await call('render.preview',{assetId,frame})).data)
 const version=async()=>(await app.call('workspace.inspect')).version
 return {app,call,draw,image,ref,version}
}
test('shade-ramp shifts one index per stroke, preserves alpha and ignores unrelated colors/transparent pixels',async t=>{
 const {draw,image,call,ref,version}=await fixture(t)
 await draw({kind:'rectangle',filled:true,points:[[2,2],[7,5]],color:base})
 await draw({points:[[4,3]],color:'#68485c80'})
 // Replace exactly one cel pixel with partially opaque RGB for a strong
 // native-alpha check (normal alpha compositing over opaque base stays opaque).
 await call('canvas.write_region',{...ref,x:3,y:3,width:1,height:1,rgba:Buffer.from([...color(base).slice(0,3),128]).toString('base64')})
 await draw({points:[[5,3]],color:'#449955'})
 const original=await image(),v=await version()
 const recipe={...ref,kind:'pencil',points:[[1,3],[8,3],[1,3],[8,3]],...ink}
 const preview=await call('workflow.preview',{steps:[{tool:'draw.stroke',args:recipe}]})
 assert.equal(await version(),v)
 assert.deepEqual((await image()).data,original.data)
 await draw(recipe)
 const out=await image()
 assert.deepEqual(get(out,2,3),color(mid))
 assert.deepEqual(get(out,3,3),[...color(mid).slice(0,3),128])
 assert.deepEqual(get(out,5,3),color('#449955'))
 assert.equal(get(out,1,3)[3],0)
 assert.equal(get(out,8,3)[3],0)
 assert.deepEqual(get(out,4,2),get(original,4,2))
 for(let i=3;i<out.data.length;i+=4)assert.equal(out.data[i],original.data[i])
 assert.deepEqual(read(preview.data).data,out.data)
 assert.equal(await version(),v+1)
 await call('history.undo');assert.deepEqual((await image()).data,original.data)
 await call('history.redo');assert.deepEqual((await image()).data,out.data)
 await draw({...recipe,shadeStep:-1})
 assert.deepEqual(get(await image(),2,3),color(base))
 await draw({...recipe,shadeStep:-1})
 await draw({...recipe,shadeStep:-1})
 assert.deepEqual(get(await image(),2,3),color(ramp[0]),'ramp endpoints clamp')
})
test('alpha-lock changes RGB, preserves partial alpha, respects selection and frame isolation',async t=>{
 const {draw,image,call,ref}=await fixture(t)
 await draw({kind:'ellipse',filled:true,points:[[2,2],[8,7]],color:'#68485c80'})
 const old=await image()
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:4,y:2,width:2,height:6})
 await draw({inkMode:'alpha-lock',kind:'rectangle',filled:true,points:[[0,0],[11,9]],color:'#ff0000'})
 const changed=await image()
 for(let y=0;y<old.h;y++)for(let x=0;x<old.w;x++){
   const a=get(old,x,y),b=get(changed,x,y)
   assert.equal(b[3],a[3])
   if(x>=4&&x<6&&a[3])assert.deepEqual(b,[255,0,0,a[3]])
   else assert.deepEqual(b,a)
 }
 await call('selection.create_mask',{assetId:ref.assetId,mode:'clear'})
 await call('timeline.frame',{assetId:ref.assetId,index:0,action:'duplicate'})
 await draw({inkMode:'alpha-lock',frame:1,points:[[4,4]],color:'#0000ff',opacity:.5})
 assert.deepEqual(get(await image(0),4,4),get(changed,4,4))
 assert.deepEqual(get(await image(1),4,4),[128,0,128,128])
 // Alpha-lock's source alpha supplies coverage, not replacement alpha.
 await draw({inkMode:'alpha-lock',frame:1,points:[[4,4]],color:'#ffffff80'})
 const a=get(await image(1),4,4)
 assert.deepEqual(a,[192,128,192,128])
})
test('locked palette validates ramp atomically and shared layer/approved guards still apply',async t=>{
 const {draw,image,call,ref,app,version}=await fixture(t)
 await call('style.update',{patch:{palette:[...ramp,'#449955'],locked:true}})
 await draw({kind:'rectangle',filled:true,points:[[2,2],[8,7]],color:base})
 const before=await image(),v=await version()
 for(const extra of [
  {shadeRamp:[base,'#010203']},
  {shadeRamp:[base,base.toUpperCase()]},
  {shadeRamp:undefined},
  {opacity:.5},{hardness:.4},{pattern:'dither'},{kind:'gradient'},{kind:'eraser'},
  {shadeStep:0},{inkMode:'normal'},
 ]){
  await assert.rejects(()=>draw({points:[[3,3],[5,3]],...ink,...extra}))
  assert.equal(await version(),v)
  assert.deepEqual((await image()).data,before.data)
 }
 await draw({points:[[3,3],[5,3]],...shade({mirror:'x',mirrorX:4})})
 const shifted=await image()
 assert.deepEqual(get(shifted,3,3),color(mid))
 assert.deepEqual(get(shifted,4,3),color(mid),'mirror/retrace overlap shifts once')
 await draw({points:[[6,3]],inkMode:'alpha-lock',color:'#dfb7a080'})
 const lockedAlpha=await image()
 assert.deepEqual(get(lockedAlpha,6,3),color(mid),'locked alpha-lock uses source alpha coverage before exact palette snap')
 const set=new Set(ramp.map(x=>x.slice(1)));for(let i=0;i<shifted.data.length;i+=4)if(shifted.data[i+3])assert.ok(set.has(shifted.data.subarray(i,i+3).toString('hex')))
 await call('layer.update',{...ref,patch:{locked:true}})
 await assert.rejects(()=>draw({points:[[4,3]],...ink}),/Unlock/)
 await call('layer.update',{...ref,patch:{locked:false}})
 await call('asset.approve',{assetId:ref.assetId,approved:true,confirm:true})
 await assert.rejects(()=>draw({points:[[4,3]],...ink}),/Approved/)
 assert.deepEqual((await image()).data,lockedAlpha.data)
})
test('native raster alpha-lock keeps normal-gradient rendering unchanged when opt-in omitted',()=>{
 const normal=bitmap(8,6),explicit=bitmap(8,6)
 const opts={kind:'gradient',points:[[0,0],[7,5]],color:'#112233',endColor:'#ddeeff',pattern:'dither'}
 stroke(normal,{...opts,points:opts.points.map(x=>[...x])})
 stroke(explicit,{...opts,points:opts.points.map(x=>[...x]),inkMode:'normal'})
 assert.deepEqual(normal.data,explicit.data)
 const b=bitmap(4,2);set(b,1,0,[30,60,90,77]);set(b,2,0,[30,60,90,255])
 stroke(b,{kind:'pencil',points:[[0,0],[3,0]],inkMode:'alpha-lock',color:'#ffffff',opacity:.5})
 assert.deepEqual(get(b,1,0),[143,158,173,77]);assert.deepEqual(get(b,2,0),[143,158,173,255]);assert.equal(get(b,0,0)[3],0);assert.equal(get(b,3,0)[3],0)
 // shade mask fractions select in a deterministic binary manner, not RGB blend.
 const m=bitmap(4,2);set(m,1,1,[255,255,255,127]);set(m,2,1,[255,255,255,128])
 set(b,1,1,color(base));set(b,2,1,color(base))
 stroke(b,{kind:'pencil',points:[[1,1],[2,1]],color:'#ffffff',...shade()},m)
 assert.deepEqual(get(b,1,1),color(base));assert.deepEqual(get(b,2,1),color(mid))
})
test('compact lean MCP dispatch + CLI path produce the same exact shaded RGBA on a blank canvas',async t=>{
 const client=new Client({name:'drawing-ink-test',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{PATH:process.env.PATH,SPRITEFORGE_DB:':memory:'}}))
 t.after(()=>client.close())
 const mcp=async(tool,args)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,args}});assert.ok(r.structuredContent?.ok,r.structuredContent?.error?.message);return r}
 const d=await mkdtemp(join(tmpdir(),'sf-drawing-ink-'));t.after(()=>rm(d,{recursive:true,force:true}))
 const cli=(tool,args)=>{const r=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env:{...process.env,SPRITEFORGE_DB:join(d,'studio.sqlite')},encoding:'utf8'}));assert.ok(r.ok,r.error?.message);return r.result}
 await mcp('style.update',{patch:{locked:false}});cli('style.update',{patch:{locked:false}})
 const asset={name:'Cross entry point brush',width:8,height:8}
 const mc=(await mcp('asset.create',asset)).structuredContent.result.assetId,cl=cli('asset.create',asset).assetId
 const ops=[{points:[[2,3],[5,3]],color:base},{points:[[0,3],[7,3],[0,3]],...ink},{points:[[3,3],[3,4]],inkMode:'alpha-lock',color:'#dfb7a0'}]
 const batch=(assetId)=>({steps:ops.map(o=>({tool:'draw.stroke',args:{assetId,...o}}))})
 await mcp('workflow.batch',batch(mc));cli('workflow.batch',batch(cl))
 const mr=await mcp('render.preview',{assetId:mc})
 const actual=mr.structuredContent.result.data??mr.content.find(c=>c.type==='image')?.data
 assert.ok(actual)
 const expected=cli('render.preview',{assetId:cl}).data
 assert.deepEqual(read(actual).data,read(expected).data)
 assert.deepEqual(get(read(actual),2,3),color(mid))
 assert.deepEqual(get(read(actual),3,3),color(ramp[3]))
 assert.equal(get(read(actual),3,4)[3],0)
})

test('saved protection rejects actual changed new-ink pixels atomically in offset canvas coordinates',async t=>{
 const {draw,image,call,ref,version}=await fixture(t)
 await draw({kind:'rectangle',filled:true,points:[[1,1],[4,4]],color:base})
 await call('layer.update',{...ref,patch:{x:3,y:2}})
 // Local [2,2] appears at canvas [5,4]. Local [2,3] appears at [5,5].
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:5,y:4,width:1,height:2})
 await call('protected_regions.save',{assetId:ref.assetId,name:'Guarded paint'})
 await call('selection.create_mask',{assetId:ref.assetId,mode:'clear'})
 const before=await image(),v=await version()
 for(const args of [
  {...ink,points:[[4,4],[7,4]]},
  {inkMode:'alpha-lock',color:ramp[3],points:[[4,5],[7,5]]},
  {...ink,points:[[7,4]],mirror:'x',mirrorX:6},
 ]){
  await assert.rejects(()=>draw(args),/saved protected region/)
  assert.equal(await version(),v)
  assert.deepEqual((await image()).data,before.data)
 }
 const badBatch={steps:[
  {tool:'draw.stroke',args:{...ref,points:[[4,4]],...ink}},
  {tool:'draw.stroke',args:{...ref,points:[[5,4]],...ink}},
 ]}
 await assert.rejects(()=>call('workflow.batch',badBatch),/saved protected region/)
 assert.equal(await version(),v)
 assert.deepEqual((await image()).data,before.data)
 // Selected clipping is respected; crossing a saved region outside the
 // selection cannot change that protected pixel.
 await call('selection.create_mask',{assetId:ref.assetId,mode:'rectangle',x:4,y:4,width:1,height:1})
 await draw({points:[[4,4],[7,4]],...ink})
 assert.deepEqual(get(await image(),4,4),color(mid))
 assert.deepEqual(get(await image(),5,4),color(base))
 await call('selection.create_mask',{assetId:ref.assetId,mode:'clear'})
 // Legacy normal brush remains intentionally unchanged. Turning the
 // protected pixel into a ramp endpoint lets a new-ink no-op cross it.
 await draw({points:[[5,4]],color:ramp[3]})
 const endpoint=await image()
 await draw({points:[[5,4]],...ink})
 assert.deepEqual((await image()).data,endpoint.data)
 await draw({points:[[5,4]],color:ramp[3],inkMode:'alpha-lock'})
 assert.deepEqual((await image()).data,endpoint.data)
 // A dynamic/posed saved-region mapping is rejected rather than guessed.
 await call('timeline.frame',{assetId:ref.assetId,index:0,action:'duplicate'})
 const animated=await image(1),av=await version()
 await assert.rejects(()=>draw({points:[[4,4]],frame:1,...ink}),/static unposed raster/)
 assert.equal(await version(),av)
 assert.deepEqual((await image(1)).data,animated.data)
})

test('locked no-op inks do not normalize pre-existing off-palette RGB',async t=>{
 const {draw,image,call}=await fixture(t)
 const unrelated='#439047'
 await draw({points:[[3,3]],color:unrelated})
 await draw({points:[[4,3]],color:ramp[3]})
 const before=await image()
 await call('style.update',{patch:{palette:ramp,locked:true}})
 await draw({points:[[3,3],[4,3]],...ink})
 assert.deepEqual((await image()).data,before.data,'non-ramp and clamped endpoint unchanged')
 await draw({points:[[3,3],[4,3]],color:'#dfb7a000',inkMode:'alpha-lock'})
 assert.deepEqual((await image()).data,before.data,'zero source alpha cannot silently normalize unrelated old RGB')
})
