import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
 for(const width of [1280,390]){
  let fingerprint,reviewFingerprint,invocations=[]
  const parts=[{name:'Brown form',geometry:[{op:'add',shape:'rect',x:3,y:4,width:9,height:8}]},{name:'Blue form',geometry:[{op:'add',shape:'rect',x:14,y:4,width:8,height:8}]}]
  const mock=createServer(async(req,res)=>{
   try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk)
    const body=JSON.parse(Buffer.concat(chunks)),n=invocations.push(body)
    assert.equal(req.url,'/v1/chat/completions');assert.equal(req.headers.authorization,'Bearer browser-fixture-key')
    assert.equal(body.model,'fixture-model');assert.ok(!JSON.stringify(body).includes('browser-fixture-key'))
    const content=body.messages.flatMap(m=>Array.isArray(m.content)?m.content:[])
    assert.ok(content.some(v=>v.type==='image_url'&&v.image_url?.url?.startsWith('data:image/png;base64,')))
    assert.ok(JSON.stringify(body).includes(fingerprint))
    if(n===3){res.writeHead(503);return res.end('fixture service unavailable')}
    const proposal=n===1?{packetFingerprint:fingerprint,parts:[{...parts[0],geometry:[{op:'add',shape:'rect',x:3,y:4,width:12,height:8}]},parts[1]]}:
      n===2?{packetFingerprint:fingerprint,parts}:{packetFingerprint:fingerprint,reviewFingerprint,parts:[{...parts[0],geometry:[{op:'add',shape:'rect',x:3,y:4,width:8,height:8}]},parts[1]]}
    if(n===4)assert.ok(JSON.stringify(body).includes(reviewFingerprint))
    res.writeHead(200,{'content-type':'application/json'})
    res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(proposal)}}],usage:{prompt_tokens:100,completion_tokens:30,total_tokens:130}}))
   }catch(e){res.writeHead(500);res.end('fixture assertion');console.error(e)}
  })
  mock.listen(0,'127.0.0.1');await once(mock,'listening')
  const destination='127.0.0.1:'+mock.address().port
  const env={SPRITEFORGE_VISION_PROVIDER:'openai-compatible',SPRITEFORGE_VISION_MODEL:'fixture-model',SPRITEFORGE_VISION_API_KEY:'browser-fixture-key',SPRITEFORGE_VISION_ENDPOINT:'http://'+destination+'/v1/chat/completions',SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP:'1'}
  const prior=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));Object.assign(process.env,env)
  let server,page
  try{
   server=await testServer();page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
   for(const [k,v] of Object.entries(prior))if(v===undefined)delete process.env[k];else process.env[k]=v
   page.setDefaultTimeout(20000)
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   const b=(target,name)=>target.getByRole('button',{name,exact:true})
   const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
   await page.goto(server.url);await b(page,'Start here').click();await b(page,'Start a blank project').click()
   const project=page.getByRole('dialog',{name:'New project'})
   await project.locator('[name=name]').fill('Vision provider fixture '+width)
   const creating=wait('project.create');await b(project,'Create').click()
   const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
   const projectId=created.result.id;await project.waitFor({state:'hidden'})
   const call=async(tool,args={})=>{
    const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message);return r
   }
   const png=new PNG({width:32,height:24})
   const fill=(x,y,w,h,rgba)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)png.data.set(rgba,(j*32+i)*4)}
   fill(3,4,9,8,[165,102,62,255]);fill(14,4,8,8,[62,108,156,255]);fill(5,16,20,5,[36,39,45,255])
   const importing=wait('image.import');await page.locator('#import').setInputFiles({name:'Provider fixture.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
   const imported=await(await importing).json();assert.ok(imported.ok,imported.error?.message)
   const {assetId}=imported.result,before=await call('render.preview',{assetId})
   await page.reload()
   const entry=page.locator('#reference-studio-entry')
   if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page)
   const listing=wait('reference_vision.provider_list')
   await b(page.getByRole('dialog',{name:'Reference Studio'}),'Vision proposal review').click()
   const list=await(await listing).json();assert.ok(list.ok,list.error?.message)
   const panel=page.getByRole('dialog',{name:'Vision proposal review'})
   await panel.getByText('Configured vision service: openai-compatible · Model: fixture-model · Destination: '+destination,{exact:true}).first().waitFor()
   assert.equal(invocations.length,0);assert.ok(!(await panel.innerText()).includes('browser-fixture-key'))
   const making=wait('reference_vision.packet');await b(panel,'Create vision packet').click()
   const packet=await(await making).json();assert.ok(packet.ok,packet.error?.message)
   fingerprint=packet.result.packetFingerprint
   const input=panel.getByLabel('Paste model proposal JSON')
   const manual=JSON.stringify({packetFingerprint:fingerprint,parts})
   await input.fill(manual)
   const suggest=b(panel,'Send packet for vision suggestion'),suggestConsent=panel.getByLabel('I consent to send this sprite packet to the displayed vision service.')
   assert.ok(await suggest.isDisabled());assert.equal(invocations.length,0)
   await suggestConsent.check()
   await input.fill(manual+' ')
   assert.ok(await suggest.isDisabled());assert.equal(invocations.length,0)
   await input.fill(manual);await suggestConsent.check()
   const invalid=wait('reference_vision.suggest');await suggest.click()
   const bad=await(await invalid).json();assert.ok(bad.ok,bad.error?.message);assert.equal(bad.result.status,'invalid')
   await panel.getByText(/Provider proposal was not validated/).waitFor()
   assert.equal(await input.inputValue(),manual);assert.ok(await suggest.isDisabled());assert.equal(invocations.length,1)
   await suggestConsent.check()
   const asking=wait('reference_vision.suggest');await suggest.click()
   const valid=await(await asking).json();assert.ok(valid.ok,valid.error?.message);assert.equal(valid.result.status,'ready')
   reviewFingerprint=valid.result.fingerprint
   await panel.getByAltText('Validated layer separation').waitFor()
   const apply=b(panel,'Save reviewed editable copy'),revise=b(panel,'Send reviewed separation for revision'),reviseConsent=panel.getByLabel('I consent to send this reviewed separation to the displayed vision service.')
   assert.ok(await apply.isDisabled());assert.ok(await revise.isDisabled());assert.equal(invocations.length,2)
   const evidence=wait('reference_vision.correction_packet');await b(panel,'Prepare second-pass evidence').click()
   assert.ok((await(await evidence).json()).ok)
   await panel.getByLabel('Paste revised proposal JSON').waitFor()
   await reviseConsent.check()
   await panel.getByLabel('Paste revised proposal JSON').fill('{}')
   assert.ok(await revise.isDisabled());assert.equal(invocations.length,2)
   await reviseConsent.check()
   const failing=wait('reference_vision.revise');await revise.click()
   const fail=await(await failing).json();assert.equal(fail.ok,false)
   await panel.getByAltText('Validated layer separation').waitFor()
   assert.ok(await revise.isDisabled());assert.ok(await apply.isDisabled());assert.equal(invocations.length,3)
   await reviseConsent.check()
   const revising=wait('reference_vision.revise');await revise.click()
   const revised=await(await revising).json();assert.ok(revised.ok,revised.error?.message);assert.equal(revised.result.status,'ready')
   await panel.getByAltText('Validated layer separation').waitFor()
   assert.ok(await apply.isDisabled());assert.ok(await revise.isDisabled())
   assert.equal(invocations.length,4)
   assert.equal((await call('workspace.inspect')).version,before.version)
   await panel.getByText('Inspect previous validated separation',{exact:true}).click()
   const previous=panel.getByAltText('Previous validated separation')
   await previous.waitFor()
   assert.equal(await previous.getAttribute('src'),'data:image/png;base64,'+valid.result.data)
   assert.equal(revised.result.revisionDelta.removedPixels,8)
   await panel.getByText(/Revision changes: 0 assigned · 8 unassigned/).waitFor()
   if(out)await panel.screenshot({path:out+'/revision-'+width+'.png'})
   assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
   const restoring=wait('reference_vision.review');await b(panel,'Restore previous reviewed draft').click()
   const restored=await(await restoring).json();assert.ok(restored.ok,restored.error?.message)
   assert.equal(restored.result.fingerprint,reviewFingerprint);assert.equal(restored.result.data,valid.result.data)
   await panel.getByText('Previous reviewed draft restored locally. Review and approve again before saving.',{exact:true}).waitFor()
   assert.ok(await apply.isDisabled());assert.equal(invocations.length,4)
   assert.equal(await previous.isVisible(),false)
   await panel.getByLabel('I reviewed the actual layer preview and want to save one editable copy.').check()
   const saving=wait('reference_vision.apply');await apply.click()
   const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message)
   assert.equal(saved.version,before.version+1);assert.notEqual(saved.result.assetId,assetId)
   await panel.waitFor({state:'hidden'})
   assert.equal((await call('render.preview',{assetId})).result.data,before.result.data)
   assert.equal((await call('render.preview',{assetId:saved.result.assetId})).result.data,before.result.data)
   assert.equal(invocations.length,4);assert.deepEqual(errors,[])
   console.log('Loopback vision provider: consent, invalid, failure, revision and separate local apply PASS',width)
  }finally{
   for(const [k,v] of Object.entries(prior))if(v===undefined)delete process.env[k];else process.env[k]=v
   await page?.close();await server?.stop();mock.close();await once(mock,'close')
  }
 }
}finally{await browser.close()}
