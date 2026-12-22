import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {worldExample} from '../core/terrain-world.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {decode,png,region} from '../core/raster.js'
import {digest} from '../core/store.js'
import {unzipSync} from 'fflate'
test('single atlas preview has exact all six native frames and matches export and compact MCP',async t=>{
 const app=studio({database:':memory:'})
 const mcp=new Client({name:'world-atlas-qa',version:'1'})
 t.after(async()=>{await mcp.close();await app.close()})
 const recipe={...worldExample,water:{...worldExample.water,artRevision:2}}
 const args={recipe},tool='terrain.world.motion_atlas_preview'
 const start=(await app.call('workspace.inspect')).version
 const sdk=(await app.call(tool,args)).result,m=sdk.metadata
 assert.equal(m.columns,3);assert.equal(m.rows,2);assert.equal(m.frameDurationMs,120);assert.equal(m.frames.length,6)
 const sheet=decode(Buffer.from(sdk.data,'base64'))
 assert.equal(sheet.w,m.frameWidth*3);assert.equal(sheet.h,m.frameHeight*2)
 for(const f of m.frames)assert.equal(digest(png(region(sheet,f.x,f.y,f.width,f.height))),f.sha256)
 const exp=(await app.call('terrain.world.motion_export',args)).result
 const files=unzipSync(Buffer.from(exp.data,'base64'))
 assert.equal(Buffer.from(files['world-motion.png']).toString('base64'),sdk.data)
 assert.deepEqual(exp.metadata,m)
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 const out=await mcp.callTool({name:'system.invoke',arguments:{tool,args}})
 assert.ok(!out.isError&&out.structuredContent?.ok,JSON.stringify(out.structuredContent?.error))
 assert.equal(out.structuredContent.result.data??out.content.find(x=>x.type==='image')?.data,sdk.data)
 assert.deepEqual(out.structuredContent.result.metadata,m)
 assert.equal((await app.call('workspace.inspect')).version,start)
})
