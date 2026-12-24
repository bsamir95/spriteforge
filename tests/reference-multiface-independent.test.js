import test from 'node:test'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {bitmap,decode,png,set} from '../core/raster.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

// Exact pixel-center oracle using closed polygons and triangle areas, independent of the raster helpers.
const plus=([x,y],[a,b])=>[x+a,y+b]
const minus=([x,y],[a,b])=>[x-a,y-b]
const doubled=([x,y])=>[2*x,2*y]
const area=([ax,ay],[bx,by],[cx,cy])=>(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
function inside(p,polygon) {
  const signs=polygon.map((a,i)=>area(a,polygon[(i+1)%polygon.length],p))
  return signs.every(q=>q>=0)||signs.every(q=>q<=0)
}
function onSegment(p,a,b) {
  return area(a,b,p)===0 && p.every((v,i)=>v>=Math.min(a[i],b[i]) && v<=Math.max(a[i],b[i]))
}
function oracle(w,h,{joint,left,right,height},getSource={}) {
  const C=doubled(joint), L=plus(C,doubled(left)), R=plus(C,doubled(right)), F=minus(plus(L,R),C), D=[0,2*height]
  const cd=plus(C,D), ld=plus(L,D), rd=plus(R,D)
  const outline=[F,R,rd,cd,ld,L]
  const quads={
    front:[L,C,cd,ld],
    right:[C,R,rd,cd],
    top:[L,C,R,F],
  }
  const neighborSeams={ 'front:right':[C,cd], 'front:top':[L,C], 'right:top':[C,R] }
  const output=Buffer.alloc(w*h*4)
  const owner=Array(w*h).fill(null)
  const details={union:0,shared:0,outer:0,perFace:{front:0,right:0,top:0},sampled:{front:new Set,right:new Set,top:new Set}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,p=[2*x+1,2*y+1]
    const hits=Object.keys(quads).filter(face=>inside(p,quads[face]))
    const expected=inside(p,outline)
    assert.equal(hits.length>0,expected,`coverage mismatch at ${x},${y}`)
    if(!expected)continue
    details.union++
    if(outline.some((v,i)=>onSegment(p,v,outline[(i+1)%outline.length])))details.outer++
    if(hits.length>1){
      assert.equal(hits.length,2)
      assert.ok(onSegment(p,...neighborSeams[hits.join(':')]),`positive-area overlap at ${x},${y}`)
      details.shared++
    }
    const face=hits[0]
    owner[i]=face
    details.perFace[face]++
    const src=getSource[face]
    if(!src)continue
    const [a,b,,d]=quads[face],whole=area(a,b,d)
    const u=area(a,p,d)/whole,v=area(a,b,p)/whole
    assert.ok(u>=0&&u<=1&&v>=0&&v<=1)
    const sx=Math.min(src.w-1,Math.floor(area(a,p,d)*src.w/whole)),sy=Math.min(src.h-1,Math.floor(area(a,b,p)*src.h/whole))
    details.sampled[face].add(`${sx},${sy}`)
    const rgba=src.rgbaAt(sx,sy)
    assert.equal(rgba[3],255)
    output.set(rgba,i*4)
  }
  return {output,owner,...details,sampled:Object.fromEntries(Object.entries(details.sampled).map(([k,v])=>[k,v.size]))}
}

const PRE='reference_multiface.preview', APPLY='reference_multiface.apply'
const read=s=>decode(Buffer.from(s,'base64'))
const g={joint:[36,23],left:[-24,0],right:[10,-8],height:22}
const apiGeometry=({joint,left,right,height})=>({joint,left:left.map((v,i)=>v+joint[i]),right:right.map((v,i)=>v+joint[i]),height})
function synthetic(role,w,h) {
 const f=bitmap(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)set(f,x,y,[40+role*30,75+((x+3*y)%2)*40,95,255])
 return f
}
const plan=(name,geometry,faces,expectedVersion)=>({name,faces,geometry:apiGeometry(geometry),canvas:{width:64,height:64},expectedVersion,planar:true})
const art=(n,revision='v2')=>decode(readFileSync(new URL('../sample/reference-multiface/'+revision+'/'+n+'.png',import.meta.url)))
const cwd=new URL('../',import.meta.url)
const wood={front:art('front'),right:art('side'),top:art('top')}

function harness(database=':memory:'){
 const eng=new Engine(database)
 const call=(t,args={})=>{const r=eng.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
 const ver=()=>call('workspace.inspect').version
 const snap=()=>structuredClone(eng.store.load('woodland').p)
 const render=(assetId,projectId)=>call('render.preview',{assetId,...(projectId?{projectId}:{})}).result.data
 function sourceFixture(name,files) {
  const faces={},sources={},baselines={}
  for(const role of ['front','right','top']){
   const f=files[role], png64=png(f).toString('base64')
   const a=call('image.import',{name:name+' '+role,png:png64}).result.asset
   faces[role]={assetId:a.id,layerId:a.layers[0].id,sourceRect:{x:0,y:0,width:f.w,height:f.h}}
   baselines[a.id]=render(a.id)
   sources[role]={w:f.w,h:f.h,rgbaAt:(x,y)=>f.data.subarray((y*f.w+x)*4,(y*f.w+x)*4+4)}
  }
  return {faces,sources,baselines}
 }
 const refuse=(tool,args)=>{const a=snap(),v=ver(),r=eng.call(tool,args);assert.equal(r.ok,false,'Accepted bad input: '+JSON.stringify(args));assert.deepEqual(snap(),a);assert.equal(ver(),v);return r.error?.message}
 return {eng,call,ver,snap,render,sourceFixture,refuse}
}

test('original wooden crate: native RGBA, each editable layer, actual SDK/CLI/REST/MCP and reversible draft',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'spriteforge-multiface-qa-')),database=join(dir,'db.sqlite')
 const {eng,call,ver,snap,render,sourceFixture,refuse}=harness(database),sdk=studio({database})
 const env={...process.env,SPRITEFORGE_DB:database},cl=new Client({name:'independent-multiface-qa',version:'1'})
 let server
 try{
  const {faces,sources,baselines}=sourceFixture('QA actual original three-plane timber',wood)
  const v=ver(),old=snap()
  const args=plan('Independent original wood',g,faces,v),p=call(PRE,args).result
  const O=oracle(64,64,g,sources)
  assert.deepEqual(read(p.after).data,O.output)
  assert.deepEqual(read(p.after).data,art('coherent-1x').data)
  assert.equal(p.metrics.opaquePixels,O.union)
  assert.equal(p.metrics.transparentHoles,0)
  assert.equal(p.metrics.interiorOverlaps,0)
  assert.equal(p.metrics.newColors,0)
  for(const [role,pixels] of Object.entries(O.perFace)){
   const fm=p.metrics.faces[role]
   assert.equal(fm.projectedTexels,pixels)
   assert.equal(fm.distinctSourceTexelsSampled,O.sampled[role])
   assert.equal(fm.entireColorsLost,0)
  }
  assert.equal(p.metadataNeedsReview,true)
  assert.deepEqual(snap(),old)
  assert.equal(ver(),v)
  const {expectedVersion,...rest}=args
  await cl.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env,cwd:fileURLToPath(cwd)}))
  server=await testServer(database)
  assert.deepEqual((await sdk.call(PRE,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',PRE,JSON.stringify(args)],{cwd,env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr||cli.stdout)
  assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const resp=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:PRE,args})})
  assert.equal(resp.status,200)
  assert.deepEqual((await resp.json()).result,p)
  const invoke=(tool,args,expectedVersion)=>cl.callTool({name:'system.invoke',arguments:{tool,args,expectedVersion}})
  const result=await invoke(PRE,rest,v)
  assert.equal(result.structuredContent.ok,true,JSON.stringify(result.structuredContent.error))
  const images=result.content.filter(r=>r.type==='image').map(r=>r.data)
  const expanded={...result.structuredContent.result}
  assert.deepEqual(images,[p.after]);assert.equal(expanded.after,undefined);expanded.after=images[0]
  assert.ok(!result.content.filter(r=>r.type==='text').some(r=>r.text.includes(p.after.slice(0,160))))
  assert.deepEqual(expanded,p)
  assert.deepEqual(snap(),old)
  refuse(APPLY,{...args,approved:false,fingerprint:p.fingerprint})
  refuse(APPLY,{...args,approved:true,fingerprint:'0'.repeat(64)})
  const out=await invoke(APPLY,{...rest,approved:true,fingerprint:p.fingerprint},v)
  assert.equal(out.structuredContent.ok,true,JSON.stringify(out.structuredContent.error))
  assert.equal(out.structuredContent.version,v+1)
  const target=out.structuredContent.result.assetId
  assert.ok(!Object.hasOwn(baselines,target))
  assert.equal(render(target),p.after)
  const saved=snap().assets[target]
  assert.deepEqual(saved.layers.map(layer=>layer.name),['Front','Right','Top'])
  for(const [index,role] of ['front','right','top'].entries()){
   const layer=saved.layers[index]
   const actual=eng.store.pixels(saved,layer.pixels)
   const expected=Buffer.alloc(O.output.length)
   for(const [i,owner] of O.owner.entries())if(owner===role)O.output.copy(expected,i*4,i*4,i*4+4)
   assert.deepEqual(actual.data,expected)
  }
  for(const [id,b] of Object.entries(baselines)){assert.equal(render(id),b);assert.deepEqual(snap().assets[id],old.assets[id])}
  call('history.undo');assert.deepEqual(snap(),old)
  call('history.redo');assert.equal(render(target),p.after)
  const opened=call('project.import_file',{data:call('project.export_file').result.data}).result.id
  assert.equal(render(target,opened),p.after);for(const [id,b] of Object.entries(baselines))assert.equal(render(id,opened),b)
 }finally{await cl.close();await server?.stop();await sdk.close();eng.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})

test('exact shared-edge ties and every invalid source remain non-destructive',t=>{
 const {eng,call,ver,snap,sourceFixture,refuse}=harness()
 t.after(()=>eng.store.db.close())
 const {faces}=sourceFixture('QA guard wood',wood)
 const tied={joint:[26,15],left:[-17,-7],right:[13,-5],height:16}
 const tie=sourceFixture('QA seam tie',{front:synthetic(0,17,16),right:synthetic(1,13,16),top:synthetic(2,17,10)})
 const v=ver(),old=snap()
 const tiePlan=plan('Independent adversarial seam tie',tied,tie.faces,v),tieOracle=oracle(64,64,tied,tie.sources)
 const tieResult=call(PRE,tiePlan).result
 assert.deepEqual(read(tieResult.after).data,tieOracle.output)
 assert.equal(tieOracle.shared,2);assert.equal(tieOracle.outer,4);assert.equal(tieResult.metrics.seamTiePixels,2)
 assert.equal(tieResult.metrics.opaquePixels,658)
 assert.equal(tieResult.metrics.transparentHoles,0)
 assert.equal(tieResult.metrics.interiorOverlaps,0)
 assert.deepEqual(snap(),old)
 const args=plan('Invalid variants',g,faces,v)
 const invalid=[
  {geometry:{...args.geometry,left:[58,23]}}, {geometry:{...args.geometry,right:[46,23]}}, {geometry:{...args.geometry,right:[46,31]}},
  {geometry:{...args.geometry,joint:[4,23]}}, {geometry:{...args.geometry,height:0}}, {geometry:{...args.geometry,height:60}},
  {geometry:{...args.geometry,right:[37,4]}},
  {faces:{...faces,right:{...faces.right,layerId:'not-the-right-layer'}}},
  {faces:{...faces,right:{...faces.right,sourceRect:{...faces.right.sourceRect,width:11}}}},
  {faces:{...faces,right:{...faces.right,assetId:faces.front.assetId,layerId:faces.front.layerId}}},
  {faces:{...faces,right:{...faces.right,sourceRect:{...faces.right.sourceRect,width:9}}}},
 ]
 const failures=invalid.map(over=>refuse(PRE,{...args,...over}))
 const damaged=art('top')
 damaged.data[3]=128
 const a=call('image.import',{name:'QA partial alpha',png:png(damaged).toString('base64')}).result.asset
 failures.push(refuse(PRE,{...args,expectedVersion:ver(),faces:{...faces,top:{...faces.top,assetId:a.id,layerId:a.layers[0].id}}}))
 call('selection.create_mask',{assetId:faces.front.assetId,mode:'rectangle',x:0,y:0,width:1,height:1})
 call('protected_regions.save',{assetId:faces.front.assetId,name:'QA protected face'})
 failures.push(refuse(PRE,{...args,expectedVersion:ver()}))
 call('history.undo')
 call('style.update',{patch:{locked:true,palette:['#000000']}})
 failures.push(refuse(PRE,{...args,expectedVersion:ver()}))
 for(const [i,re] of [[9,/overlap/],[10,/exact native/],[11,/fully opaque/],[12,/protected/],[13,/locked project palette/]])assert.match(failures[i],re)
})
