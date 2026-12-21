import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import { studio } from '../sdk.js'
import { bitmap, color, decode, get, png, set } from '../core/raster.js'
import { testServer } from './test-server.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { tmpdir } from 'node:os'
const d=mkdtempSync(join(tmpdir(),'spriteforge-brush-proof-')),database=join(d,'test.sqlite')
const out=process.argv[2]
if(out) mkdirSync(out,{recursive:true})
const save=(name,data)=>{if(out)writeFileSync(join(out,name),data)}
const env={...process.env,SPRITEFORGE_DB:database}
const server=await testServer(database), sdk=studio({database}), client=new Client({name:'draft-brush-independent',version:'1'})
const paint=(b,ps,c)=>ps.forEach(([x,y])=>set(b,x,y,color(c)))
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,i)=>[x+i%w,y+Math.floor(i/w)])
const opaque=(img,x,y)=>!!get(img,x,y)[3]
try{
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const {id:projectId}=(await sdk.call('project.create',{name:'Explicit brush holdout'})).result
 const call=(tool,args={})=>sdk.call(tool,{projectId,...args})
 const source=bitmap(20,16), ink='#342633', blue='#536978', wood='#a66a45'
 const rim=[[8,3],[6,8],[12,7],[16,8]], unwanted=[[5,6],[6,6],[5,8],[5,9]], bluePts=[...rect(7,4,2,5),[6,5],[6,7],[5,5],[5,7],...rect(13,6,3,4)]
 paint(source,[...rect(2,6,3,4)],wood);paint(source,[...unwanted,...rim],ink);paint(source,bluePts,blue)
 const originalBytes=png(source), {assetId,asset}=(await call('image.import',{name:'Concave shared ink',png:originalBytes.toString('base64')})).result
 await call('selection.create_mask',{assetId,mode:'rectangle',x:6,y:6,width:1,height:1})
 await call('protected_regions.save',{assetId,name:'Keep shared wood ink'})
 const selection=async()=>(await call('render.preview',{assetId,selection:true})).result.data
 const art=async()=>(await call('render.preview',{assetId})).result.data
 const snapshot=async()=>[(await call('workspace.inspect')).version,await selection(),await art()]
 const initial=await snapshot()
 const args={assetId,layerId:asset.layers[0].id,x:7,y:6,additionalAnchors:[[14,7]],exclude:[3,6]}
 const tool='reference_part.preview'
 const base=await call(tool,args)
 assert.equal(base.result.status,'candidate',base.result.reason)
 assert.equal(base.result.candidate.pixels,26)
 const brushCorrections=[
   {mode:'add',points:[[8,3],[8,4]]},{mode:'add',points:[[6,8]]},
   {mode:'add',points:[[12,7],[13,7]]},{mode:'add',points:[[16,8],[17,8]]},
   {mode:'add',points:[[6,6]]},{mode:'add',points:[[3,6]]},
   {mode:'subtract',points:[[7,8]]},{mode:'add',points:[[7,8]]},
 ]
 // Point (6,6) is protected wood ink surrounded by three selected metal pixels.
 // Matching ink/ring fill would select it. Explicit guided repair must not.
 const cleanRepair=await call(tool,{...args,brushCorrections:brushCorrections.slice(0,4)})
 assert.equal(cleanRepair.result.candidate.pixels,28)
 const cleanMask=decode(Buffer.from(cleanRepair.result.mask,'base64'))
 for(const [x,y] of unwanted)assert.equal(opaque(cleanMask,x,y),false)
 // Without the veto, these four specifically authored strokes reach everything
 // on this fixture, not a general recommendation to disable exclusion.
 const noVeto=await call(tool,{...args,exclude:undefined,brushCorrections:brushCorrections.slice(0,4)})
 assert.equal(noVeto.result.candidate.pixels,30)
 const h=decode(Buffer.from(noVeto.result.mask,'base64'))
 for(const [x,y] of [...bluePts,...rim])assert.equal(opaque(h,x,y),true)
 console.log('Four direct repair strokes: with wood exclusion 28/30; without 30/30 on this holdout; exact zero wood spill in both.')
 save('safe-repair-28-mask.png',Buffer.from(cleanRepair.result.mask,'base64'))
 save('no-exclude-30-mask.png',Buffer.from(noVeto.result.mask,'base64'))
 const correctedArgs={...args,brushCorrections}
 const a=await call(tool,correctedArgs)
 assert.equal(a.result.status,'candidate',a.result.reason)
 assert.deepEqual(a.result.refinement,{operations:8,addedPixels:2,removedPixels:1,blockedPixels:6})
 assert.equal(a.result.candidate.pixels,27)
 const mask=decode(Buffer.from(a.result.mask,'base64')), truth=new Set(rim.concat(bluePts).map(p=>p.join(',')))
 const misses=[]
 for(let y=0;y<16;y++)for(let x=0;x<20;x++){
   const key=[x,y].join(',')
   if(opaque(mask,x,y))assert.ok(truth.has(key),`unexpected included pixel ${key}`)
   else if(truth.has(key))misses.push([x,y])
 }
 assert.deepEqual(misses,[[8,3],[6,8],[7,8]])
 const cli=JSON.parse(execFileSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...correctedArgs})],{env,encoding:'utf8'}))
 const rest=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args:{projectId,...correctedArgs}})})).json()
 const remote=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:correctedArgs}})
 assert.deepEqual(cli.result,a.result)
 assert.deepEqual(rest.result,a.result)
 assert.deepEqual(remote.content.filter(x=>x.type==='image').map(x=>x.data),[a.result.data,a.result.mask])
 assert.equal(remote.structuredContent.result.fingerprint,a.result.fingerprint)
 const select=(patch,version=a.version)=>call('reference_part.select',{...correctedArgs,fingerprint:a.result.fingerprint,expectedVersion:version,...patch})
 await assert.rejects(select({fingerprint:base.result.fingerprint}),e=>e.code==='CONFLICT')
 await assert.rejects(select({brushCorrections:brushCorrections.slice(0,-1)}),e=>e.code==='CONFLICT')
 await assert.rejects(select({},a.version-1),e=>e.code==='CONFLICT')
 assert.deepEqual(await snapshot(),initial)
 const committed=await select({})
 assert.equal(committed.version,a.version+1)
 assert.equal(await selection(),a.result.mask)
 assert.equal(await art(),initial[2])
 await call('history.undo')
 assert.equal(await selection(),initial[1])
 assert.equal(await art(),initial[2])
 for(const [name,data] of Object.entries({source:originalBytes,'two-guides':Buffer.from(base.result.mask,'base64'),'after-brush':Buffer.from(a.result.mask,'base64'),'after-overlay':Buffer.from(a.result.data,'base64')}))save(name+'.png',data)
 const board=bitmap(68,20), cover=(image,dx)=>{for(let y=0;y<16;y++)for(let x=0;x<20;x++){const rgba=get(image,x,y);set(board,dx+x,2+y,rgba[3]?rgba:color('#ede4d4'))}}
 const tint=(layer)=>{const b=bitmap(20,16);for(let y=0;y<16;y++)for(let x=0;x<20;x++){const p=get(source,x,y);set(b,x,y,opaque(layer,x,y)?color('#4fbaaa'):p)}return b}
 const bg=color('#2c333e'); for(let y=0;y<20;y++)for(let x=0;x<68;x++)set(board,x,y,bg)
 cover(source,2);cover(tint(decode(Buffer.from(base.result.mask,'base64'))),24);cover(tint(cleanMask),46)
 const enlarged=bitmap(board.w*8,board.h*8);for(let y=0;y<enlarged.h;y++)for(let x=0;x<enlarged.w;x++)set(enlarged,x,y,get(board,Math.floor(x/8),Math.floor(y/8)))
 save('comparison-1x.png',png(board));save('comparison-8x.png',png(enlarged))
 console.log('26→27 of 30, forbidden=0, exact SDK/CLI/REST/compact MCP; preview read-only; 3 rejected commits; one revision and Undo.')
}finally{await client.close();sdk.close();await server.stop();rmSync(d,{recursive:true,force:true})}
