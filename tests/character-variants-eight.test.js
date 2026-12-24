import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'
import { clipOrder } from '../core/clips.js'
import { leanMcpResponse } from '../core/mcp-response.js'
import { decode, region } from '../core/raster.js'
import { eightCharacterDirections } from '../core/direction-set.js'

const profiles={
 compact:['character-compact-rig-pro/art','compact-walk.spriteforge'],
 styled:['character-stylized-walk-pro/art','styled-walk.spriteforge'],
}
const paletteLayers=['Torso','Far upper arm','Near upper arm']
const colors=['#345a58','#56846b','#6f9877','#87ac7d','#c0ce9a']
const palettes=[['Copper','#603846','#965444','#b26d55','#d48c64','#e6bb8d'],['Blue','#293a57','#405778','#587498','#7898b6','#afc5d6']]
 .map(([name,...ramp])=>({name,layers:paletteLayers,mapping:colors.map((from,i)=>({from,to:ramp[i]}))}))
const hair=[{name:'Original hair',layers:[{name:'Hair',visible:true}]},{name:'Hidden hair',layers:[{name:'Hair',visible:false}]}]
function fixture(t,profile,database=':memory:'){
 const [path,file]=profiles[profile]
 const read=n=>readFileSync(new URL('../sample/'+path+'/'+n,import.meta.url))
 const source=read(file),proof=JSON.parse(read('walk-art-proof.json'))
 const engine=new Engine(database)
 if(database===':memory:')t.after(()=>engine.store.db.close())
 const imported=engine.call('project.import_file',{data:source.toString('base64')})
 assert.ok(imported.ok,imported.error?.message)
 const projectId=imported.result.id
 const call=(tool,args={})=>engine.call(tool,{projectId,...args})
 const run=(tool,args={})=>{const r=call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const state=()=>engine.store.load(projectId).p
 const version=()=>engine.store.row(projectId).version
 const recipe={assetId:proof.group.down,name:'QA '+profile,tag:'walk',position:1,palettes,equipment:profile==='compact'?hair.slice(0,1):hair}
 return {engine,call,run,state,version,projectId,proof,recipe,source,read,file}
}
function boundary(image){
 const ar=[];for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++)if(!x||!y||x===image.w-1||y===image.h-1)ar.push(image.data[(y*image.w+x)*4+3])
 return ar
}
function frameMotion(a){
 return {size:[a.width,a.height],anchor:a.anchor,pivot:a.pivot,skeleton:a.skeleton,rigs:a.rigs,clips:a.clips,
  frames:a.frames.map(f=>({...f,overrides:Object.fromEntries(Object.entries(f.overrides).map(([id,{pixels,...rest}])=>[id,rest]).filter(([,rest])=>Object.keys(rest).length))}))}
}
function assertActualVariants(f,original,preview,saved,recipe){
 const board=decode(Buffer.from(preview.data,'base64')),current=f.state()
 assert.deepEqual([board.w,board.h],[preview.cellSize[0]*8,preview.cellSize[1]*preview.count])
 assert.deepEqual(preview.directions,eightCharacterDirections)
 assert.deepEqual(saved.items.map(i=>i.views),preview.items.map(i=>i.views))
 let unchanged=0,mapped=0,changed=0,edges=0
 for(const [row,item] of saved.items.entries()){
  const palette=recipe.palettes.find(p=>p.name===item.palette),mapping=new Map(palette.mapping.map(m=>[parseInt(m.from.slice(1),16),parseInt(m.to.slice(1),16)]))
  const eq=recipe.equipment.find(e=>e.name===item.equipment)
  assert.deepEqual(Object.keys(item.directionSet.members),eightCharacterDirections)
  for(const [col,d] of eightCharacterDirections.entries()){
   const base=original.assets[f.proof.group[d]],v=current.assets[item.directionSet.members[d]]
   assert.deepEqual(current.assets[base.id],base)
   assert.deepEqual(frameMotion(v),frameMotion(base))
   const order=clipOrder(v,recipe.tag);assert.deepEqual(order,clipOrder(base,recipe.tag))
   const cell=f.engine.store.render(v,order[recipe.position])
   assert.deepEqual(region(board,col*cell.w,row*cell.h,cell.w,cell.h).data,cell.data)
   for(const [i,sourceLayer] of base.layers.entries()){
    const layer=v.layers[i]
    assert.equal(layer.name,sourceLayer.name)
    assert.equal(layer.visible,eq.layers.find(x=>x.name===layer.name)?.visible??sourceLayer.visible)
    for(let index=0;index<base.frames.length;index++){
     const prior=f.engine.store.render(base,index,sourceLayer.id),actual=f.engine.store.render(v,index,layer.id)
     const expected=Buffer.from(prior.data)
     if(palette.layers.includes(layer.name)){
      mapped++
      for(let offset=0;offset<expected.length;offset+=4)if(expected[offset+3]){
       const c=expected.readUIntBE(offset,3)
       if(mapping.has(c)){expected.writeUIntBE(mapping.get(c),offset,3);if(mapping.get(c)!==c)changed++}
      }
     }else unchanged++
     assert.deepEqual(actual.data,expected,layer.name+' '+d+' frame '+index)
    }
   }
   for(let i=0;i<base.frames.length;i++){
    const previous=boundary(f.engine.store.render(base,i)),next=boundary(f.engine.store.render(v,i))
    assert.deepEqual(next,previous,d+' frame '+i)
    if(previous.some(Boolean))edges++
   }
  }
 }
 assert.ok(changed>0&&mapped>0&&unchanged>0)
 return {unchanged,mapped,changed,edges}
}
test('actual 16px compact eight-view palette variants preserve all native layers, motion, source and atomic Undo', t=>{
 const f=fixture(t,'compact'),original=structuredClone(f.state()),version=f.version()
 const {recipe}=f
 const preview=f.run('character.preview_variants',recipe).result
 assert.equal(preview.count,2);assert.equal(preview.validation.framesChecked,64);assert.equal(preview.validation.edgeContact,undefined)
 assert.equal(f.version(),version);assert.deepEqual(f.state(),original)
 // Real compact hair is already covered in one back view: do not sell its hidden-layer toggle as a distinct matrix.
 const duplicate=f.call('character.preview_variants',{...recipe,equipment:hair})
 assert.equal(duplicate.error?.code,'DUPLICATE_VARIANT');assert.equal(f.version(),version)
 const reviewed={...recipe,expectedVersion:version,reviewToken:preview.reviewToken}
 assert.equal(f.call('character.create_variants',{...reviewed,preserveExistingEdgeContact:true}).error?.code,'CONFLICT')
 // Fail in the last view of the second row; all prior native clones and the revision must roll back.
 const render=f.engine.store.render;let injected=false
 f.engine.store.render=function(a,...args){
  if(a.name==='QA compact · Blue · Original hair · Back-right'){injected=true;throw Error('QA late eighth-view failure')}
  return render.call(this,a,...args)
 }
 try{assert.match(f.call('character.create_variants',reviewed).error?.message,/late eighth-view failure/);assert.ok(injected)}
 finally{f.engine.store.render=render}
 assert.deepEqual(f.state(),original);assert.equal(f.version(),version)
 const saved=f.run('character.create_variants',reviewed)
 assert.equal(saved.result.assetIds.length,16);assert.equal(saved.version,version+1)
 const proof=assertActualVariants(f,original,preview,saved.result,recipe)
 assert.equal(proof.edges,0);assert.equal(proof.mapped,16*5*3);assert.equal(proof.unchanged,16*5*13)
 const committed=structuredClone(f.state())
 f.run('history.undo');assert.deepEqual(f.state(),original)
 f.run('history.redo');assert.deepEqual(f.state(),committed)
 // Incomplete reciprocal set is rejected even though all previously saved clones survive.
 f.run('history.undo')
 const complete=f.state(),completeVersion=f.version()
 assert.equal(f.call('asset.delete',{assetId:f.proof.group['up-right']}).error?.code,'DEPENDENCY_CONFLICT')
 assert.deepEqual(f.state(),complete);assert.equal(f.version(),completeVersion)
 // Model a pre-existing corrupted database directly; the public delete no longer creates it.
 const broken=f.engine.store.load(f.projectId);delete broken.p.assets[f.proof.group['up-right']]
 f.engine.store.save(broken.p,broken.row,'adversarial legacy fixture')
 const missingVersion=f.version(),missing=f.call('character.preview_variants',recipe)
 assert.equal(missing.ok,false);assert.equal(f.version(),missingVersion)
 assert.deepEqual(f.read(f.file),f.source)
})
test('actual 32px eight-view matrix: strict source edge refusal, explicit exact all-frame edge preservation, and no new alpha', t=>{
 const f=fixture(t,'styled'),original=structuredClone(f.state()),version=f.version()
 const failed=f.call('character.preview_variants',f.recipe)
 assert.equal(failed.error?.code,'VARIANT_QA_FAILED');assert.match(failed.error.message,/canvas-edge/)
 assert.equal(f.version(),version);assert.deepEqual(f.state(),original)
 const recipe={...f.recipe,preserveExistingEdgeContact:true}
 const preview=f.run('character.preview_variants',recipe).result
 assert.equal(preview.count,4);assert.equal(preview.validation.framesChecked,256)
 assert.deepEqual(preview.validation.edgeContact,{policy:'exact-source-boundary-alpha',framesChecked:288,sourceEdgeFrames:4,
  framesWithPreservedContact:16,limitation:'Existing contact is retained; raster boundary equality cannot prove pixels outside the source canvas.'})
 const lean=leanMcpResponse({ok:true,tool:'character.preview_variants',result:preview})
 assert.deepEqual(JSON.parse(lean.text).result.validation.edgeContact,preview.validation.edgeContact)
 const reviewed={...recipe,expectedVersion:version,reviewToken:preview.reviewToken}
 assert.equal(f.call('character.create_variants',{...reviewed,preserveExistingEdgeContact:false}).error?.code,'CONFLICT')
 // Deliberately alter a source-owned edge alpha in one rendered variant. The
 // unchanged recipe token cannot authorize the resulting different boundary.
 const render=f.engine.store.render;let changedEdge=false
 // Inject persistently across both audit and all-frame check; one transient
 // cache copy alone would not demonstrate a changed variant frame.
 f.engine.store.render=function(a,index,layerId,...args){
  const image=render.call(this,a,index,layerId,...args)
  if(!layerId&&a.name.startsWith('QA styled · Copper')){
   for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++)if(!x||!y||x===image.w-1||y===image.h-1){
    const j=(y*image.w+x)*4+3
    if(image.data[j]===255){image.data[j]=128;changedEdge=true;return image}
   }
  }
  return image
 }
 try{assert.match(f.call('character.create_variants',reviewed).error?.message,/source edge alpha changed/);assert.ok(changedEdge)}
 finally{f.engine.store.render=render}
 assert.deepEqual(f.state(),original);assert.equal(f.version(),version)
 const saved=f.run('character.create_variants',reviewed)
 assert.equal(saved.result.assetIds.length,32)
 assert.deepEqual(saved.result.validation.edgeContact,preview.validation.edgeContact)
 const proof=assertActualVariants(f,original,preview,saved.result,recipe)
 assert.equal(proof.edges,16);assert.equal(proof.mapped,32*9*3);assert.equal(proof.unchanged,32*9*13)
 f.run('history.undo');assert.deepEqual(f.state(),original)
 assert.deepEqual(f.read(f.file),f.source)
})
test('edge-preserve rejects newly enabled edge-touching layers even in an unreviewed Idle frame',t=>{
 const f=fixture(t,'compact')
 for(const assetId of Object.values(f.proof.group)){
  const layerId=f.run('layer.create',{assetId,name:'QA hidden edge'}).result.layerId
  f.run('draw.set_pixel',{assetId,layerId,frame:0,x:0,y:7,color:'#56846b'})
  f.run('layer.update',{assetId,layerId,patch:{visible:false}})
 }
 const before=structuredClone(f.state()),version=f.version()
 const recipe={...f.recipe,palettes:palettes.slice(0,1),preserveExistingEdgeContact:true,equipment:[{name:'Revealed',layers:[{name:'QA hidden edge',visible:true}]}]}
 const denied=f.call('character.preview_variants',recipe)
 assert.equal(denied.error?.code,'VARIANT_QA_FAILED');assert.match(denied.error.message,/visibility changes on an edge-touching layer/)
 assert.equal(f.version(),version);assert.deepEqual(f.state(),before)
})
test('actual compact matrix preview PNG, validation and token are identical SDK/CLI/REST/lean MCP',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-eight-variants-')),database=join(dir,'qa.sqlite'),f=fixture(t,'compact',database)
 const sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 const client=new Client({name:'eight-variant-proof',version:'1'});let server
 try{
  const recipe={...f.recipe,projectId:f.projectId,palettes:palettes.slice(0,1)}
  const version=f.version(),before=structuredClone(f.state())
  const expected=f.run('character.preview_variants',recipe).result
  assert.deepEqual((await sdk.call('character.preview_variants',recipe)).result,expected)
  const cli=spawnSync(process.execPath,['cli.js','character.preview_variants',JSON.stringify(recipe)],{env,encoding:'utf8',maxBuffer:12_000_000})
  assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
  server=await testServer(database)
  const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.preview_variants',args:recipe})})
  assert.equal(http.status,200);assert.deepEqual((await http.json()).result,expected)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {projectId,...args}=recipe
  const m=await client.callTool({name:'system.invoke',arguments:{tool:'character.preview_variants',args,projectId}})
  assert.ok(m.structuredContent.ok,JSON.stringify(m.structuredContent.error))
  const image=m.content.find(c=>c.type==='image')
  assert.deepEqual({...m.structuredContent.result,data:image.data},expected)
  assert.equal(f.version(),version);assert.deepEqual(f.state(),before)
  const committed=await client.callTool({name:'system.invoke',arguments:{tool:'character.create_variants',args:{...args,reviewToken:expected.reviewToken},expectedVersion:version,projectId}})
  assert.ok(committed.structuredContent.ok,JSON.stringify(committed.structuredContent.error))
  assert.equal(committed.structuredContent.result.assetIds.length,8)
  assert.deepEqual(committed.structuredContent.result.items[0].views,expected.items[0].views)
 }finally{
  await client.close();await server?.stop();await sdk.close();f.engine.store.db.close()
  rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})
 }
})
