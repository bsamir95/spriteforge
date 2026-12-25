// Actual UI verification on a disposable copy of the editable native run asset.
// This drives generic timeline/rig editor buttons; REST only stages/measures.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {decode} from '../../core/raster.js'
import {testServer} from '../../scripts/test-server.js'
const input=process.argv[2]??'output/manual-animation-animal/final/gazelle-run-editable.spriteforge'
const out=resolve(process.argv[3]??'output/manual-animation-animal/browser')
await mkdir(out,{recursive:true})
const source=await readFile(input),archive=JSON.parse(source)
const authored=Object.values(archive.project.assets).find(a=>a.name==='Gazelle · editable running study')
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.ok(authored)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',args:['--no-sandbox']})
const result=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height:width===390?844:1000},hasTouch:width===390})
  page.setDefaultTimeout(25000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  const call=async(tool,args={})=>{const response=await page.request.post(server.url+'/api/call',{data:{tool,args}}),r=await response.json();assert.ok(r.ok,r.error?.message);return r.result}
  try{
   const projectId=(await call('project.import_file',{data:source.toString('base64')})).id,assetId=authored.id
   if(width===390)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   const inspect=()=>call('asset.inspect',{projectId,assetId}).then(r=>r.asset)
   const renderHash=async i=>sha(decode(Buffer.from((await call('render.preview',{projectId,assetId,frame:i})).data,'base64')).data)
   const before=await inspect(),beforeHashes=await Promise.all(Array.from({length:before.frames.length},(_,i)=>renderHash(i)))
   await page.goto(server.url+'/?project='+projectId+'&asset='+assetId)
   await page.waitForFunction(([projectId,id])=>import('/app.js').then(a=>a.s.projectId===projectId&&a.s.id===id&&!!a.s.p),[projectId,assetId])
   const t=(key,args={})=>page.evaluate(async([k,a])=>(await import('/i18n.js')).t(k,a),[key,args])
   const button=async(key,root=page)=>root.getByRole('button',{name:await t(key),exact:true})
   const dialog=page.getByRole('dialog')
   await (await button('Animation')).click()
   await page.locator('#clip').selectOption('Run')
   await page.getByRole('button',{name:await t('Frame')+' 2',exact:true}).click({force:true})
   await page.waitForFunction(()=>import('/app.js').then(a=>a.s.frame===1))
   await page.locator('[data-do=rigMenu]').click()
   await page.getByText(await t('Show skeleton'),{exact:true}).click()
   await page.screenshot({path:join(out,'gazelle-rig-'+width+'.png')})
   await page.locator('[data-do=rigMenu]').click()
   await page.getByText(await t('Edit bone pose'),{exact:true}).click()
   const bones=await dialog.locator('[name=boneId] option').evaluateAll(xs=>xs.map(x=>x.value))
   assert.equal(bones.length,19);assert.ok(bones.includes('near-fore-knee')&&bones.includes('near-hind-hock'))
   await dialog.locator('[name=boneId]').selectOption('near-fore-knee')
   assert.equal(Number(await dialog.locator('[name=degrees]').inputValue()),5)
   await dialog.locator('[name=degrees]').fill('12')
   const pending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='skeleton.pose')
   await (await button('Save',dialog)).click()
   const response=await pending, saved=await response.json();assert.ok(saved.ok,saved.error?.message)
   assert.equal(response.request().postDataJSON().args.boneId,'near-fore-knee')
   await dialog.waitFor({state:'hidden'})
   const after=await inspect(),hashes=await Promise.all(Array.from({length:after.frames.length},(_,i)=>renderHash(i)))
   assert.equal(after.frames[1].bonePose['near-fore-knee'].degrees,12)
   assert.equal(after.frames[1].bonePose['far-fore-knee'].degrees,before.frames[1].bonePose['far-fore-knee'].degrees)
   assert.notEqual(beforeHashes[1],hashes[1]);for(let i=0;i<hashes.length;i++)if(i!==1)assert.equal(hashes[i],beforeHashes[i])
   assert.deepEqual(after.clips,before.clips)
   await page.screenshot({path:join(out,'gazelle-knee-edited-'+width+'.png')})
   // Undo through authoring UI, not a hidden service mutation.
   await page.locator('[data-do=undo]').click()
   await page.waitForFunction(()=>import('/app.js').then(a=>a.asset()?.frames[1]?.bonePose?.['near-fore-knee']?.degrees===5))
   assert.equal(await renderHash(1),beforeHashes[1])
   // The existing generic IK chain command supports arbitrary bone IDs. Stage
   // two neutral frames on the disposable test copy, then use actual new UI
   // Lock IK contact for a custom hoof chain (not a humanoid 'foot' suffix).
   for(const [chainId,upperId,lowerId,endId,bend] of [
    ['near-fore-contact','near-fore-shoulder','near-fore-knee','near-fore-hoof',1],
    ['far-fore-contact','far-fore-shoulder','far-fore-knee','far-fore-hoof',1],
    ['near-hind-contact','near-hind-knee','near-hind-hock','near-hind-hoof',1],
    ['far-hind-contact','far-hind-knee','far-hind-hock','far-hind-hoof',1],
   ])await call('skeleton.add_chain',{projectId,assetId,chainId,upperId,lowerId,endId,bend})
   await call('timeline.frame',{projectId,assetId,index:0,action:'duplicate'})
   await call('timeline.clip',{projectId,assetId,tag:'Neutral',direction:'right',loop:false,order:[0,1]})
   await call('skeleton.pose',{projectId,assetId,index:1,boneId:'trunk',y:1})
   const untouchedRun=await Promise.all(Array.from({length:8},(_,i)=>renderHash(i+2)))
   await page.reload()
   await page.waitForFunction(([projectId,id])=>import('/app.js').then(a=>a.s.projectId===projectId&&a.s.id===id&&a.asset()?.skeleton?.chains?.length===4),[projectId,assetId])
   await (await button('Animation')).click()
   await page.locator('#clip').selectOption('Neutral')
   await page.locator('[data-do=rigMenu]').click()
   await page.getByText(await t('Lock IK contact'),{exact:true}).click()
   const chains=await dialog.locator('[name=chainId] option').evaluateAll(xs=>xs.map(x=>x.value))
   assert.equal(chains.length,4);assert.ok(chains.includes('near-fore-contact'))
   await dialog.locator('[name=chainId]').selectOption('near-fore-contact')
   await dialog.locator('[name=start]').fill('1');await dialog.locator('[name=end]').fill('2')
   await dialog.screenshot({path:join(out,'gazelle-hoof-lock-'+width+'.png')})
   const lockPending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='skeleton.lock_contact')
   await (await button('Apply',dialog)).click()
   const lock=await lockPending, locked=await lock.json()
   assert.ok(locked.ok,locked.error?.message)
   await dialog.waitFor({state:'hidden'})
   assert.equal(lock.request().postDataJSON().args.chainId,'near-fore-contact')
   const afterLock=await inspect(),contacts=[]
   for(const index of [0,1]){
    const pose=await call('skeleton.inspect_pose',{projectId,assetId,index})
    const c=pose.contacts.find(c=>c.chainId==='near-fore-contact')
    assert.ok(c&&c.error<1e-6);contacts.push(c)
    assert.deepEqual(afterLock.frames[index].ikTargets['near-fore-contact'],[29,40])
   }
   assert.deepEqual(await Promise.all(Array.from({length:8},(_,i)=>renderHash(i+2))),untouchedRun)
   assert.deepEqual(errors,[])
   result.push({width,locale:width===390?'az':'en',all19BonesSelectable:true,customKneeUiEdit:true,other8FramesUnchanged:true,undoExact:true,customHoofChainUi:true,contactLocks:contacts,runUnchangedAfterContactLock:true,noPageErrors:true})
  }finally{await page.close();await server.stop()}
 }
 assert.deepEqual(await readFile(input),source)
 await writeFile(join(out,'proof.json'),JSON.stringify({sourceUnchanged:true,result},null,2)+'\n')
 console.log('PASS generic quadruped rig edit, frame-local pixel change, Undo and custom hoof IK lock at 1440/390')
}finally{await browser.close()}
