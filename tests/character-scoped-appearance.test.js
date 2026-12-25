import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { studio } from '../sdk.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from '../scripts/test-server.js'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

function setup(t,database=':memory:',close=true) {
  const engine = new Engine(database)
  if(close)t.after(() => engine.store.db.close())
  const run = (name, args = {}) => {
    const r = engine.call(name, args)
    assert.ok(r.ok, name + ': ' + r.error?.message)
    return r.result
  }
  const make = (name, ink) => {
    const { assetId } = run('asset.create', { name, width: 16, height: 16 })
    const { layerId } = run('layer.create', { assetId, name: 'Hand prop' })
    const { layerId: front } = run('layer.create', { assetId, name: 'Front obstruction' })
    run('draw.set_pixel',{ assetId,layerId, x:9,y:10,color:ink })
    run('draw.set_pixel',{ assetId,layerId:front, x:9,y:10,color:'#ffffff' })
    run('skeleton.add_bone',{ assetId, boneId:'root', offset:[8,8] })
    run('skeleton.add_bone',{ assetId, boneId:'hand', parentId:'root', offset:[1,2] })
    run('skeleton.bind_layer',{ assetId,layerId,boneId:'hand',pivot:[9,10] })
    for(let i=0;i<3;i++)run('timeline.frame',{assetId,index:i,action:'duplicate'})
    for(const i of [0,1,2,3])run('timeline.frame',{assetId,index:i,action:'update',tag:i<2?'walk':'attack',duration:80+i*10,event:'event-'+i})
    run('timeline.clip',{assetId,tag:'walk',direction:'right',loop:true,order:[1,0,1]})
    run('timeline.clip',{assetId,tag:'attack',direction:'right',loop:false,order:[2,3]})
    return { assetId,layerId,front }
  }
  const raw = (id,projectId='woodland') => engine.store.load(projectId).p.assets[id]
  const version = () => engine.store.row('woodland').version
  const render = (id,i,layer) => engine.store.render(raw(id),i,layer)
  const target = make('Target hand','#c44a42'), donor=make('Donor hand','#31b892')
  const args = (others={})=>({assetId:target.assetId,sourceAssetId:donor.assetId,slot:'custom',
    layerPairs:[{targetLayerId:target.layerId,sourceLayerId:donor.layerId}],indices:[2,3],...others})
  return {engine,run,raw,version,render,target,donor,args}
}

test('selected custom slot copies explicit donor cel pixels, detaches just selected links, preserves poses, depth and timeline, and roundtrips', (t) => {
  const {engine,run,raw,version,render,target,donor,args}=setup(t)
  const T=target.assetId,D=donor.assetId,l=target.layerId,dl=donor.layerId
  run('draw.set_pixel',{assetId:D,layerId:dl,frame:2,x:10,y:10,color:'#cbaf4c'})
  run('timeline.keyframe',{assetId:D,layerId:dl,index:2,x:3,y:3,opacity:0})
  run('timeline.keyframe',{assetId:T,layerId:l,index:2,x:-1,y:2,opacity:.7})
  run('timeline.layer_order',{assetId:T,index:2,layerId:l,referenceId:target.front,position:'front'})
  run('skeleton.pose',{assetId:T,index:2,boneId:'hand',degrees:25})
  run('timeline.cel',{assetId:T,layerId:l,index:2,from:0,op:'link'})
  // Keep an unselected frame in the old group to prove the detach is local.
  run('timeline.cel',{assetId:T,layerId:l,index:1,from:0,op:'link'})
  const before=structuredClone(raw(T)), source=structuredClone(raw(D))
  const old=[0,1,2,3].map(i=>render(T,i)),oldLayer=[0,1,2,3].map(i=>render(T,i,l)),v=version()
  const reject=engine.call('character.swap_attachment',args({sourceFrame:2}))
  assert.ok(!reject.ok)
  assert.match(reject.error.message,/painted cels/)
  assert.deepEqual(raw(T),before); assert.equal(version(),v)
  // workflow.preview uses the same command without writes.
  run('workflow.preview',{steps:[{tool:'character.swap_attachment',args:args({sourceFrame:2,replaceCels:true})}]})
  assert.deepEqual(raw(T),before); assert.equal(version(),v)
  const transfer=run('character.swap_attachment',args({sourceFrame:2,replaceCels:true,expectedVersion:v}))
  assert.deepEqual(transfer.changedFrames,[2,3]); assert.equal(transfer.detachedLinkedCels,1)
  assert.equal(transfer.sourceFrame,2)
  const after=raw(T)
  assert.deepEqual(after.layers,before.layers)
  assert.deepEqual(after.skeleton,before.skeleton);assert.deepEqual(after.clips,before.clips)
  assert.deepEqual(raw(D),source)
  assert.deepEqual(after.frames.slice(0,2),before.frames.slice(0,2))
  assert.deepEqual(render(T,0),old[0]); assert.deepEqual(render(T,1),old[1])
  for(const i of [2,3]){
    const expected=structuredClone(before.frames[i]), {celLink,...other}=expected.overrides[l]??{}
    expected.overrides[l]={...other,pixels:source.frames[2].overrides[dl].pixels}
    assert.deepEqual(after.frames[i],expected)
    assert.notDeepEqual(render(T,i,l),oldLayer[i])
    assert.ok(!after.frames[i].overrides[l].celLink)
  }
  assert.equal(after.frames[2].overrides[l].opacity,.7)
  assert.notDeepEqual(render(T,2),old[2],'the target draw order and independent pose show new art')
  run('history.undo')
  assert.deepEqual(raw(T),before)
  run('history.redo')
  assert.deepEqual(raw(T).frames,after.frames)
  const project=run('project.import_file',{data:run('project.export_file').data})
  assert.deepEqual(raw(T,project.id).frames,after.frames)
  for(const i of [0,1,2,3])assert.deepEqual(engine.store.render(raw(T,project.id),i),render(T,i))
  run('draw.set_pixel',{assetId:T,layerId:l,frame:2,x:8,y:10,color:'#445566'})
  assert.equal(raw(T).frames[0].overrides[l].pixels,before.frames[0].overrides[l].pixels)
  assert.equal(raw(T).frames[1].overrides[l].pixels,before.frames[1].overrides[l].pixels)
})

test('scoped named slots use donor base fallback, including nonconsecutive indices, preserve target keys and reject ambiguous mappings atomically', t=>{
  const {engine,run,raw,version,target,donor,args}=setup(t)
  const l=target.layerId,dl=donor.layerId,T=target.assetId,D=donor.assetId
  run('draw.set_pixel',{assetId:D,layerId:dl,frame:1,x:12,y:7,color:'#edc560'})
  const v=version(),before=structuredClone(raw(T)), source=structuredClone(raw(D))
  const reject=(call,pattern)=>{
    const r=engine.call('character.swap_attachment',call)
    assert.ok(!r.ok);assert.match(r.error.message,pattern);assert.equal(version(),v);assert.deepEqual(raw(T),before)
  }
  reject(args({indices:[2,2]}),/distinct/)
  reject(args({indices:[4]}),/existing/)
  reject(args({sourceFrame:7}),/source frame/)
  reject(args({indices:undefined}),/requires frame indices/)
  reject(args({layerPairs:[{sourceLayerId:dl,targetLayerId:l},{sourceLayerId:dl,targetLayerId:l}]}),/one-to-one/)
  reject(args({layerPairs:[{sourceLayerId:donor.front,targetLayerId:l}]}),/identical rigid bindings/)
  reject(args({slot:'prop'}),/explicit layer pairs/)
  reject({assetId:T,sourceAssetId:D,slot:'prop',sourceFrame:1},/selected target frames/)
  const result=run('character.swap_attachment',{assetId:T,sourceAssetId:D,slot:'prop',indices:[3,0]})
  assert.deepEqual(result.changedFrames,[0,3])
  assert.equal(result.sourceFrame,null)
  const after=raw(T)
  assert.deepEqual(after.layers,before.layers)
  assert.equal(after.frames[0].overrides[l].pixels,source.layers.find(x=>x.id===dl).pixels)
  assert.equal(after.frames[3].overrides[l].pixels,source.layers.find(x=>x.id===dl).pixels)
  assert.deepEqual(after.frames.slice(1,3),before.frames.slice(1,3))
})

test('scoped slots refuse wrong placement, rest shape, locked target and locked-palette colors; legacy global linked cel replacement cleans links',t=>{
  const {engine,run,raw,version,target,donor,args}=setup(t)
  const T=target.assetId,D=donor.assetId,l=target.layerId,dl=donor.layerId
  const reject=pattern=>{
    const v=version(),before=structuredClone(raw(T))
    const r=engine.call('character.swap_attachment',args())
    assert.ok(!r.ok);assert.match(r.error.message,pattern);assert.equal(version(),v);assert.deepEqual(raw(T),before)
  }
  run('layer.update',{assetId:D,layerId:dl,patch:{x:1}});reject(/identical base placement/)
  run('layer.update',{assetId:D,layerId:dl,patch:{x:0}})
  run('skeleton.rest_pose',{assetId:D,boneId:'hand',offset:[2,2]});reject(/Incompatible rest pose/)
  run('skeleton.rest_pose',{assetId:D,boneId:'hand',offset:[1,2]})
  run('layer.update',{assetId:T,layerId:l,patch:{locked:true}});reject(/Unlock/)
  run('layer.update',{assetId:T,layerId:l,patch:{locked:false}})
  run('style.update',{patch:{locked:true,palette:['#c44a42']}});reject(/outside the locked palette/)
  run('style.update',{patch:{locked:false}})
  run('timeline.cel',{assetId:T,layerId:l,index:2,from:0,op:'link'})
  run('character.swap_attachment',{assetId:T,sourceAssetId:D,slot:'prop',replaceCels:true})
  assert.ok(!raw(T).frames[2].overrides[l].pixels)
  assert.ok(!raw(T).frames[2].overrides[l].celLink)
})

test('scoped copy checks direction at each selected frame and refuses an ambiguous donor base', t=>{
  const {engine,run,raw,version,target,donor,args}=setup(t)
  run('timeline.clip',{assetId:donor.assetId,tag:'attack',direction:'left',loop:false,order:[2,3]})
  const v=version(),before=structuredClone(raw(target.assetId))
  for(const [extra,re] of [[{},/Donor base facing is ambiguous/],[{sourceFrame:2},/same direction in the selected frames/]]){
    const r=engine.call('character.swap_attachment',args(extra))
    assert.ok(!r.ok);assert.match(r.error.message,re);assert.equal(version(),v);assert.deepEqual(raw(target.assetId),before)
  }
  const result=run('character.swap_attachment',args({sourceFrame:0}))
  assert.deepEqual(result.changedFrames,[2,3])
})

test('SDK, CLI, REST and compact MCP share the same scoped manual pixel transfer and versioned Undo',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'sf-scoped-slot-')),database=join(dir,'qa.sqlite')
  const {engine,run,raw,version,target,donor,args}=setup(t,database,false)
  const sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
  let server,client
  try{
    const a=target.assetId,l=target.layerId
    const before=structuredClone(raw(a)),source=structuredClone(raw(donor.assetId))
    const runArgs=args()
    const direct=run('character.swap_attachment',runArgs),expected=structuredClone(raw(a))
    assert.deepEqual(direct.changedFrames,[2,3]);run('history.undo');assert.deepEqual(raw(a),before)
    const verify=result=>{
      assert.ok(result.ok,result.error?.message);assert.deepEqual(result.result.changedFrames,[2,3])
      assert.deepEqual(raw(a).frames,expected.frames)
      assert.deepEqual(raw(a).layers,before.layers);assert.deepEqual(raw(a).skeleton,before.skeleton);assert.deepEqual(raw(donor.assetId),source)
      for(let i=0;i<4;i++)assert.deepEqual(engine.store.render(raw(a),i),engine.store.render(expected,i))
      run('history.undo');assert.deepEqual(raw(a),before)
    }
    verify(await sdk.call('character.swap_attachment',{...runArgs,expectedVersion:version()}))
    const cli=spawnSync(process.execPath,['cli.js','character.swap_attachment',JSON.stringify({...runArgs,expectedVersion:version()})],{env,encoding:'utf8',timeout:30000})
    assert.equal(cli.status,0,cli.stderr||cli.stdout);verify(JSON.parse(cli.stdout))
    server=await testServer(database)
    const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.swap_attachment',args:{...runArgs,expectedVersion:version()}})})
    assert.equal(http.status,200);verify(await http.json())
    client=new Client({name:'scoped-slot-test',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const m=await client.callTool({name:'system.invoke',arguments:{tool:'character.swap_attachment',args:runArgs,expectedVersion:version()}})
    assert.ok(m.structuredContent.ok, JSON.stringify(m.structuredContent))
    assert.deepEqual(m.structuredContent.result.changedLayers,[l])
    assert.deepEqual(m.structuredContent.result.changedFrames,[2,3])
    verify(m.structuredContent)
  }finally{
    await client?.close();await server?.stop();sdk.close();engine.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
})
