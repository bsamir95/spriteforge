import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
const input=process.argv[2]??'output/human-hybrid/input/human-right/editable.spriteforge',out=process.argv[3]??'output/human-cardinal-contact-browser'
const bytes=await readFile(input);await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const proof=[]
try{for(const width of [1440,390]){
 const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
 try{
  const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
  const pid=(await call('project.import_file',{data:bytes.toString('base64')})).result.id
  const api=(tool,args={})=>call(tool,{projectId:pid,...args})
  const assetId='77ebc419-f80',before=await api('asset.inspect',{assetId})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  await page.goto(server.url+'/?project='+pid+'&asset='+assetId);await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[pid,assetId])
  await page.locator('[data-do=animation]').first().click()
  await page.locator('#dock [data-do=timelineMenu]').click()
  await page.locator('[data-do=auditAnimation]').last().click()
  const modal=page.getByRole('dialog');await modal.waitFor()
  await modal.locator('[name=tag]').selectOption('floor-pickup')
  await modal.locator('[name=measureFoot]').check()
  await modal.locator('[name=boneId]').selectOption('near-foot')
  await modal.locator('[name=measureSole]').check()
  await modal.locator('[name=stanceStart]').fill('1');await modal.locator('[name=stanceEnd]').fill('2')
  const records=[]
  const audit=async(bone,expected)=>{
   await modal.locator('[name=boneId]').selectOption(bone)
   const layerId=before.result.asset.skeleton.bindings.find(b=>b.boneId===bone).layerId
   await modal.locator('[name=soleLayer]').selectOption(layerId)
   const pending=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='quality.audit_animation')
   await modal.locator('.primary').click()
   const r=await(await pending).json();assert.ok(r.ok,r.error?.message)
   const m=r.result.validation.contacts[0];assert.equal(m.sole.status,expected)
   await modal.locator('[data-sole-review]').waitFor()
   assert.ok(await modal.locator('[data-sole-review]').isVisible())
   await modal.locator('[data-sole-review] summary').click()
   await modal.locator('[data-sole-review]').scrollIntoViewIfNeeded()
   const overflow=await modal.locator('.content').evaluate(el=>el.scrollWidth-el.clientWidth);assert.ok(overflow<=1,'Horizontal audit overflow '+overflow)
   await modal.screenshot({path:join(out,bone+'-'+width+'.png')})
   records.push({bone,status:m.sole.status,jointDrift:m.drift,soleDrift:m.sole.drift,unknown:m.sole.unknownPositions,records:m.sole.records})
  }
  await audit('near-foot','measured');await audit('far-foot','not-comparable')
  assert.equal(records[0].soleDrift,0);assert.equal(records[1].soleDrift,null)
  const after=await api('asset.inspect',{assetId});assert.equal(after.version,before.version);assert.deepEqual(after.result,before.result)
  assert.deepEqual(errors,[])
  proof.push({width,locale:az?'az':'en',readOnly:true,records});console.log('PASS',width,'measured near boot and abstained far boot, read-only')
 }finally{await page.close();await server.stop()}
}
await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
