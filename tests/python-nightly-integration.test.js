import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from '../scripts/test-server.js'

const python=process.env.SPRITEFORGE_TEST_PYTHON
test('all four optional Python review modes agree across SDK, CLI, REST and compact lean MCP with no writes',{skip:!python},async()=>{
  const saved={...process.env},dir=mkdtempSync(join(tmpdir(),'sf-nightly-')),db=join(dir,'project.sqlite')
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python,SPRITEFORGE_DB:db,SPRITEFORGE_PLUGINS:''})
  let e,sdk,server,client
  try{
    const {Engine}=await import('../core/index.js')
    const {studio}=await import('../sdk.js')
    e=new Engine(db)
    const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
    const assetId=call('asset.create',{name:'QA fixture, controlled defect',width:32,height:32}).assetId
    const frame=Buffer.alloc(32*32*4)
    for(let y=0;y<32;y++)for(let x=0;x<32;x++)frame.set((Math.floor(x/2)+Math.floor(y/2))%3===0?[80,100,50,255]:[120,140,80,255],(y*32+x)*4)
    call('canvas.write_region',{assetId,x:0,y:0,width:32,height:32,rgba:frame.toString('base64')})
    call('timeline.frame',{assetId,index:0,action:'duplicate'})
    call('timeline.frame',{assetId,index:1,action:'duplicate'})
    const snapshot=()=>({state:e.store.load('woodland'),counts:['projects','revisions','blobs','audit'].map(t=>e.store.db.prepare('select count(*) n from '+t).get().n)})
    const before=snapshot()
    sdk=studio({database:db});server=await testServer(db)
    client=new Client({name:'optional-python-nightly',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env}}))
    const found=await client.callTool({name:'system.search',arguments:{namespace:'python_analysis'}})
    assert.ok(found.structuredContent.result.tools.some(x=>x.name==='python_analysis.review'))
    const checks=[
      {assetId,frames:[0,1,2],options:{mode:'grid',scale:2}},
      {assetId,frames:[0,1,2],options:{mode:'palette',approvedPalette:[[80,100,50],[120,140,80]],loop:true}},
      {assetId,frames:[0,1,2],options:{mode:'motion',binaryAlpha:true,loop:true,pivots:[[16,29],[16,29],[16,29]]}},
      {assetId,frames:[0],options:{mode:'terrain',tileSize:8}},
    ]
    const reports={}
    for(const args of checks){
      const expected=call('python_analysis.review',args)
      assert.equal(expected.analysis.mode,args.options.mode)
      assert.deepEqual(expected.analysis.sources.map(x=>x.index),args.frames)
      assert.deepEqual((await sdk.call('python_analysis.review',args)).result,expected)
      const cli=spawnSync(process.execPath,['cli.js','python_analysis.review',JSON.stringify(args)],{env:process.env,encoding:'utf8',timeout:15000})
      assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
      // The synchronous Python/CLI checks above can block this process past
      // the server's idle keep-alive deadline under CI load. Exercise each REST
      // request independently, not pooled socket reuse; do not retry POSTs.
      const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'Content-Type':'application/json',connection:'close'},body:JSON.stringify({tool:'python_analysis.review',args})})
      assert.equal(rest.headers.get('connection'),'close')
      assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,expected)
      const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'python_analysis.review',args}})
      assert.deepEqual(mcp.structuredContent.result,expected)
      reports[args.options.mode]=expected.analysis.report
    }
    assert.equal(reports.grid.status,'exact-compatible')
    assert.equal(reports.grid.nativeWidth,16)
    assert.ok(reports.palette.frames.every(x=>x.outOfPalettePixels===0))
    assert.equal(reports.motion.temporal.candidateCount,0);assert.equal(reports.motion.pivot.changedCount,0)
    // The deliberately grid-aligned high-contrast motif is not an error, but yields review candidates.
    assert.equal(reports.terrain.gridEdgeCandidates.candidateSegments,16)
    // Fail closed before expensive work or arbitrary Python options.
    for(const options of [{mode:'grid',scale:2,phaseX:2},{mode:'palette',approvedPalette:[[0,0,0],[0,0,0]]},{mode:'terrain',tileSize:9},{mode:'motion',pivots:[[0,0]]},{mode:'motion',path:'/etc/passwd'}]){
      const r=e.call('python_analysis.review',{assetId,frames:[0,1,2],options})
      assert.equal(r.ok,false)
    }
    assert.deepEqual(snapshot(),before)
    console.log('Grid, palette, motion, terrain: 4 modes × 4 surfaces + common core; no revisions or blobs changed.')
  }finally{
    await client?.close();await server?.stop();sdk?.close();e?.store.db.close()
    for(const k of ['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE','SPRITEFORGE_DB','SPRITEFORGE_PLUGINS']){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]}
    rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
})
