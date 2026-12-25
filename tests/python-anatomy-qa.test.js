import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
import {anatomyOptions,prepareAnatomy} from '../plugins/python-analysis/anatomy.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
const hash=b=>createHash('sha256').update(b).digest('hex')

test('Python anatomy is read-only, distinguishes actual detachments from opaque-cover uncertainty, and follows held clip occurrences', {skip:!python}, async()=>{
  const saved={...process.env},dir=mkdtempSync(join(tmpdir(),'sf-anatomy-')),db=join(dir,'project.sqlite')
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python,SPRITEFORGE_DB:db,SPRITEFORGE_PLUGINS:''})
  let e,sdk,server,client
  try{
    const {Engine}=await import('../core/index.js'),{studio}=await import('../sdk.js')
    e=new Engine(db)
    const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
    const {assetId}=call('asset.create',{name:'Authored custom fantasy silhouette',width:24,height:24})
    const current=()=>e.store.load('woodland').p.assets[assetId]
    const torso=current().layers[0].id
    const head=call('layer.create',{assetId,name:'Crested head'}).layerId
    const cover=call('layer.create',{assetId,name:'Visual occlusion evidence'}).layerId
    call('draw.stroke',{assetId,layerId:torso,kind:'rectangle',filled:true,color:'#545e75',points:[[9,11],[11,15]]})
    call('draw.stroke',{assetId,layerId:head,kind:'rectangle',filled:true,color:'#b17b45',points:[[9,7],[11,10]]})
    call('skeleton.add_bone',{assetId,boneId:'thorax',offset:[10,12]})
    call('skeleton.add_bone',{assetId,boneId:'crest',parentId:'thorax',offset:[0,-4]})
    call('skeleton.add_bone',{assetId,boneId:'fin',parentId:'thorax',offset:[3,4]})
    call('skeleton.bind_layer',{assetId,layerId:torso,boneId:'thorax',pivot:[10,12]})
    call('skeleton.bind_layer',{assetId,layerId:head,boneId:'crest',pivot:[10,8]})
    for(let i=0;i<4;i++)call('timeline.frame',{assetId,index:i,action:'duplicate'})
    for(let i=0;i<5;i++)call('timeline.frame',{assetId,index:i,action:'update',duration:100+i*20})
    call('timeline.keyframe',{assetId,index:1,layerId:head,x:6})
    call('draw.stroke',{assetId,frame:2,layerId:cover,kind:'rectangle',filled:true,color:'#b17b45',points:[[9,7],[11,10]]})
    call('draw.stroke',{assetId,frame:3,layerId:head,kind:'eraser',size:9,points:[[10,8]]})
    call('skeleton.pose',{assetId,index:3,boneId:'crest',y:-4})
    call('draw.stroke',{assetId,frame:4,layerId:cover,kind:'rectangle',filled:true,color:'#333333',points:[[9,7],[11,10]]})
    call('timeline.keyframe',{assetId,index:4,layerId:cover,opacity:.5})
    call('timeline.clip',{assetId,tag:'Idle',direction:'down',loop:true,order:[0,2,1,3,2,4]})
    const snapshot=()=>({state:e.store.load('woodland'),counts:['projects','revisions','blobs','audit'].map(t=>e.store.db.prepare('select count(*) n from '+t).get().n)})
    const before=snapshot(),a=current()
    const args={assetId,options:{mode:'anatomy',clip:{tag:'Idle'}}}
    const result=call('python_analysis.review',args)
    const {report,sources}=result.analysis
    assert.equal(result.scope,'skeletal-pixel');assert.deepEqual(sources.map(x=>x.index),[0,2,1,3,2,4])
    assert.deepEqual(report.frames.map(x=>x.position),[0,1,2,3,4,5])
    assert.deepEqual(report.frames.map(x=>x.durationMs),[100,140,120,160,140,180])
    assert.deepEqual(result.clip.occurrences.map(x=>x.index),sources.map(x=>x.index))
    assert.deepEqual(sources.map(x=>x.rgbaSha256),sources.map(x=>hash(e.store.render(a,x.index).data)))
    const headPart=f=>f.parts.find(p=>p.boneId==='crest')
    for(const f of report.frames)for(const part of f.parts)for(const l of part.layers)
      assert.equal(l.rgbaSha256,hash(e.store.render(a,f.index,l.layerId).data))
    assert.equal(report.proportionProfile,undefined)
    const [clean,hidden,detached,missing,repeat,blended]=report.frames
    assert.equal(clean.candidateCount,0)
    assert.equal(headPart(clean).state,'visible')
    assert.equal(headPart(hidden).state,'occluded');assert.equal(headPart(hidden).visiblePixels,0)
    assert.equal(headPart(hidden).placedPixels,12);assert.deepEqual(headPart(hidden).issues,[])
    assert.equal(headPart(hidden).nearestJointDistance,null);assert.equal(hidden.connections[0].candidate,null)
    assert.deepEqual(sources[0].rgbaSha256,sources[1].rgbaSha256,'cover must not change visible composite')
    assert.deepEqual(headPart(repeat),headPart(hidden))
    assert.ok(headPart(detached).issues.includes('joint-detached-candidate'))
    assert.ok(detached.connections[0].candidate)
    assert.equal(headPart(missing).state,'empty-source');assert.ok(headPart(missing).issues.includes('empty-source'))
    assert.ok(missing.bones.find(b=>b.boneId==='crest').candidate)
    assert.equal(headPart(blended).state,'ambiguous-visibility')
    assert.equal(headPart(blended).visiblePixels,null);assert.equal(headPart(blended).nearestJointDistance,null)
    assert.equal(report.semanticRecognition,false);assert.equal(report.groundContactInferred,false)
    assert.equal(report.candidateCount,report.frames.reduce((n,f)=>n+f.candidateCount,0))
    const window=call('python_analysis.review',{assetId,options:{mode:'anatomy',clip:{tag:'Idle',start:1,count:2}}})
    assert.deepEqual(window.analysis.sources,sources.slice(1,3))
    assert.deepEqual(window.analysis.report.frames,report.frames.slice(1,3))
    for(const invalid of [
      {...args,frames:[1,2]}, {assetId,frames:[0,0],options:{mode:'anatomy'}},
      {assetId,layerId:head,options:{mode:'anatomy'}},
      {assetId,options:{mode:'anatomy',parts:[{boneId:'thorax',layerIds:[head]}]}},
      {assetId,options:{mode:'anatomy',parts:[{layerIds:[head]}]}},
      {assetId,options:{mode:'anatomy',parts:[{role:'same',layerIds:[head]},{role:'same',layerIds:[cover]}]}},
      {assetId,options:{mode:'anatomy',clip:{tag:'Idle',start:6}}},
    ])assert.equal(e.call('python_analysis.review',invalid).ok,false,JSON.stringify(invalid))
    const customProfile={mode:'anatomy',proportionProfile:'Author-defined fantasy profile',proportions:[
      {name:'Fin to crest',numerator:['thorax','fin'],denominator:['thorax','crest'],min:1.2,max:1.3},
      {name:'Rejected declared range',numerator:['thorax','fin'],denominator:['thorax','crest'],min:.5,max:1},
    ]}
    const custom=call('python_analysis.review',{assetId,frames:[0,3],options:customProfile}).analysis.report
    assert.deepEqual(custom.proportionProfile.checks.map(p=>[p.numeratorLength,p.denominatorLength,p.ratio,p.status]),[
      [5,4,1.25,'within-range'],[5,4,1.25,'outside-range']])
    assert.equal(custom.proportionProfile.candidateCount,1)
    assert.ok(custom.frames[1].bones.find(b=>b.boneId==='crest').candidate,'pose stretch is independent of rest proportion')
    for(const badOpts of [
      {...customProfile,proportionProfile:undefined},
      {...customProfile,proportions:[{...customProfile.proportions[0],numerator:['thorax','ghost']}]},
      {...customProfile,proportions:[{...customProfile.proportions[0],min:2,max:1}]},
    ])assert.equal(e.call('python_analysis.review',{assetId,options:badOpts}).ok,false)
    const request=prepareAnatomy({store:e.store},a,{frames:[0],options:anatomyOptions.parse({mode:'anatomy'})}).request
    request.frames[0].parts[0].alphaSha256='0'.repeat(64)
    const bad=spawnSync(python,['-I','-B','-u','plugins/python-analysis/worker.py'],{input:JSON.stringify(request),encoding:'utf8',timeout:5000})
    assert.equal(bad.status,4)
    const entry={assetId,frames:[1],options:{mode:'anatomy'}}
    const expected=call('python_analysis.review',entry)
    sdk=studio({database:db});server=await testServer(db);client=new Client({name:'anatomy-qa-test',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env}}))
    assert.deepEqual((await sdk.call('python_analysis.review',entry)).result,expected)
    const cli=spawnSync(process.execPath,['cli.js','python_analysis.review',JSON.stringify(entry)],{env:process.env,encoding:'utf8',timeout:15000})
    assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
    const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'Content-Type':'application/json','Connection':'close'},body:JSON.stringify({tool:'python_analysis.review',args:entry})})
    assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,expected)
    const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'python_analysis.review',args:entry}})
    assert.deepEqual(mcp.structuredContent.result,expected)
    assert.deepEqual(snapshot(),before)
  }finally{
    await client?.close();await server?.stop();sdk?.close();e?.store.db.close()
    for(const k of ['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE','SPRITEFORGE_DB','SPRITEFORGE_PLUGINS']){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]}
    rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
})

test('Native human pose and IK evidence; no rig requires explicit layer roles rather than fabricated bones',{skip:!python},async()=>{
  const saved={...process.env}
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python})
  const {Engine}=await import('../core/index.js'),e=new Engine(':memory:')
  const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  try{
    const human=call('generator.create_character',{motion:'rig-study'})
    const review=call('python_analysis.review',{assetId:human.assetId,options:{mode:'anatomy',clip:{tag:'walk'}}})
    assert.equal(review.analysis.report.frames.length,8)
    for(const f of review.analysis.report.frames){
      assert.equal(f.bones.length,16);assert.equal(f.contacts.length,4);assert.equal(f.candidateCount,0)
      assert.ok(f.contacts.every(x=>x.error===0))
    }
    const humanProfile={mode:'anatomy',proportionProfile:'Author-defined humanoid profile',proportions:[
      {name:'Declared leg/arm',numerator:['near-thigh','near-foot'],denominator:['near-upper-arm','near-hand'],min:.7,max:.9},
      {name:'Deliberately incompatible range',numerator:['near-thigh','near-foot'],denominator:['near-upper-arm','near-hand'],min:1,max:2},
      {name:'Degenerate reference',numerator:['near-thigh','near-foot'],denominator:['root','root'],min:0,max:1},
    ]}
    const profile=call('python_analysis.review',{assetId:human.assetId,frames:[0,1],options:humanProfile}).analysis.report.proportionProfile
    assert.deepEqual(profile.checks.map(p=>[p.numeratorLength,p.denominatorLength,p.ratio,p.status,p.candidate]),[
      [8,10,.8,'within-range',false],[8,10,.8,'outside-range',true],[8,0,null,'unknown',null]])
    assert.equal(profile.candidateCount,1)
    const {assetId}=call('asset.create',{name:'Unrigged creature',width:16,height:16})
    const layerId=e.store.load('woodland').p.assets[assetId].layers[0].id
    call('draw.stroke',{assetId,kind:'rectangle',filled:true,color:'#bf8b43',points:[[2,2],[5,5]]})
    assert.equal(e.call('python_analysis.review',{assetId,options:{mode:'anatomy'}}).ok,false)
    const noRig=call('python_analysis.review',{assetId,options:{mode:'anatomy',parts:[{role:'arbitrary wing',layerIds:[layerId]}]}})
    assert.equal(noRig.scope,'declared-pixel-parts')
    const f=noRig.analysis.report.frames[0]
    assert.equal(f.parts[0].placedPixels,16);assert.deepEqual(f.bones,[]);assert.deepEqual(f.contacts,[])
    assert.deepEqual(f.connections,[]);assert.equal(f.parts[0].nearestJointDistance,null)
  }finally{
    e.store.db.close()
    for(const k of ['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE']){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]}
  }
})
