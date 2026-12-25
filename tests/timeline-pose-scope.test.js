import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'

function fixture(e) {
  const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  const {assetId,asset}=call('asset.create',{name:'Authored channel fixture',width:32,height:32})
  const edit=(tool,args={})=>call(tool,{assetId,...args})
  const body=asset.layers[0].id, arm=edit('layer.create',{name:'Arm'}).layerId
  edit('draw.stroke',{layerId:body,kind:'line',points:[[7,8],[9,11]],color:'#db5a42'})
  edit('draw.stroke',{layerId:arm,kind:'line',points:[[11,9],[15,9]],color:'#54ac84'})
  for (const [boneId,parentId,offset] of [['root',undefined,[8,8]],['upper','root',[1,1]],['forearm','upper',[3,0]],['hand','forearm',[3,0]],['other','root',[0,3]],['socket','root',[5,1]]])
    edit('skeleton.add_bone',{boneId,...(parentId?{parentId}:{}),offset})
  edit('skeleton.add_chain',{chainId:'grip',upperId:'upper',lowerId:'forearm',endId:'hand',bend:1})
  edit('skeleton.bind_layer',{layerId:body,boneId:'other',pivot:[8,11]})
  edit('skeleton.bind_layer',{layerId:arm,boneId:'forearm',pivot:[12,9]})
  for(let i=0;i<3;i++)edit('timeline.frame',{index:i,action:'duplicate'})
  for(let i=0;i<4;i++)edit('timeline.frame',{index:i,action:'update',duration:150+i*20,tag:'Gesture',event:'marker'+i})
  edit('timeline.clip',{tag:'Gesture',direction:'right',loop:false,order:[2,0,1,1,3]})
  edit('skeleton.pose',{index:0,boneId:'forearm',x:1,y:0,degrees:-15})
  edit('skeleton.pose',{index:0,boneId:'other',y:2,degrees:19})
  for(let i=1;i<4;i++){
    edit('skeleton.pose',{index:i,boneId:'forearm',x:0,y:1,degrees:20+i})
    edit('skeleton.pose',{index:i,boneId:'other',x:i,y:1,degrees:4})
    edit('draw.set_pixel',{layerId:arm,frame:i,x:13,y:9,color:'#eabf50'})
  }
  edit('skeleton.target',{index:1,chainId:'grip',target:[13,11]})
  const inspect=()=>e.store.load('woodland').p.assets[assetId]
  const render=(index,layerId)=>Buffer.from(edit('render.preview',{frame:index,...(layerId?{layerId}:{})}).data,'base64')
  return {edit,assetId,arm,body,inspect,render}
}

test('selected channels copy/reset are setup-relative and preserve other joints, IK, cels, order and events; undo/reopen exact',t=>{
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const {assetId,edit,inspect,render,body}=fixture(e)
  const before=inspect(), bodyRenders=before.frames.map((_,i)=>render(i,body)), arm2=render(2)
  const result=edit('timeline.selection',{indices:[2,0,1],operation:'apply-pose',source:0,
    poseScope:{boneIds:['forearm','hand'],channels:['degrees']}})
  assert.deepEqual(result.indices,[0,1,2])
  assert.deepEqual(result.poseReview.ikControlled,[{index:1,chainIds:['grip']}])
  assert.ok(result.poseReview.maxContactError<.01)
  const after=inspect()
  for(const i of [0,1,2])assert.deepEqual(after.frames[i],{
    ...before.frames[i],bonePose:{...before.frames[i].bonePose,forearm:{...before.frames[i].bonePose.forearm,degrees:-15}}
  })
  assert.deepEqual(after.frames[3],before.frames[3]);assert.deepEqual(after.layers,before.layers);assert.deepEqual(after.clips,before.clips)
  assert.notDeepEqual(render(2),arm2)
  assert.deepEqual(after.frames.map((_,i)=>render(i,body)),bodyRenders)
  assert.ok(e.call('history.undo').ok);assert.deepEqual(inspect().frames,before.frames)
  const partial=edit('timeline.selection',{indices:[1,2],operation:'reset-pose',
    poseScope:{boneIds:['forearm'],channels:['degrees'],chainIds:['grip']}})
  assert.deepEqual(partial.poseReview.ikControlled,[])
  const reset=inspect()
  for (const i of [1,2]) {
    const expected=structuredClone(before.frames[i]);delete expected.bonePose.forearm.degrees;delete expected.ikTargets
    assert.deepEqual(reset.frames[i],expected)
    assert.deepEqual(render(i,body),bodyRenders[i])
  }
  // Source lacks a hand pose; copy must clear a destination-only hand key, without inventing a zero key.
  edit('skeleton.pose',{index:2,boneId:'hand',degrees:33})
  edit('timeline.selection',{indices:[2],operation:'apply-pose',source:0,poseScope:{boneIds:['hand']}})
  assert.equal(Object.hasOwn(inspect().frames[2].bonePose,'hand'),false)
  const fullBefore=inspect(), metadata=structuredClone(fullBefore.frames[1])
  edit('timeline.selection',{indices:[1],operation:'reset-pose'})
  delete metadata.bonePose;delete metadata.ikTargets;delete metadata.rigAngles
  assert.deepEqual(inspect().frames[1],metadata)
  assert.deepEqual(inspect().clips,before.clips)
  const restored=e.call('project.import_file',{data:e.call('project.export_file').result.data})
  assert.ok(restored.ok,restored.error?.message)
  assert.deepEqual(e.store.load(restored.result.id).p.assets[assetId].frames,inspect().frames)
})

test('invalid, stale, duplicate and contact-breaking changes are rejected before any frame is persisted',t=>{
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const {assetId,edit,inspect}=fixture(e)
  edit('skeleton.pose',{index:0,boneId:'root',x:20})
  const v=e.store.row('woodland').version
  const cases=[
    {poseScope:{}},{poseScope:{boneIds:[]}},{poseScope:{channels:['x']}},
    {poseScope:{boneIds:['root','root']}},{poseScope:{boneIds:['missing']}},
    {poseScope:{boneIds:['root'],channels:['x','x']}},{poseScope:{chainIds:['missing']}},
    {poseScope:{rigIds:['missing']}},{indices:[1,1],poseScope:{boneIds:['other']}},
    {operation:'update',duration:100,poseScope:{boneIds:['other']}},
    {operation:'reset-pose',poseScope:{boneIds:['other']}},
    {source:99,poseScope:{boneIds:['other']}},{expectedVersion:v-1,poseScope:{boneIds:['other']}},
    // First target 0 is valid; target 1's live IK pin would be broken. Whole selection must roll back.
    {indices:[0,1],source:3,poseScope:{boneIds:['root'],channels:['x']}},
  ]
  // Make the first target different too, so this truly exercises rollback.
  edit('skeleton.pose',{index:0,boneId:'root',x:0})
  edit('skeleton.pose',{index:3,boneId:'root',x:20})
  const before=inspect(), version=e.store.row('woodland').version
  for(const invalid of cases){
    const res=e.call('timeline.selection',{assetId,indices:[1,2],operation:'apply-pose',source:0,...invalid})
    assert.equal(res.ok,false,JSON.stringify(invalid))
    assert.deepEqual(inspect(),before)
    assert.equal(e.store.row('woodland').version,version)
  }
  // A pre-existing broken pin does not prohibit a reset of an unrelated joint.
  edit('skeleton.target',{index:1,chainId:'grip',target:[300,300]})
  const unrelated=edit('timeline.selection',{indices:[1],operation:'reset-pose',poseScope:{boneIds:['other']}})
  assert.ok(unrelated.poseReview.maxContactError>100)
  const beforeReject=inspect()
  const rejected=e.call('timeline.selection',{assetId,indices:[2],operation:'apply-pose',source:1,poseScope:{chainIds:['grip']}})
  assert.equal(rejected.ok,false);assert.deepEqual(inspect(),beforeReject)
})

test('scoped operation reports limited FK, preserves legacy rotation groups, and rejects new attachment-alignment failure',t=>{
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const {assetId,edit,inspect}=fixture(e)
  const layerId=edit('layer.create',{name:'Legacy rotation group'}).layerId
  const group=edit('rig.bind',{name:'Legacy',layerIds:[layerId],pivot:[8,8]}).rig.id
  edit('rig.pose',{rigId:group,start:0,end:0,startAngle:11,endAngle:11})
  edit('rig.pose',{rigId:group,start:2,end:2,startAngle:30,endAngle:30})
  edit('skeleton.rotation_limits',{boneId:'other',limits:{min:10,max:40}})
  const before=inspect()
  const limited=edit('timeline.selection',{indices:[2],operation:'reset-pose',poseScope:{boneIds:['other'],channels:['degrees']}})
  assert.deepEqual(limited.poseReview.constrainedRotations,[{index:2,boneIds:['other']}])
  assert.deepEqual(inspect().frames[2].rigAngles,before.frames[2].rigAngles)
  edit('timeline.selection',{indices:[2],operation:'apply-pose',source:0,poseScope:{rigIds:[group]}})
  assert.equal(inspect().frames[2].rigAngles[group],11)
  edit('timeline.selection',{indices:[2],operation:'reset-pose',poseScope:{rigIds:[group]}})
  assert.equal(inspect().frames[2].rigAngles,undefined)
  // End bone is constrained to a narrow angle; a bone-relative target can
  // remain spatially reachable but cannot match the selected socket direction.
  edit('skeleton.rotation_limits',{boneId:'hand',limits:{min:0,max:0}})
  edit('skeleton.target',{index:0,chainId:'grip',target:{boneId:'socket',offset:[0,0],align:true}})
  const snapshot=inspect()
  const res=e.call('timeline.selection',{assetId,indices:[2],operation:'apply-pose',source:0,poseScope:{chainIds:['grip']}})
  assert.equal(res.ok,false);assert.match(res.error.message,/IK alignment/);assert.deepEqual(inspect(),snapshot)
})

test('scope has exact SDK, CLI, REST and compact lean MCP mutation parity',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sf-pose-scope-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database})
  let server,client
  try{
    const {assetId,inspect}=fixture(e), baseline=inspect()
    const args={assetId,indices:[2,3],operation:'apply-pose',source:0,poseScope:{boneIds:['forearm'],channels:['degrees']}}
    const expected=e.call('timeline.selection',args)
    assert.ok(expected.ok,expected.error?.message)
    const edited=inspect()
    const undo=()=>{assert.ok(e.call('history.undo').ok);assert.deepEqual(inspect().frames,baseline.frames)}
    const compare=r=>{assert.ok(r.ok,r.error?.message);assert.deepEqual(r.result.poseReview,expected.result.poseReview);assert.deepEqual(inspect().frames,edited.frames);assert.deepEqual(inspect().clips,edited.clips);undo()}
    undo()
    compare(await sdk.call('timeline.selection',args))
    const env={...process.env,SPRITEFORGE_DB:database}
    const cli=spawnSync(process.execPath,['cli.js','timeline.selection',JSON.stringify(args)],{env,encoding:'utf8',timeout:30000})
    assert.equal(cli.status,0,cli.stderr||cli.stdout);compare(JSON.parse(cli.stdout))
    server=await testServer(database)
    const reply=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'timeline.selection',args})})
    assert.equal(reply.status,200);compare(await reply.json())
    client=new Client({name:'pose-scope-qa',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'timeline.selection',args}})
    assert.ok(mcp.content.some(c=>c.type==='text'&&c.text.includes('ikControlled')&&c.text.includes('maxContactError')))
    const {leanMcpResponse}=await import('../core/mcp-response.js')
    const synthetic={...mcp.structuredContent,result:{...mcp.structuredContent.result,pad:'x'.repeat(2100)}}
    const brief=JSON.parse(leanMcpResponse(synthetic).text).result.poseReview
    assert.equal(brief.ikControlledFrames,synthetic.result.poseReview.ikControlled.length)
    assert.equal(brief.checkedFrames,2)
    compare(mcp.structuredContent)
  }finally{await client?.close();await server?.stop();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})}
})
