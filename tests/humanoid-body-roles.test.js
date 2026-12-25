import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {Engine} from '../core/index.js'
import {skeletonContacts, solveSkeleton} from '../core/skeleton.js'
import {resolveBodyRoles} from '../core/body-roles.js'
import {bounds} from '../core/raster.js'

function setup(t){
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  return {e,call}
}

test('native four-view rig with renamed contact chains retargets identically to canonical names',t=>{
  const {e,call}=setup(t)
  const data=readFileSync(new URL('../sample/character-anatomy-walk-pro/motion/worker-motion.spriteforge',import.meta.url)).toString('base64')
  const projectId=call('project.import_file',{data}).id
  const run=(tool,args={})=>call(tool,{projectId,...args})
  const snap=()=>structuredClone(e.store.load(projectId).p)
  const assetId='7c735f60-dad', before=snap(), source=before.assets[assetId]
  const ids=Object.values(source.directionSet.members)
  assert.equal(ids.length,4)
  const params={assetId,name:'Reference proportions',scaleX:.96,scaleY:.94}
  const normal=run('character.retarget_dimensions_set',params)
  assert.equal(normal.assets.length,4)
  run('history.undo')
  assert.deepEqual(snap(),before)
  const aliases={'near-hand':'near-grip','far-hand':'far-grip','near-foot':'near-plant','far-foot':'far-plant'}
  for(const [chainId,newChainId] of Object.entries(aliases))run('skeleton.rename_chain',{assetId,chainId,newChainId,linkedSet:true})
  const renamed=snap()
  for(const id of ids)assert.ok(resolveBodyRoles(renamed.assets[id].skeleton))
  const mapped=run('character.retarget_dimensions_set', {...params,name:'Alias variant'})
  const after=snap(), memberIds=after.assets[mapped.assets[0].id].directionSet.members
  // The baseline variant was undone; redo history changes when renamed.
  // Re-run canonical on a separate import for exact native comparison.
  const canonicalProject=call('project.import_file',{data}).id
  const reference=call('character.retarget_dimensions_set',{...params,projectId:canonicalProject})
  const referenceAssets=e.store.load(canonicalProject).p.assets
  const baseline=referenceAssets[reference.assets[0].id].directionSet.members
  let frames=0,contacts=0
  for(const dir of Object.keys(memberIds)){
    const a=after.assets[memberIds[dir]], b=referenceAssets[baseline[dir]]
    assert.deepEqual(a.frames.map(x=>[x.tag,x.duration,x.event]),b.frames.map(x=>[x.tag,x.duration,x.event]))
    assert.deepEqual(a.anchor,b.anchor)
    for(let index=0;index<a.frames.length;index++){
      assert.deepEqual(e.store.render(a,index),e.store.render(b,index),dir+' '+index)
      assert.deepEqual(solveSkeleton(a.skeleton,a.frames[index]),solveSkeleton(b.skeleton,b.frames[index]))
      for(const c of skeletonContacts(a.skeleton,a.frames[index])){assert.ok(c.error<1e-5);contacts++}
      frames++
    }
  }
  assert.equal(frames,104);assert.equal(contacts,0) // This native walk fixture is FK-keyed, not contact-target-keyed.
  for(const id of ids)assert.deepEqual(after.assets[id],renamed.assets[id])
  run('history.undo');assert.deepEqual(snap(),renamed)
  run('history.redo');assert.deepEqual(snap(),after)
  const portable=run('project.export_file',{assetIds:Object.values(memberIds)}).data
  const copy=call('project.import_file',{data:portable}).id
  for(const id of Object.values(memberIds)){
    const original=after.assets[id],restored=e.store.load(copy).p.assets[id]
    assert.deepEqual(restored.frames,original.frames)
    for(let i=0;i<restored.frames.length;i++)assert.deepEqual(e.store.render(restored,i),e.store.render(original,i))
  }
})

// Non-generator, independently authored geometry; arbitrary IDs are not
// automatically classified. Pixel rectangles are technical binding fixtures.
function authorBody(call){
  const {assetId,asset}=call('asset.create',{name:'Custom articulated study',width:40,height:40,category:'Characters'})
  const act=(tool,args={})=>call(tool,{assetId,...args})
  const bone=(boneId,parentId,offset)=>act('skeleton.add_bone',{boneId,...(parentId?{parentId}:{}),offset})
  bone('ground',null,[20,35]);bone('pelvis','ground',[0,-12]);bone('ribcage','pelvis',[0,-5]);bone('cranium','ribcage',[0,-7])
  const roles={head:'cranium',hips:'pelvis',nearFoot:'bootA',farFoot:'bootB',nearHand:'graspA',farHand:'graspB'}
  for(const side of ['A','B']){
    const sign=side==='A'?-1:1
    bone('leg'+side,'pelvis',[sign*3,0]);bone('knee'+side,'leg'+side,[0,6]);bone('shoe'+side,'knee'+side,[0,5])
    bone('arm'+side,'ribcage',[sign*5,0]);bone('elbow'+side,'arm'+side,[0,4]);bone('palm'+side,'elbow'+side,[0,4])
    act('skeleton.add_chain',{chainId:'boot'+side,upperId:'leg'+side,lowerId:'knee'+side,endId:'shoe'+side,bend:sign})
    act('skeleton.add_chain',{chainId:'grasp'+side,upperId:'arm'+side,lowerId:'elbow'+side,endId:'palm'+side,bend:-sign})
  }
  function art(name,boneId,pivot,points,color,layerId){
    layerId??=act('layer.create',{name}).layerId
    act('draw.draw_polygon',{layerId,points,color})
    act('skeleton.bind_layer',{layerId,boneId,pivot})
    return layerId
  }
  art('body','ribcage',[20,18],[[16,18],[23,18],[23,24],[16,24]],'#90594d',asset.layers[0].id)
  const headLayer=art('head','cranium',[20,11],[[17,7],[23,7],[24,12],[21,15],[17,13]],'#d8a76a')
  for(const [side,x] of [['A',17],['B',23]]){
    art('leg'+side,'leg'+side,[x,23],[[x-1,23],[x+1,23],[x+1,28],[x-1,28]],'#4b7278')
    art('knee'+side,'knee'+side,[x,29],[[x-1,29],[x+1,29],[x+1,33],[x-1,33]],'#496477')
    art('shoe'+side,'shoe'+side,[x,34],[[x-1,33],[x+2,33],[x+2,35],[x-1,35]],'#4b3430')
    const shoulder=x+(side==='A'?-2:2)
    art('arm'+side,'arm'+side,[shoulder,18],[[shoulder-1,18],[shoulder+1,18],[shoulder+1,21],[shoulder-1,21]],'#90594d')
    art('elbow'+side,'elbow'+side,[shoulder,22],[[shoulder-1,22],[shoulder+1,22],[shoulder+1,25],[shoulder-1,25]],'#c99863')
    art('palm'+side,'palm'+side,[shoulder,26],[[shoulder-1,26],[shoulder,26],[shoulder,27],[shoulder-1,27]],'#d8a76a')
  }
  for(const [chainId,target] of [['bootA',[17,34]],['bootB',[23,34]],['graspA',[17,21]],['graspB',[23,21]]])
    act('skeleton.target',{index:0,chainId,target})
  act('timeline.frame',{index:0,action:'update',tag:'work',duration:130})
  act('timeline.frame',{index:0,action:'duplicate'})
  act('skeleton.target',{index:1,chainId:'graspA',target:[19,23]})
  const j=act('skeleton.inspect_pose',{index:1}).joints.find(x=>x.boneId==='palmA')
  act('skeleton.pose',{index:1,boneId:'palmA',degrees:-j.angle})
  act('skeleton.target',{index:1,chainId:'graspB',target:{boneId:'palmA',offset:[3,0],align:true}})
  act('timeline.frame',{index:1,action:'update',tag:'work',duration:150,event:'work-touch'})
  act('skeleton.save_pose',{index:1,name:'Held'})
  return {assetId,roles,headLayer}
}

test('explicit custom anatomy scales editable rasters, poses and contacts; undeclared/invalid mappings fail atomically',t=>{
  const {e,call}=setup(t),{assetId,roles,headLayer}=authorBody(call)
  const snap=()=>structuredClone(e.store.load('woodland').p)
  const before=snap(),src=before.assets[assetId]
  assert.equal(resolveBodyRoles(src.skeleton),null)
  assert.ok(resolveBodyRoles(src.skeleton,roles))
  const params={assetId,scaleX:.9,scaleY:.92,name:'Custom wider study'}
  for(const map of [undefined,{...roles,nearHand:'missing'},{...roles,nearHand:'graspB'},{...roles,head:'palmB'}]){
    const r=e.call('skeleton.retarget_dimensions',{...params,...(map?{roles:map}:{})})
    assert.ok(!r.ok);assert.match(r.error.message,/compatible humanoid rig/);assert.deepEqual(snap(),before)
  }
  const {assetId:variantId}=call('skeleton.retarget_dimensions',{...params,roles})
  const after=snap(), dst=after.assets[variantId]
  assert.deepEqual(after.assets[assetId],src)
  assert.deepEqual(dst.anchor,src.anchor)
  assert.deepEqual(dst.frames.map(x=>[x.tag,x.duration,x.event]),src.frames.map(x=>[x.tag,x.duration,x.event]))
  assert.deepEqual(dst.skeleton.bones.map(b=>b.id),src.skeleton.bones.map(b=>b.id))
  assert.deepEqual(dst.skeleton.chains,src.skeleton.chains)
  assert.deepEqual(dst.poseLibrary[0].bonePose,dst.frames[1].bonePose)
  assert.deepEqual(dst.poseLibrary[0].ikTargets,dst.frames[1].ikTargets)
  const visible=new Set()
  for(let i=0;i<dst.frames.length;i++){
    const im=e.store.render(dst,i), old=e.store.render(src,i)
    assert.notDeepEqual(im,old);assert.ok(bounds(im))
    assert.ok(skeletonContacts(dst.skeleton,dst.frames[i]).every(c=>c.error<1e-5))
    visible.add(im.data.toString('base64'))
    const base=e.store.pixels(src,src.layers.find(l=>l.id===headLayer).pixels)
    const moved=e.store.pixels(dst,dst.layers.find(l=>l.id===headLayer).pixels)
    assert.deepEqual(bounds(moved).w,bounds(base).w);assert.deepEqual(bounds(moved).h,bounds(base).h)
  }
  assert.equal(visible.size,2)
  call('history.undo');assert.deepEqual(snap(),before)
  call('history.redo');assert.deepEqual(snap(),after)
  const portable=call('project.export_file',{assetIds:[variantId]}).data
  const id=call('project.import_file',{data:portable}).id
  const reopened=e.store.load(id).p.assets[variantId]
  assert.deepEqual(reopened.poseLibrary,dst.poseLibrary)
  for(let i=0;i<dst.frames.length;i++)assert.deepEqual(e.store.render(reopened,i),e.store.render(dst,i))
})

test('real native right-side work clips with near-grip/near-plant contacts now scale without renaming', t=>{
  const {e,call}=setup(t)
  const data=readFileSync(new URL('../sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge',import.meta.url)).toString('base64')
  const projectId=call('project.import_file',{data}).id
  const run=(tool,args={})=>call(tool,{projectId,...args})
  const read=id=>e.store.load(projectId).p.assets[id]
  const id='d4b969d8-c34',before=structuredClone(read(id))
  const map={'near-grip':'near-hand','far-grip':'far-hand','near-plant':'near-foot','far-plant':'far-foot'}
  const {assetId:canonical}=run('asset.duplicate',{assetId:id,name:'Canonical aliases'})
  for(const [chainId,newChainId] of Object.entries(map))run('skeleton.rename_chain',{assetId:canonical,chainId,newChainId})
  const params={scaleX:.98,scaleY:.98}
  const mapped=run('skeleton.retarget_dimensions',{assetId:id,name:'Native contact variant',...params}).assetId
  const reference=run('skeleton.retarget_dimensions',{assetId:canonical,name:'Canonical contact variant',...params}).assetId
  const a=read(mapped),b=read(reference)
  assert.deepEqual(read(id),before)
  let n=0,relative=0,changed=0
  for(let i=0;i<a.frames.length;i++){
    assert.deepEqual(e.store.render(a,i),e.store.render(b,i))
    assert.deepEqual(solveSkeleton(a.skeleton,a.frames[i]),solveSkeleton(b.skeleton,b.frames[i]))
    assert.deepEqual([a.frames[i].tag,a.frames[i].event,a.frames[i].duration],[before.frames[i].tag,before.frames[i].event,before.frames[i].duration])
    if(!e.store.render(a,i).data.equals(e.store.render(before,i).data))changed++
    for(const [chainId,target] of Object.entries(a.frames[i].ikTargets??{})){
      const c=skeletonContacts(a.skeleton,a.frames[i]).find(c=>c.chainId===chainId)
      assert.ok(c.error<1e-5);n++;if(!Array.isArray(target))relative++
    }
  }
  assert.equal(a.frames.length,85);assert.ok(n>200 && relative>0 && changed>0)
})

test('explicit role body retarget has SDK, CLI, REST and compact lean MCP operation parity',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'sf-body-roles-')),database=join(dir,'qa.sqlite'),e=new Engine(database)
  const env={...process.env,SPRITEFORGE_DB:database},sdk=studio({database})
  const run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
  let server,client
  try{
    const {assetId,roles}=authorBody(run)
    const before=structuredClone(e.store.load('woodland').p.assets[assetId]),params={assetId,roles,scaleX:.9,scaleY:.92,name:'Variant'}
    const tool='skeleton.retarget_dimensions',s=(await sdk.call(tool,params)).result.assetId
    const proc=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(params)],{env,encoding:'utf8',maxBuffer:8_000_000})
    assert.equal(proc.status,0,proc.stderr||proc.stdout)
    const cli=JSON.parse(proc.stdout);assert.ok(cli.ok,cli.error?.message)
    server=await testServer(database);client=new Client({name:'body-role-qa',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
    const rest=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args:params})})).json()
    assert.ok(rest.ok,rest.error?.message)
    const m=(await client.callTool({name:'system.invoke',arguments:{tool,args:params}})).structuredContent
    assert.ok(m.ok,m.error?.message)
    const p=e.store.load('woodland').p, actual=p.assets[s]
    for(const variantId of [cli.result.assetId,rest.result.assetId,m.result.assetId]){
      const variant=p.assets[variantId];assert.deepEqual(variant.skeleton,actual.skeleton)
      assert.deepEqual(variant.frames,actual.frames);assert.deepEqual(variant.poseLibrary,actual.poseLibrary)
      for(let i=0;i<actual.frames.length;i++)assert.deepEqual(e.store.render(variant,i),e.store.render(actual,i))
    }
    assert.deepEqual(p.assets[assetId],before)
  }finally{await client?.close();await server?.stop();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
