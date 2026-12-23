import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

test('reconstructed elevation and waterway agree with real compact lean MCP', async t=>{
  const app=studio({database:':memory:'})
  const mcp=new Client({name:'terrain-recovery-qa',version:'1.0.0'})
  t.after(async()=>{await mcp.close();await app.close()})
  await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
  const elevation=(await app.call('terrain.elevation.example',{})).result.recipe
  const cases=[
    ['terrain.elevation.preview',{recipe:{...elevation,relief:'organic'}}],
    ['terrain.waterway.preview',{recipe:{width:256,height:224,seed:37,rivers:[[[0,40,30],[95,83,42],[185,145,58],[256,180,44]]],lakes:[]}}]
  ]
  const version=(await app.call('workspace.inspect')).version
  for(const [tool,args] of cases){
    const sdk=(await app.call(tool,args)).result
    const out=await mcp.callTool({name:'system.invoke',arguments:{tool,args}})
    assert.ok(!out.isError&&out.structuredContent?.ok,JSON.stringify(out.structuredContent?.error))
    const px=out.structuredContent.result.data??out.content.find(x=>x.type==='image')?.data
    assert.equal(px,sdk.data,tool+' PNG bytes')
  }
  assert.equal((await app.call('workspace.inspect')).version,version)
})
