import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const output=process.argv[2]
if(output)await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try {
 for(const width of [1280,390]){
  const server=await testServer()
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
  page.setDefaultTimeout(15000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).pathname.endsWith('.js'))errors.push('Static module '+r.status()+' '+r.url())})
  const b=(target,name)=>target.getByRole('button',{name,exact:true})
  const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  try{
   await page.goto(server.url)
   await b(page,'Start here').click();await b(page,'Start a blank project').click()
   const project=page.getByRole('dialog',{name:'New project'})
   await project.locator('[name=name]').fill('Visual correction '+width)
   const creating=wait('project.create');await b(project,'Create').click()
   const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
   const projectId=created.result.id
   await project.waitFor({state:'hidden'})
   const call=async(tool,args={})=>{
    const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message);return r
   }
   const png=new PNG({width:32,height:24})
   const fill=(x,y,w,h,rgba)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)png.data.set(rgba,(j*32+i)*4)}
   fill(3,4,9,8,[165,102,62,255]);fill(14,4,8,8,[62,108,156,255]);fill(5,16,20,5,[36,39,45,255])
   const importing=wait('image.import')
   await page.locator('#import').setInputFiles({name:'Correction fixture.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
   const loaded=await(await importing).json();assert.ok(loaded.ok,loaded.error?.message)
   const {assetId}=loaded.result
   const before=await call('render.preview',{assetId})
   await page.reload()
   const entry=page.locator('#reference-studio-entry')
   if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
   await entry.click();await showReferenceStudioAll(page)
   await b(page.getByRole('dialog',{name:'Reference Studio'}),'Vision proposal review').click()
   const panel=page.getByRole('dialog',{name:'Vision proposal review'})
   const creatingPacket=wait('reference_vision.packet')
   await b(panel,'Create vision packet').click()
   const packet=await(await creatingPacket).json();assert.ok(packet.ok,packet.error?.message)
   const paste=panel.getByLabel('Paste model proposal JSON'),preview=b(panel,'Validate proposal and preview')
   const parts=[{name:'Brown form',geometry:[{op:'add',shape:'rect',x:3,y:4,width:12,height:8}]},
     {name:'Blue form',geometry:[{op:'add',shape:'rect',x:14,y:4,width:8,height:8}]}]
   const packetDetails=panel.locator('details').filter({hasText:'Packet image and model instructions'})
   const proposalDetails=panel.locator('details').filter({hasText:'Original model proposal JSON'})
   await paste.fill('invalid JSON')
   await preview.click()
   await panel.getByRole('status').filter({hasText:'Paste a valid JSON object'}).waitFor()
   assert.equal(await packetDetails.getAttribute('open'),null)
   assert.notEqual(await proposalDetails.getAttribute('open'),null)
   await paste.fill(JSON.stringify({packetFingerprint:packet.result.packetFingerprint,parts}))
   const rejecting=wait('reference_vision.review');await preview.click()
   const rejected=await(await rejecting).json();assert.equal(rejected.ok,false)
   const editor=panel.getByRole('img',{name:'Part correction canvas'})
   await editor.waitFor()
   assert.equal(await proposalDetails.getAttribute('open'),null)
   assert.equal(await paste.isVisible(),false)
   await panel.getByLabel('Correction operation').selectOption('subtract')
   const x=panel.getByLabel('Correction X · px'),y=panel.getByLabel('Correction Y · px')
   const place=async(a,d)=>{await x.fill(String(a));await y.fill(String(d));await y.press('Enter')}
   await place(14,4);await place(15,12)
   await b(panel,'Add correction to draft').click()
   const verifying=wait('reference_vision.review');await b(panel,'Preview corrected proposal').click()
   const valid=await(await verifying).json();assert.ok(valid.ok,valid.error?.message)
   assert.equal(valid.result.parts[0].pixels,72);assert.equal(valid.result.parts[1].pixels,64)
   assert.deepEqual((await verifying).request().postDataJSON().args.parts[0].geometry.at(-1),{op:'subtract',shape:'rect',x:14,y:4,width:1,height:8})
   await panel.getByAltText('Validated layer separation').waitFor()
   const apply=b(panel,'Save reviewed editable copy');assert.ok(await apply.isDisabled())
   assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
   if(output)await panel.screenshot({path:output+'/correction-'+width+'.png'})
   await panel.getByLabel('Correction shape').selectOption('polygon')
   // Remove a 1px triangle with 3 vertex clicks (touch or mouse) at exact
   // pixel-edge geometry. A subsequent Undo restores the validated mask.
   const coords=await editor.boundingBox()
   for(const [a,d] of [[3,4],[5,4],[3,6]]){
    const position={x:coords.width*a/32,y:coords.height*d/24}
    if(width===390)await editor.tap({position});else await editor.click({position})
   }
   await b(panel,'Add correction to draft').click()
   assert.equal(await apply.isVisible(),false)
   const changed=wait('reference_vision.review');await b(panel,'Preview corrected proposal').click()
   const modified=await(await changed).json();assert.ok(modified.ok,modified.error?.message);assert.ok(modified.result.parts[0].pixels<72)
   await b(panel,'Undo last visual correction').click()
   const undoReview=wait('reference_vision.review');await b(panel,'Preview corrected proposal').click()
   const undone=await(await undoReview).json();assert.ok(undone.ok,undone.error?.message);assert.equal(undone.result.parts[0].pixels,72)
   const suggest=panel.getByLabel('Suggest conservative one-pixel contour additions.')
   await suggest.check()
   assert.equal(await apply.isVisible(),false)
   const autoReview=wait('reference_vision.review');await b(panel,'Preview corrected proposal').click()
   const auto=await(await autoReview).json();assert.ok(auto.ok,auto.error?.message)
   assert.equal((await autoReview).request().postDataJSON().args.refineContours,true)
   assert.ok(auto.result.refinement)
   assert.notEqual(auto.result.fingerprint,undone.result.fingerprint)
   await panel.getByAltText('Validated layer separation').waitFor()
   assert.equal((await call('workspace.inspect')).version,before.version)
   // Reopening the original is read-only until edited. Changing it discards draft and approval.
   await proposalDetails.locator('summary').click()
   await paste.fill(JSON.stringify({packetFingerprint:packet.result.packetFingerprint,parts},null,2))
   assert.equal(await editor.isVisible(),false)
   assert.equal(await apply.isVisible(),false)
   await paste.fill(JSON.stringify({packetFingerprint:packet.result.packetFingerprint,parts:[{...parts[0],geometry:[...parts[0].geometry,{op:'subtract',shape:'rect',x:14,y:4,width:1,height:8}]},parts[1]]}))
   const relaunch=wait('reference_vision.review');await preview.click()
   const relaunched=await(await relaunch).json();assert.ok(relaunched.ok)
   await panel.getByAltText('Validated layer separation').waitFor()
   assert.equal(await proposalDetails.getAttribute('open'),null)
   const preparing=wait('reference_vision.correction_packet')
   await b(panel,'Prepare second-pass evidence').click()
   const evidence=await(await preparing).json();assert.ok(evidence.ok,evidence.error?.message)
   assert.equal(evidence.result.fingerprint,relaunched.result.fingerprint)
   await panel.getByAltText('Second-pass review evidence').waitFor()
   const revised=panel.getByLabel('Paste revised proposal JSON')
   const revisedParts=structuredClone((await relaunch).request().postDataJSON().args.parts)
   revisedParts[0].geometry.push({op:'subtract',shape:'rect',x:3,y:4,width:1,height:1})
   await revised.fill(JSON.stringify({packetFingerprint:packet.result.packetFingerprint,reviewFingerprint:'0'.repeat(64),parts:revisedParts}))
   await b(panel,'Load revised visual draft').click()
   await panel.getByRole('status').filter({hasText:'different reviewed separation'}).waitFor()
   await revised.fill(JSON.stringify({packetFingerprint:packet.result.packetFingerprint,reviewFingerprint:relaunched.result.fingerprint,parts:revisedParts}))
   await b(panel,'Load revised visual draft').click()
   assert.equal(await apply.isVisible(),false)
   const corrected=wait('reference_vision.review');await b(panel,'Preview corrected proposal').click()
   const fresh=await(await corrected).json();assert.ok(fresh.ok,fresh.error?.message)
   assert.equal(fresh.result.parts[0].pixels,relaunched.result.parts[0].pixels-1)
   assert.equal((await call('workspace.inspect')).version,before.version)
   await panel.getByAltText('Validated layer separation').waitFor()
   await panel.getByLabel('I reviewed the actual layer preview and want to save one editable copy.').check()
   const saving=wait('reference_vision.apply');await apply.click()
   const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message)
   assert.equal(saved.version,before.version+1);assert.notEqual(saved.result.assetId,assetId)
   await panel.waitFor({state:'hidden'})
   assert.equal((await call('render.preview',{assetId})).result.data,before.result.data)
   assert.equal((await call('render.preview',{assetId:saved.result.assetId})).result.data,before.result.data)
   assert.deepEqual(errors,[])
   console.log('Vision visual correction browser PASS',width)
  }finally{await page.close();await server.stop()}
 }
}finally{await browser.close()}
