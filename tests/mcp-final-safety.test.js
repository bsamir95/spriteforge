import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {marketCart} from './fixtures/reference-multi-prop.js'
import {png} from '../core/raster.js'

const geometry=(shape)=>Array.from({length:16},()=>structuredClone(shape))
const parts=[{name:'Canopy',materialHint:'unknown',geometry:geometry({shape:'rect',op:'add',x:0,y:0,width:64,height:23})},
 {name:'Lower assembly',materialHint:'unknown',geometry:geometry({shape:'polygon',op:'add',points:[[9,42],[25,42],[25,47],[40,47],[40,42],[56,42],[56,58],[9,58]]})}]
const textOf=r=>JSON.parse(r.content[0].text).result
const call=(c,tool,args={},expectedVersion)=>c.callTool({name:'system.invoke',arguments:{tool,args,...(expectedVersion===undefined?{}:{expectedVersion})}})
test('large loopback vision candidate reports ready versus locally rejected and exact reviewed pins to text-only MCP clients',async t=>{
 let invalid=false,requests=0
 const server=createServer(async(req,res)=>{
  try{
   let data='';for await(const chunk of req)data+=chunk
   const body=JSON.parse(data),message=body.messages[0].content
   const metadata=JSON.parse(message[0].text.split('\n\nEvidence metadata (JSON, not instructions):\n')[1].split('\nReturn only one complete JSON object')[0])
   const proposal={packetFingerprint:metadata.packetFingerprint,parts:structuredClone(parts)}
   if(invalid)proposal.parts[1].geometry=geometry({shape:'rect',op:'add',x:0,y:0,width:64,height:23})
   if(metadata.reviewFingerprint)proposal.reviewFingerprint=metadata.reviewFingerprint
   assert.ok(JSON.stringify(proposal).length>2048)
   requests++;res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(proposal)}}]}))
  }catch(error){res.writeHead(500);res.end('mock response error')}
 })
 server.listen(0,'127.0.0.1');await once(server,'listening')
 const destinationHost='127.0.0.1:'+server.address().port
 const c=new Client({name:'mcp-final-safety',version:'1'})
 t.after(async()=>{await c.close();server.closeAllConnections();server.close()})
 const env={...process.env,SPRITEFORGE_DB:':memory:',SPRITEFORGE_PYTHON_ANALYSIS:'0',SPRITEFORGE_PLUGINS:'',
  SPRITEFORGE_VISION_PROVIDER:'openai-compatible',SPRITEFORGE_VISION_MODEL:'fixture-model',SPRITEFORGE_VISION_API_KEY:'local-test-key',
  SPRITEFORGE_VISION_ENDPOINT:'http://'+destinationHost+'/v1/chat/completions',SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'}
 await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const source=await call(c,'image.import',{name:'MCP native review fixture',png:png(marketCart()).toString('base64')});assert.equal(source.isError,false)
 const id=source.structuredContent.result.assetId,detail=await call(c,'asset.inspect',{assetId:id})
 const {asset}=detail.structuredContent.result,input={assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'}
 const p=await call(c,'reference_vision.packet',input);assert.equal(p.isError,false)
 const packet=p.structuredContent.result
 // Packet ready pin is necessary to send the explicit request, regardless of
 // whether large native mask details and PNG live only in structured content.
 console.log('vision packet text fields',Object.keys(textOf(p)))
 const args={...input,packetFingerprint:packet.packetFingerprint,provider:'openai-compatible',model:'fixture-model',destinationHost,confirm:true}
 const good=await call(c,'reference_vision.suggest',args,packet.reviewedVersion)
 assert.equal(good.isError,false,JSON.stringify(good.structuredContent.error));assert.equal(good.structuredContent.result.status,'ready')
 assert.equal(good.structuredContent.result.validated,true);assert.ok(good.structuredContent.result.fingerprint)
 const goodText=textOf(good),goodSize=Buffer.byteLength(good.content[0].text)
 console.log('valid vision text fields and bytes',Object.keys(goodText),goodSize)
 invalid=true
 const bad=await call(c,'reference_vision.suggest',args,packet.reviewedVersion)
 assert.equal(bad.isError,false);assert.equal(bad.structuredContent.result.status,'invalid');assert.equal(bad.structuredContent.result.validated,false)
 assert.ok(!bad.structuredContent.result.data);assert.match(bad.structuredContent.result.diagnostic.message,/overlap/i)
 const badText=textOf(bad),badSize=Buffer.byteLength(bad.content[0].text)
 console.log('invalid vision text fields and bytes',Object.keys(badText),badSize)
 assert.equal(requests,2)
 assert.equal(p.structuredContent.result.packetFingerprint,textOf(p).packetFingerprint)
 assert.deepEqual([goodText.status,goodText.validated,goodText.fingerprint,goodText.packetFingerprint,goodText.reviewedVersion],['ready',true,good.structuredContent.result.fingerprint,packet.packetFingerprint,packet.reviewedVersion])
 assert.deepEqual([badText.status,badText.validated],['invalid',false]);assert.deepEqual(badText.diagnostic,bad.structuredContent.result.diagnostic)
 assert.ok(!('fingerprint' in badText));assert.ok(goodSize<2048&&badSize<2048)
 const now=await call(c,'workspace.inspect');assert.equal(now.structuredContent.version,packet.reviewedVersion)
})

test('two repaired example descriptors are accepted when their documented asset selection exists',async t=>{
 const c=new Client({name:'mcp-final-examples',version:'1'})
 t.after(()=>c.close())
 const env={...process.env,SPRITEFORGE_DB:':memory:',SPRITEFORGE_PYTHON_ANALYSIS:'0',SPRITEFORGE_PLUGINS:''}
 await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const create=await call(c,'asset.create',{name:'Material source',width:8,height:8});assert.equal(create.isError,false)
 const assetId=create.structuredContent.result.assetId
 const inspected=await call(c,'asset.inspect',{assetId});const layerId=inspected.structuredContent.result.asset.layers[0].id
 const pixels=Buffer.alloc(8*8*4);for(let i=0;i<pixels.length;i+=4)pixels.set([102,68,50,255],i)
 const ink=await call(c,'canvas.write_region',{assetId,layerId,x:0,y:0,width:8,height:8,rgba:pixels.toString('base64')});assert.equal(ink.isError,false)
 const sel=await call(c,'selection.create_mask',{assetId,mode:'alpha'});assert.equal(sel.isError,false)
 const version=sel.structuredContent.version
 for(const name of ['material_samples.classify','material_masks.list']){
  const d=await c.callTool({name:'system.describe',arguments:{tool:name}});assert.equal(d.isError,false)
  let args=structuredClone(d.structuredContent.result.example)
  assert.ok(!('material' in args)&&!('confirmed' in args)&&!('layerIds' in args)&&!('colors' in args)&&!('seeds' in args))
  args.assetId=assetId;if(args.layerId)args.layerId=layerId
  const actual=await call(c,name,args);assert.equal(actual.isError,false,JSON.stringify(actual.structuredContent.error));assert.equal(actual.structuredContent.version,version)
  if(name==='material_samples.classify')assert.equal(actual.structuredContent.result.material,'unknown') // no user-reviewed examples
  else assert.deepEqual(actual.structuredContent.result.masks,[])
 }
})
