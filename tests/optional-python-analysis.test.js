import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from '../scripts/test-server.js'

const cli=(tool,args,env)=>{
  const r=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env,encoding:'utf8',timeout:20000})
  assert.ok(r.stdout, r.stderr||String(r.error));return JSON.parse(r.stdout)
}
const baseEnv={...process.env,SPRITEFORGE_DB:':memory:',SPRITEFORGE_PYTHON_ANALYSIS:'0',SPRITEFORGE_PLUGINS:''}
test('default engine remains independent of Python and disabled plugin is not discoverable',()=>{
  const env={...baseEnv,SPRITEFORGE_PYTHON_EXECUTABLE:join(tmpdir(),'does-not-exist-spriteforge-python')}
  const c=cli('system.capabilities',{},env)
  assert.equal(c.ok,true);assert.ok(!c.result.tools.some(name=>name.startsWith('python_analysis.')))
  assert.equal(cli('python_analysis.health',{},env).error.code,'NOT_FOUND')
})
test('explicit enable with missing interpreter is safe and never prevents normal editor operations',()=>{
  const env={...baseEnv,SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:join(tmpdir(),'does-not-exist-spriteforge-python')}
  const h=cli('python_analysis.health',{},env);assert.equal(h.ok,true);assert.equal(h.result.available,false);assert.equal(h.result.code,'PYTHON_UNAVAILABLE')
  assert.equal(cli('python_analysis.inspect',{assetId:'cottage'},env).error.code,'PYTHON_UNAVAILABLE')
  assert.equal(cli('render.preview',{assetId:'cottage'},env).ok,true)
})
const python=process.env.SPRITEFORGE_TEST_PYTHON
// Optional test dependency, never install it automatically during npm test.
test('actual OpenCV topology and animation frame drift, SDK/CLI/REST/MCP parity, no writes',{skip:!python},async()=>{
  const saved={...process.env};const dir=mkdtempSync(join(tmpdir(),'sf-python-qa-')),db=join(dir,'project.sqlite')
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python,SPRITEFORGE_DB:db})
  let engine,sdk,server,client
  try{
    const {Engine}=await import('../core/index.js');const {studio}=await import('../sdk.js');engine=new Engine(db)
    const call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
    const id=call('asset.create',{name:'Ring and speck',width:8,height:8}).assetId
    const image=Buffer.alloc(8*8*4)
    for(let y=1;y<=3;y++)for(let x=1;x<=3;x++)if(x!==2||y!==2)image.set([25,80,140,255],(y*8+x)*4)
    image.set([190,80,20,128],(6*8+6)*4)
    call('canvas.write_region',{assetId:id,x:0,y:0,width:8,height:8,rgba:image.toString('base64')})
    call('timeline.frame',{assetId:id,index:0,action:'duplicate'})
    call('timeline.keyframe',{assetId:id,index:1,x:1,y:0})
    const h=call('python_analysis.health');assert.equal(h.available,true)
    const snapshot=()=>({state:engine.store.load('woodland'),counts:['projects','revisions','blobs','audit'].map(t=>engine.store.db.prepare('select count(*) n from '+t).get().n)})
    const before=snapshot(),args={assetId:id,frames:[0,1],alphaThreshold:128}
    const expected=call('python_analysis.inspect',args);const [a,b]=expected.analysis.frames
    assert.deepEqual(a.bounds,[1,1,6,6]);assert.equal(a.components8,2);assert.equal(a.holes4,1);assert.equal(a.perimeterEdges,20)
    assert.equal(a.opaque,8);assert.equal(a.partialAlpha,1);assert.equal(a.visible,9);assert.equal(a.paletteColors,2)
    assert.deepEqual(b.bounds,[2,1,6,6]);assert.deepEqual(expected.analysis.comparisons[0].centroidDelta,[1,0]);assert.equal(expected.analysis.comparisons[0].baselineDelta,0)
    assert.equal(expected.analysis.comparisons[0].silhouetteIoU,0.285714);assert.equal(expected.analysis.comparisons[0].changedSilhouettePixels,10)
    const strict=call('python_analysis.inspect',{...args,alphaThreshold:255}).analysis.frames[0]
    assert.equal(strict.components8,1);assert.equal(strict.holes4,1);assert.equal(strict.silhouettePixels,8)
    assert.equal(engine.call('python_analysis.inspect',{assetId:id,frames:[0,0]}).ok,false)
    assert.equal(engine.call('python_analysis.inspect',{assetId:id,frames:[9]}).ok,false)
    sdk=studio({database:db});assert.deepEqual((await sdk.call('python_analysis.inspect',args)).result,expected)
    assert.deepEqual(cli('python_analysis.inspect',args,{...process.env,SPRITEFORGE_DB:db}).result,expected)
    server=await testServer(db);const resp=await fetch(server.url+'/api/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tool:'python_analysis.inspect',args})})
    assert.equal(resp.status,200);assert.deepEqual((await resp.json()).result,expected)
    client=new Client({name:'optional-python-test',version:'1'});await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:db}}))
    const discovery=await client.callTool({name:'system.search',arguments:{namespace:'python_analysis'}})
    assert.deepEqual(discovery.structuredContent.result.tools.map(x=>x.name),['python_analysis.health','python_analysis.inspect','python_analysis.review'])
    const report=await client.callTool({name:'system.invoke',arguments:{tool:'python_analysis.inspect',args}})
    assert.deepEqual(report.structuredContent.result,expected)
    assert.deepEqual(snapshot(),before)
    // A real shipped native image with many irregular contours also passes.
    const sample=call('python_analysis.inspect',{assetId:'cottage'}).analysis.frames[0]
    assert.ok(sample.visible>0&&sample.components8>0&&sample.paletteColors>0)
    // Existing authored native character, not a newly synthesized showcase.
    const native=new Engine(':memory:')
    try{
      const file=readFileSync('sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge').toString('base64')
      const imported=await native.execute('project.import_file',{data:file});assert.ok(imported.ok,imported.error?.message)
      const projectId=imported.result.id,beforeNative=native.store.load(projectId)
      const nativeReport=await native.execute('python_analysis.inspect',{projectId,assetId:'6daefe06-d4e',frames:[1,2,3,4,5,6,7,8]})
      assert.ok(nativeReport.ok,nativeReport.error?.message)
      const measured=nativeReport.result.analysis.frames
      assert.deepEqual(measured.map(x=>x.baselineY),[29,29,28,28,29,29,28,28])
      assert.ok(measured.every(x=>x.paletteColors===21&&x.components8===1))
      assert.deepEqual(native.store.load(projectId),beforeNative)
      console.log('Actual authored 32px herbalist: eight walk frames, 21 RGB colors each, native baseline 28–29 px, source unchanged')
    }finally{native.store.db.close()}
  }finally{
    await client?.close();await server?.stop();sdk?.close();engine?.store.db.close()
    for(const k of ['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE','SPRITEFORGE_DB']){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]}
    rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
})
