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
import {PNG} from 'pngjs'

const python=process.env.SPRITEFORGE_TEST_PYTHON
test('optional Python measures actual isolated placed material/animation layers across all surfaces', {skip:!python}, async()=>{
  const saved={...process.env},dir=mkdtempSync(join(tmpdir(),'sf-python-layer-')),db=join(dir,'project.sqlite')
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python,SPRITEFORGE_DB:db,SPRITEFORGE_PLUGINS:''})
  let e,sdk,server,client
  try{
    const {Engine}=await import('../core/index.js'),{studio}=await import('../sdk.js')
    e=new Engine(db)
    const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
    const assetId=call('asset.create',{name:'Isolated component evidence',width:16,height:16}).assetId
    // Draw the background on its own layer, then three intended parts on a
    // separate hidden/low-opacity layer. A mask removes the third region.
    call('draw.stroke',{assetId,kind:'rectangle',filled:true,color:'#696c56',points:[[0,0],[15,15]]})
    const layerId=call('layer.create',{assetId,name:'Glass panels'}).layerId
    for(const [x,y] of [[1,1],[6,1],[10,10]])call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,color:'#487f9d',points:[[x,y],[x+2,y+2]]})
    call('selection.create_mask',{assetId,mode:'rectangle',x:0,y:0,width:12,height:5})
    call('layer.mask',{assetId,layerId})
    call('layer.update',{assetId,layerId,patch:{x:1,y:2,opacity:.25,visible:false}})
    call('timeline.frame',{assetId,index:0,action:'duplicate'})
    call('timeline.keyframe',{assetId,index:1,layerId,x:2,y:2})
    const scope={assetId,layerId,frames:[0,1]}
    const snapshot=()=>({state:e.store.load('woodland'),counts:['projects','revisions','blobs','audit'].map(t=>e.store.db.prepare('select count(*) n from '+t).get().n)})
    const before=snapshot(),full=call('python_analysis.inspect',{assetId,frames:[0,1]})
    assert.equal(full.scope,undefined);assert.equal(full.analysis.frames[0].visible,256)
    const isolated=call('python_analysis.inspect',scope)
    assert.equal(isolated.scope,'isolated-layer');assert.equal(isolated.layerId,layerId)
    for(const f of isolated.analysis.frames){
      assert.equal(f.visible,18);assert.equal(f.opaque,18);assert.equal(f.components8,2);assert.equal(f.paletteColors,1)
      const rendered=call('render.preview',{assetId,layerId,frame:f.index})
      const raw=PNG.sync.read(Buffer.from(rendered.data,'base64')).data
      assert.equal(f.rgbaSha256,createHash('sha256').update(raw).digest('hex'))
    }
    const motionArgs={...scope,options:{mode:'motion',binaryAlpha:true}}
    const motion=call('python_analysis.review',motionArgs)
    assert.equal(motion.scope,'isolated-layer')
    assert.deepEqual(motion.analysis.sources.map(f=>f.rgbaSha256),isolated.analysis.frames.map(f=>f.rgbaSha256))
    for(const [tool,args] of [['python_analysis.inspect',{...scope,layerId:'missing'}],['python_analysis.review',{...motionArgs,layerId:'missing'}]])
      assert.equal(e.call(tool,args).ok,false)
    sdk=studio({database:db});server=await testServer(db)
    client=new Client({name:'python-isolated-layer',version:'1'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env}}))
    for(const [tool,args,expected] of [['python_analysis.inspect',scope,isolated],['python_analysis.review',motionArgs,motion]]){
      assert.deepEqual((await sdk.call(tool,args)).result,expected)
      const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env:process.env,encoding:'utf8',timeout:15000})
      assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
      const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'Content-Type':'application/json','Connection':'close'},body:JSON.stringify({tool,args})})
      assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,expected)
      const mcp=await client.callTool({name:'system.invoke',arguments:{tool,args}})
      assert.deepEqual(mcp.structuredContent.result,expected)
    }
    assert.deepEqual(snapshot(),before)
  }finally{
    await client?.close();await server?.stop();sdk?.close();e?.store.db.close()
    for(const k of ['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE','SPRITEFORGE_DB','SPRITEFORGE_PLUGINS']){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]}
    rmSync(dir,{recursive:true,force:true,maxRetries:5})
  }
})
