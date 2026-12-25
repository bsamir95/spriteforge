import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {decode,get,color} from '../core/raster.js'
const image=s=>decode(Buffer.from(s,'base64'))
const shape=(pts)=>({start:pts[0],segments:pts.slice(1).map(to=>({kind:'line',to})),closed:true})
const pixel=(x,y)=>[x,y]
const metadata=a=>Object.fromEntries(['anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective','layers','frames'].map(k=>[k,a[k]]))
const geometry=a=>Object.fromEntries(['anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective'].map(k=>[k,a[k]]))
const eq=(a,b)=>assert.deepEqual(a.data,b.data)
const ink=color('#896047'),light=color('#d9a36a'),clear=[0,0,0,0]
const isOpaque=(im,x,y)=>get(im,x,y)[3]===255
function comps(im){
 const seen=new Set();let count=0
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++)if(isOpaque(im,x,y)&&!seen.has(y*im.w+x)){
  const q=[y*im.w+x];seen.add(q[0]);count++
  for(let i=0;i<q.length;i++){
   const x0=q[i]%im.w,y0=Math.floor(q[i]/im.w)
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x0+dx,b=y0+dy,n=b*im.w+a
    if(a>=0&&a<im.w&&b>=0&&b<im.h&&isOpaque(im,a,b)&&!seen.has(n)){q.push(n);seen.add(n)}}
  }
 }
 return count
}
test('native editable concave L and independent nested hole stay exact; thin cubic contour connected; preview/apply/Undo and metadata preserved',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const invoke=async(tool,args={})=>app.call(tool,args),go=async(tool,args={})=>(await invoke(tool,args)).result
 const a=(await go('asset.create',{name:'Compound L with hole',width:40,height:40})).asset,assetId=a.id
 await go('asset.update',{assetId,patch:{anchor:[.3,.8],pivot:[.3,.8],collision:{x:5,y:25,width:9,height:3}}})
 const before=await go('asset.inspect',{assetId})
 const outer=shape([[5,5],[26,5],[26,12],[14,12],[14,28],[5,28]])
 const hole=shape([[7,16],[11,16],[11,20],[7,20]])
 const req={assetId,contours:[outer,hole],fill:'#896047'}
 const ver=(await invoke('workspace.inspect')).version,p=await invoke('native_contour.preview',{...req,expectedVersion:ver})
 const im=image(p.result.layerData);let exactCount=0
 for(let y=0;y<40;y++)for(let x=0;x<40;x++){
  const expected=((x>=5&&x<26&&y>=5&&y<12)||(x>=5&&x<14&&y>=12&&y<28))&&!(x>=7&&x<11&&y>=16&&y<20)
  assert.deepEqual(get(im,x,y),expected?ink:clear);exactCount+=+expected
 }
 assert.equal(p.result.metrics.paintPixels,exactCount);assert.equal(exactCount,275)
 const result=await go('native_contour.apply',{...req,expectedVersion:p.version,fingerprint:p.result.fingerprint})
 assert.equal((await invoke('workspace.inspect')).version,ver+1)
 assert.deepEqual(geometry((await go('asset.inspect',{assetId})).asset),geometry(before.asset))
 await go('selection.create_mask',{assetId,mode:'rectangle',x:8,y:16,width:1,height:1})
 await go('protected_regions.save',{assetId,name:'Keep transparent hole'})
 await go('selection.create_mask',{assetId,mode:'clear'})
 const stale=(await invoke('workspace.inspect')).version
 await assert.rejects(()=>invoke('native_contour.preview',{assetId,layerId:result.layerId,contours:[outer],fill:'#896047',expectedVersion:stale}),/protected pixel/)
 // One-pixel Bézier branch uses geometry tool, not a synthetic screenshot.
 const branch={assetId,name:'Thin branch',contours:[{start:[18,23],segments:[{kind:'cubic',control1:[24,16],control2:[31,32],to:[34,21]}],closed:false}],stroke:{color:'#d9a36a',startWidth:1,endWidth:1}}
 const bp=await invoke('native_contour.preview',{...branch,expectedVersion:stale}),br=image(bp.result.layerData)
 assert.equal(comps(br),1);assert.deepEqual(get(br,18,23),light);assert.deepEqual(get(br,34,21),light)
 const applied=await go('native_contour.apply',{...branch,expectedVersion:bp.version,fingerprint:bp.result.fingerprint})
 assert.deepEqual((await go('native_contour.inspect',{assetId,layerId:applied.layerId})).recipe,{contours:branch.contours,stroke:branch.stroke})
 await go('history.undo')
 assert.equal((await go('render.preview',{assetId})).data,p.result.data)
})
async function thinFixture(app,axis='x'){
 const {asset}= (await app.call('asset.create',{name:'Thin stem with transverse gap',width:24,height:24})).result,assetId=asset.id,layerId=asset.layers[0].id
 const xy=(v,u)=>axis==='x'?[v,u]:[u,v]
 await app.call('asset.update',{assetId,patch:{anchor:[.5,.8],pivot:[.5,.8],collision:{x:9,y:16,width:3,height:3}}})
 for(let u=4;u<=12;u++)if(u!==8)await app.call('draw.stroke',{assetId,layerId,kind:'pencil',color:u<8?'#896047':'#d9a36a',points:[xy(10,u)]})
 const extra=(await app.call('layer.create',{assetId,name:'Independent neighbour'})).result.layerId
 await app.call('draw.stroke',{assetId,layerId:extra,color:'#896047',points:[[2,2]]})
 const choose=()=>app.call('selection.create_mask',{assetId,mode:'rectangle',x:axis==='x'?10:4,y:axis==='x'?4:10,width:axis==='x'?1:9,height:axis==='x'?9:1})
 await choose()
 return {assetId,layerId,extra,axis,xy,choose,seam:10,anchor:'center',amount:2}
}
test('single-center 1→5 px both axes, exact colours/gaps/protected center, one undo, metadata and untouched source',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 for(const axis of ['x','y']){
  const {xy,choose,extra,...req}=await thinFixture(app,axis),{assetId,layerId}=req
  // Protect one original center pixel; symmetric repeat is additive only.
  const [x,y]=xy(10,4);await app.call('selection.create_mask',{assetId,mode:'rectangle',x,y,width:1,height:1})
  await app.call('protected_regions.save',{assetId,name:'Pinned original center'})
  await choose()
  const original=(await app.call('asset.inspect',{assetId})).result.asset
  const before=(await app.call('render.preview',{assetId})).result.data
  const p=await app.call('component_reshape.preview',req),m=p.result.metrics
  assert.deepEqual(m.seams,[10,10]);assert.equal(m.addedPixels,32);assert.equal(m.movedPixels,0);assert.equal(m.changedPixels,32)
  const after=image(p.result.after),old=image(before)
  for(let v=0;v<24;v++)for(let u=0;u<24;u++){
   const expected=v>=8&&v<=12&&u>=4&&u<=12&&u!==8?(u<8?ink:light):get(old,...xy(v,u))
   assert.deepEqual(get(after,...xy(v,u)),expected)
  }
  const saved=(await app.call('component_reshape.apply',{...req,expectedVersion:p.version,fingerprint:p.result.fingerprint})).result.assetId
  assert.equal((await app.call('render.preview',{assetId:saved})).result.data,p.result.after)
  assert.equal((await app.call('render.preview',{assetId})).result.data,before)
  assert.deepEqual(geometry((await app.call('asset.inspect',{assetId:saved})).result.asset),geometry(original))
  assert.equal((await app.call('protected_regions.list',{assetId:saved})).result.regions.length,1)
  const archive=(await app.call('editable_asset.export',{assetId:saved})).result
  await app.call('history.undo');await assert.rejects(()=>app.call('asset.inspect',{assetId:saved}))
  const pv=await app.call('editable_asset.preview',{data:archive.data})
  const restored=(await app.call('editable_asset.restore',{data:archive.data,expectedVersion:pv.version,fingerprint:pv.result.fingerprint})).result.assetId
  assert.equal((await app.call('render.preview',{assetId:restored})).result.data,p.result.after)
 }
})
test('one seam is safe only for truly one-axis-wide selection; destination protection, overlap, overflow and off-seam fail closed',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {xy,choose,extra,...req}=await thinFixture(app),{assetId,layerId}=req
 await app.call('selection.create_mask',{assetId,mode:'rectangle',x:9,y:5,width:1,height:1})
 const region=(await app.call('protected_regions.save',{assetId,name:'Protected target'})).result.regionId
 await choose()
 let v=(await app.call('workspace.inspect')).version
 await assert.rejects(()=>app.call('component_reshape.preview',req),/protected area/)
 assert.equal((await app.call('workspace.inspect')).version,v)
 await app.call('protected_regions.remove',{assetId,regionId:region})
 await app.call('selection.create_mask',{assetId,mode:'clear'})
 await app.call('draw.stroke',{assetId,layerId:extra,color:'#896047',points:[[11,5]]})
 await choose()
 await assert.rejects(()=>app.call('component_reshape.preview',req),/overlap another layer/)
 await app.call('selection.create_mask',{assetId,mode:'clear'})
 await app.call('draw.stroke',{assetId,layerId:extra,kind:'eraser',points:[[11,5]]})
 await app.call('draw.stroke',{assetId,layerId,color:'#896047',points:[[11,5]]})
 await choose()
 await assert.rejects(()=>app.call('component_reshape.preview',req),/outside the selected component/)
 await assert.rejects(()=>app.call('component_reshape.preview',{...req,seam:11}),/leading half/)
 await assert.rejects(()=>app.call('component_reshape.preview',{...req,anchor:'start'}),/trailing edge/)
 const a=(await app.call('asset.create',{name:'Canvas boundary',width:8,height:8})).result.asset
 await app.call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,color:'#896047',points:[[0,2],[0,5]]})
 await app.call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:0,y:2,width:1,height:4})
 await assert.rejects(()=>app.call('component_reshape.preview',{assetId:a.id,layerId:a.layers[0].id,axis:'x',seam:0,amount:1,anchor:'center'}),/leave the canvas/)
})
test('actual original blank dead branch detail thickens 3→9 pixels through SDK, CLI, MCP same tool; source persists',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-single-seam-')),database=join(dir,'qa.sqlite'),app=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 const client=new Client({name:'single-seam-qa',version:'1'})
 try{
  const archive=readFileSync('sample/blank-asset-benchmark/botany/dead.sfasset.zip').toString('base64'),pv=await app.call('editable_asset.preview',{data:archive})
  const assetId=(await app.call('editable_asset.restore',{data:archive,expectedVersion:pv.version,fingerprint:pv.result.fingerprint})).result.assetId
  const a=(await app.call('asset.inspect',{assetId})).result.asset,l=a.layers.find(l=>l.name==='Light-side clusters and bark details')
  await app.call('selection.create_mask',{assetId,mode:'rectangle',x:46,y:13,width:1,height:3})
  const req={assetId,layerId:l.id,axis:'x',seam:46,amount:1,anchor:'center'},version=(await app.call('workspace.inspect')).version
  const p=(await app.call('component_reshape.preview',{...req,expectedVersion:version})).result
  assert.deepEqual(p.metrics.beforeBounds,{x:46,y:13,w:1,h:3});assert.deepEqual(p.metrics.afterBounds,{x:45,y:13,w:3,h:3})
  assert.equal(p.metrics.addedPixels,6);assert.equal(p.metrics.movedPixels,0);assert.equal(p.metrics.changedPixels,6)
  const cli=spawnSync(process.execPath,['cli.js','component_reshape.preview',JSON.stringify({...req,expectedVersion:version})],{env,encoding:'utf8',maxBuffer:4e6});assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const m=await client.callTool({name:'system.invoke',arguments:{tool:'component_reshape.preview',args:req,expectedVersion:version}})
  assert.ok(!m.isError,JSON.stringify(m.structuredContent))
  const result=m.structuredContent.result
  assert.deepEqual(result.metrics,p.metrics);assert.equal(result.fingerprint,p.fingerprint)
  const b=image(p.before),after=image(p.after)
  for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
   const expected=y>=13&&y<=15&&(x===45||x===47)?get(b,46,y):get(b,x,y)
   assert.deepEqual(get(after,x,y),expected)
  }
  const saved=await client.callTool({name:'system.invoke',arguments:{tool:'component_reshape.apply',args:{...req,fingerprint:p.fingerprint},expectedVersion:version}})
  assert.ok(!saved.isError,JSON.stringify(saved.structuredContent))
  const copyId=saved.structuredContent.result.assetId
  assert.equal((await app.call('render.preview',{assetId:copyId})).result.data,p.after)
  assert.equal((await app.call('render.preview',{assetId})).result.data,p.before)
  assert.deepEqual(geometry((await app.call('asset.inspect',{assetId:copyId})).result.asset),geometry(a))
 }finally{await client.close();app.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
