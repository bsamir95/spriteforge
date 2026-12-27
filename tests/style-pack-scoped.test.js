import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {bitmap,set,png} from '../core/raster.js'
const tool='quality.review_style_pack'
const invoke=(e,name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,JSON.stringify(r.error));return r}
const make=(e,name)=>{const im=bitmap(8,8);set(im,3,3,[52,42,50,255]);return invoke(e,'image.import',{name,png:png(im).toString('base64')}).result.assetId}

test('scoped page covers each requested frame exactly once, including late animation errors, and is read-only',()=>{
 const e=new Engine(':memory:')
 try{
  const a=make(e,'Animated'),b=make(e,'Static')
  for(let i=0;i<5;i++)invoke(e,'timeline.frame',{assetId:a,index:0,action:'duplicate'})
  invoke(e,'draw.set_pixel',{assetId:a,frame:5,x:3,y:3,color:'#ff00ff'})
  invoke(e,'style.update',{patch:{palette:['#342a32'],locked:true}})
  const before=e.store.load('woodland'),scope={assetIds:[a,b],pageFrames:3,includeAssetSummary:true}
  const rows=[],responses=[]
  let cursor
  do{
   const r=invoke(e,tool,{scope:{...scope,...(cursor?{cursor}:{})},...(cursor?{expectedVersion:before.row.version}:{}),detail:'rows'}).result
   responses.push(r);rows.push(...r.entries);cursor=r.page.nextCursor
  }while(cursor)
  assert.deepEqual(responses.map(r=>r.page.reviewedFrames),[3,3,1])
  assert.deepEqual(responses.map(r=>r.page.remainingFrames),[4,1,0])
  const explicit=invoke(e,tool,{items:[{assetId:a,role:rows[0].role,allFrames:true},{assetId:b,role:rows.at(-1).role}],detail:'rows'}).result
  assert.deepEqual(rows,explicit.entries)
  assert.equal(responses[1].assetSummary[0].issues.palette.mismatch,1)
  assert.deepEqual(responses[1].assetSummary[0].anchor.pixels,[4,8])
  assert.deepEqual(e.store.load('woodland'),before)
  const first=responses[0].page.nextCursor,version=before.row.version
  for(const args of [
   {scope:{...scope,cursor:first}},
   {scope:{...scope,pageFrames:2,cursor:first},expectedVersion:version},
   {scope:{...scope,assetIds:[b,a],cursor:first},expectedVersion:version},
   {scope:{...scope,cursor:{...first,offset:4}},expectedVersion:version},
   {scope:{assetIds:[a,a]}},
   {scope:{assetIds:['missing']}},
   {scope:{},items:[{assetId:a,role:'test'}]},
   {},
  ])assert.equal(e.call(tool,args).ok,false,JSON.stringify(args))
  const summary=invoke(e,tool,{scope:{assetIds:[a,b],frames:'first',includeAssetSummary:true}}).result
  assert.equal(summary.page.totalFrames,2);assert.equal(summary.entries,undefined);assert.equal(summary.assetSummary.length,2)
  assert.ok(summary.assetSummary.every(v=>v.reviewedFrames===1))
  const compact=invoke(e,tool,{scope:{assetIds:[a,b],frames:'first'}}).result
  assert.equal(compact.assetSummary,undefined);assert.deepEqual(compact.summary,summary.summary);assert.equal(compact.page.anchorWarningAssets,0)
  invoke(e,'style.update',{patch:{notes:'Mutation to invalidate previous audit'}})
  assert.equal(e.call(tool,{scope:{...scope,cursor:first},expectedVersion:version}).error.code,'CONFLICT')
 }finally{e.store.db.close()}
})

test('scope page pixel budget splits asset animation without dropping frames; empty scope project is honest',()=>{
 const e=new Engine(':memory:')
 try{
  const projectId=invoke(e,'project.create',{name:'Empty audit'}).result.id
  const empty=invoke(e,tool,{projectId,scope:{includeAssetSummary:true}}).result
  assert.equal(empty.page.totalFrames,0);assert.equal(empty.page.nextCursor,null);assert.deepEqual(empty.assetSummary,[])
  // 2048² is the maximum per frame; fifth frame must be placed on next page.
  const assetId=invoke(e,'asset.create',{projectId,name:'Large empty frames',width:2048,height:2048}).result.assetId
  for(let i=0;i<4;i++)invoke(e,'timeline.frame',{projectId,assetId,index:0,action:'duplicate'})
  const scope={assetIds:[assetId],pageFrames:10,includeAssetSummary:true}
  const first=invoke(e,tool,{projectId,scope}).result
  assert.equal(first.summary.nativePixels,16777216);assert.equal(first.page.remainingFrames,1);assert.equal(first.assetSummary[0].contractWarningFrames.length,4)
  const second=invoke(e,tool,{projectId,scope:{...scope,cursor:first.page.nextCursor},expectedVersion:first.reviewedVersion}).result
  assert.equal(second.page.reviewedFrames,1);assert.equal(second.assetSummary[0].firstFrame,4);assert.equal(second.page.nextCursor,null)
 }finally{e.store.db.close()}
})

test('compact lean MCP returns continuation in text and exact structured rows',async t=>{
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const client=new Client({name:'scoped-style-pack-qa',version:'1'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:'}}))
 t.after(()=>client.close())
 const invokeM=async(args,expectedVersion)=>{
  const result=await client.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion?{expectedVersion}:{})}})
  assert.equal(result.structuredContent.ok,true,JSON.stringify(result.structuredContent.error))
  return {structured:result.structuredContent.result,text:JSON.parse(result.content.find(c=>c.type==='text').text).result}
 }
 const first=await invokeM({scope:{pageFrames:2}})
 assert.equal(first.structured.assetSummary,undefined)
 assert.deepEqual(first.text.page.nextCursor,first.structured.page.nextCursor)
 const second=await invokeM({scope:{pageFrames:2,cursor:first.text.page.nextCursor,includeAssetSummary:true}},first.structured.reviewedVersion)
 assert.equal(second.structured.page.offset,2)
 assert.equal(second.structured.assetSummary.length,second.structured.coverage.length)
 assert.deepEqual(second.text.page.nextCursor,second.structured.page.nextCursor)
})
