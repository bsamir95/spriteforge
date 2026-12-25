import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import {writeFileSync} from 'node:fs'
// Genuine dependencies: generate an atlas and review/apply a native building,
// not placeholder IDs or synthetic direct handler calls. Isolated memory MCP.
const c=new Client({name:'final-dependent-fixtures',version:'1'})
await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:',SPRITEFORGE_PYTHON_ANALYSIS:'0',SPRITEFORGE_PLUGINS:''}}))
const invoke=async(tool,args={},expectedVersion)=>{const r=await c.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}});assert.equal(r.isError,false,JSON.stringify(r.structuredContent?.error));assert.equal(r.structuredContent.ok,true);return r.structuredContent}
const proof={scope:'actual compact lean MCP, isolated DB, real generated atlas and original layered building'}
try{
 const atlas=await invoke('autotile.build_blob47',{tileSize:32,foreground:'grass',background:'water',seed:27,name:'Dependent positive atlas'})
 const checked=await invoke('autotile.validate_tileset',{assetId:atlas.result.assetId})
 assert.equal(checked.version,atlas.version);assert.deepEqual(checked.result.validation,atlas.result.validation)
 assert.equal(checked.result.validation.unique,47);assert.equal(checked.result.validation.combinations,256);assert.notEqual(checked.result.validation.status,'Failed')
 proof.autotile={tool:'autotile.validate_tileset',versionUnchanged:true,validation:checked.result.validation}
 const recipe={name:'Dependent positive footprint',plan:{width:5,height:3,rooms:[{id:'main',x:0,y:0,width:3,height:3,roof:'gable-x',wallHeight:34},{id:'wing',x:3,y:1,width:2,height:2,roof:'gable-y',wallHeight:30}]},appearance:{seed:13,cellSize:24,roofPitch:8,facade:'plaster'}}
 const v=(await invoke('workspace.inspect')).version
 const pre=await invoke('building_constructor.preview',{recipe},v)
 const saved=await invoke('building_constructor.apply',{recipe:pre.result.recipe,fingerprint:pre.result.fingerprint},v)
 const {assetId,pivot,collisionRects}=saved.result
 const place=await invoke('building_constructor.placement',{assetId,x:192,y:192})
 assert.equal(place.version,saved.version);assert.deepEqual(place.result.prop.anchor,pivot);assert.equal(place.result.prop.assetId,assetId)
 assert.deepEqual(place.result.prop.collisionFootprints?.map(r=>({x:r.dx+pivot[0]-r.width/2,y:r.dy+pivot[1]-r.height/2,width:r.width,height:r.height}))??[],collisionRects)
 assert.deepEqual(place.result.prop,(await invoke('building_constructor.placement',{assetId,x:192,y:192})).result.prop)
 proof.building={tool:'building_constructor.placement',versionUnchanged:true,anchor:pivot,rectangles:collisionRects.length,geometryExact:true}
 console.log(JSON.stringify(proof,null,2));if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(proof,null,2)+'\n')
}finally{await c.close()}
