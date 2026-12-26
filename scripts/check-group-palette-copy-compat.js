import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {digest} from '../core/store.js'
// Pass a separate 405f7c3-compatible checkout (with its own deps); the
// same read-only SQLite fixture is queried by both actual MCP servers.
const cwd=process.cwd(),base=resolve(process.env.SPRITEFORGE_GROUP_COPY_BASELINE||'../sf-pro-benchmark')
const out=resolve(process.argv[2]??'output/group-palette-copy-compat')
mkdirSync(out,{recursive:true})
const source=process.env.SPRITEFORGE_GROUP_COPY_FIXTURES
const files=source?['cottage','forge','oak','birch'].map(name=>join(source,name+'-64color.png')):
 ['sample/night-vegetation-variations/weeping-willow.png','sample/night-vegetation-variations/storm-snag.png','sample/night-vegetation-variations/lombardy-poplar.png','sample/release-06-winter-props/ridge-lodge.png']
const {Engine:Old}=await import(pathToFileURL(join(base,'core/index.js')))
const dir=mkdtempSync(join(tmpdir(),'sf-copy-compat-')),database=join(dir,'db.sqlite')
const tool='pixel_refinement.palette_preview'
const maxColors=source?32:16
let ids
const go=(e,name,args)=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
async function compact(folder,args,imagesExpected){
 const client=new Client({name:'group-palette-copy-wire',version:'1'})
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],cwd:folder,env:{...process.env,SPRITEFORGE_DB:database}}))
  const {expectedVersion,...rest}=args
  const result=await client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})
  assert.ok(result.structuredContent.ok,JSON.stringify(result.structuredContent.error))
  const images=result.content.filter(c=>c.type==='image').map(c=>c.data),text=result.content.filter(c=>c.type==='text').map(c=>c.text).join('')
  assert.equal(images.length,2);assert.deepEqual(new Set(images),new Set(imagesExpected))
  for(const im of images)assert.ok(!text.includes(im.slice(0,100)))
  return {wireBytes:Buffer.byteLength(JSON.stringify(result)),structuredBytes:Buffer.byteLength(JSON.stringify(result.structuredContent)),textBytes:Buffer.byteLength(text),images:images.length,result:result.structuredContent.result}
 }finally{await client.close()}
}
async function compare(layered){
 let current,args
 const e=new Engine(database)
 try{
  if(!layered)ids=files.map((file,i)=>go(e,'image.import',{name:'Group source '+i,png:readFileSync(file).toString('base64')}).result.assetId)
  else go(e,'layer.create',{assetId:ids[1],name:'Existing editable layer; no copy plan'})
  args={assetId:ids[0],companionAssetIds:ids.slice(1),maxColors,expectedVersion:e.store.row('woodland').version}
  current=go(e,tool,args).result
 }finally{e.store.db.close()}
 const b=new Old(database)
 try{
  const baseline=go(b,tool,args).result,{groupCopyPlan,...normalized}=current
  assert.deepEqual(normalized,baseline)
  if(layered)assert.equal(groupCopyPlan,undefined)
  else assert.ok(groupCopyPlan)
 }finally{b.store.db.close()}
 const old=await compact(base,args,[current.before,current.data]),now=await compact(cwd,args,[current.before,current.data])
 const {groupCopyPlan:plan,...legacy}=now.result
 assert.deepEqual(legacy,old.result);assert.deepEqual(plan,current.groupCopyPlan)
 delete old.result;delete now.result
 if(layered){assert.equal(now.wireBytes,old.wireBytes);assert.equal(now.structuredBytes,old.structuredBytes)}
 return {old,new:now,addedPlanBytes:plan?Buffer.byteLength(JSON.stringify(plan)):0,mappingLength:plan?.mapping.length??0,
   sharedPalette:current.palette,mappingSha256:plan?digest(JSON.stringify(plan.mapping)):null,
   existingResultEqualExceptNewPlan:true,noBase64Duplication:true}
}
try{
 const report={flat:await compare(false),layered:await compare(true)}
 console.log(JSON.stringify(report,null,2));writeFileSync(join(out,'compact-comparison.json'),JSON.stringify(report,null,2)+'\n')
}finally{rmSync(dir,{recursive:true,force:true})}
