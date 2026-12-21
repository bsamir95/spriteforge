import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bitmap, blit, decode, png, resize } from '../core/raster.js'
import { studio } from '../sdk.js'

const out=resolve(process.argv[2]||'output/native-material-pilot')
mkdirSync(out,{recursive:true})
const tmp=mkdtempSync(join(out,'runtime-')),database=join(tmp,'studio.sqlite')
const db=studio({database})
const client=new Client({name:'native-material-pilot',version:'1'})
const config={projection:'item-kit',style:'pixel',width:32,height:32,resolution:32,seed:222,shadow:true}
const subjects=[
 ['lantern','Frame','metal'],['potion','Bottle','glass'],['chest','Wood','wood'],['rock','Stone','stone'],
]
const write=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
const decodePNG=data=>decode(Buffer.from(data,'base64'))
const strip=bitmap(148,72)
const stats=[]
try{
 const {id:projectId}=(await db.call('project.create',{name:'Native Item Kit | declared materials'})).result
 const run=(tool,args={})=>db.call(tool,{projectId,...args})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
   env:{...process.env,SPRITEFORGE_DB:database}}))
 for(const [i,[kind,layerName,material]] of subjects.entries()){
   const recipe={...config,kind}
   const preview=(await run('generator.preview',recipe)).result
   const {asset}= (await run('generator.create',recipe)).result
   const layer=asset.layers.find(x=>x.name===layerName)
   assert.equal(layer.nativeMaterial.kind,material)
   const origin=(await run('render.preview',{assetId:asset.id})).result.data
   assert.equal(origin,preview.data)
   write(kind+'.png',origin)
   let args={assetId:asset.id,layerId:layer.id}
   const regions=await run('material_regions.preview',args)
   assert.ok(regions.result.regions.length)
   assert.ok(regions.result.regions.every(r=>r.material===material&&r.evidence==='generator-material'))
   args={...args,regionId:regions.result.regions[0].id}
   const one=await run('material_regions.preview',args)
   const viaMCP=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'material_regions.preview',args}})
   assert.equal(viaMCP.isError??false,false,JSON.stringify(viaMCP.structuredContent?.error))
   assert.equal(viaMCP.content.find(c=>c.type==='image')?.data,one.result.data)
   assert.equal(viaMCP.structuredContent.result.regions[0].evidence,'generator-material')
   blit(strip,decodePNG(origin),i*38,0)
   blit(strip,decodePNG(one.result.data),i*38,40)
   stats.push({kind,layer:layer.name,material,samePixels:true,largestVisibleRegion:regions.result.regions[0].pixels})
 }
 const file=await run('project.export_file')
 write('Native-Materials.spriteforge',file.result.data)
 write('SpriteForge-Native-Materials.png',png(resize(strip,592,288)))
 write('native-proof.json',Buffer.from(JSON.stringify(stats,null,2)))
 console.log('Four procedural subjects, exact source pixels, native tags and selected overlays agree across SDK and lean MCP.')
} finally {await client.close();db.close();rmSync(tmp,{recursive:true,force:true})}
