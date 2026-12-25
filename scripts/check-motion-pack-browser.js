// Real browser acceptance for the two manual workflows. Source art comes
// from the existing native actor archive, not a procedural generator.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
import {decode} from '../core/raster.js'
const src='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge',donorId='d4b969d8-c34'
const out=process.argv[2]??'output/manual-animation-workflow-pro/pack-ui'
await mkdir(out,{recursive:true})
const bytes=await readFile(src),hash=b=>createHash('sha256').update(b).digest('hex')
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const proof=[]
try{
 for(const width of [1440,390]){
  const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
  try{
   const call=async(tool,args={})=>{const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
   const pid=(await call('project.import_file',{data:bytes.toString('base64')})).id
   const api=(tool,args={})=>call(tool,{projectId:pid,...args})
   const donor=(await api('asset.inspect',{assetId:donorId})).asset
   const {assetId:target}=await api('asset.duplicate',{assetId:donorId,name:'Manual layered character, neutral'})
   const originalTarget=(await api('asset.inspect',{assetId:target})).asset
   await api('timeline.selection',{assetId:target,operation:'delete',indices:Array.from({length:originalTarget.frames.length-1},(_,i)=>i+1)})
   const baseline=(await api('asset.inspect',{assetId:target})).asset
   assert.equal(baseline.frames.length,1);assert.ok(baseline.skeleton)
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   async function go(id){
    await page.goto(server.url+'/?project='+pid+'&asset='+id)
    await page.locator('#project').waitFor()
    await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[pid,id])
    await page.locator('[data-do=animation]').first().click()
   }
   const modal=page.getByRole('dialog'),openRig=async name=>{
     await page.locator('#dock [data-do=rigMenu]').click()
     await page.locator('[data-do='+name+']').last().click()
     await modal.waitFor()
   }
   const response=(tool)=>page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool===tool)
   const result=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r.result}
   await go(target)
   await openRig('motionPack')
   await modal.locator('[name=sourceAssetId]').selectOption(donorId)
   await modal.locator('[name=targetFrame]').selectOption('0')
   const chosen=['run','floor-pickup','fish-cast']
   for(const tag of chosen)await modal.locator('[data-pack-tags] input[value="'+tag+'"]').check()
   assert.ok(await modal.locator('.primary').isDisabled())
   const pre=await api('workspace.inspect')
   let pending=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();let preview=await result(pending)
   assert.deepEqual(preview.rows.map(r=>r.tag),chosen)
   assert.ok(preview.rows.some(r=>r.rasterDependent))
   assert.equal((await api('asset.inspect',{assetId:target})).asset.frames.length,1)
   await modal.locator('[data-pack-output] img').waitFor();await modal.locator('[data-pack-output] img').evaluate(x=>x.decode())
   assert.equal(preview.eventReview.blocked,true)
   assert.ok(preview.eventReview.affectedEventOccurrences>0)
   assert.ok(await modal.locator('.primary').isDisabled());await modal.locator('[data-pack-event-status]').waitFor({state:'visible'});assert.ok((await modal.locator('[data-pack-event-status]').textContent()).trim().length>20)
   await modal.screenshot({path:join(out,'blocked-'+width+'.png')})
   await modal.locator('[name=packStripEvents]').check();assert.ok(await modal.locator('.primary').isDisabled())
   pending=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();preview=await result(pending)
   assert.equal(preview.eventReview.blocked,false);assert.ok(preview.eventReview.strippedOccurrences>0);assert.ok(preview.rows.every(r=>!r.eventsAtRisk.length||r.frames.every(f=>!f.event)))
   await modal.locator('[data-pack-output] img').waitFor();await modal.locator('.primary').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('dialog .primary').disabled)
   assert.ok(await modal.locator('.primary').isEnabled())
   await modal.screenshot({path:join(out,'pack-'+width+'.png')})
   pending=response('timeline.apply_motion_pack');await modal.locator('.primary').click();const applied=await result(pending)
   await modal.waitFor({state:'hidden'})
   const actual=(await api('asset.inspect',{assetId:target})).asset
   assert.deepEqual(actual.frames[0],baseline.frames[0]);assert.deepEqual(actual.layers,baseline.layers)
   assert.deepEqual((await api('asset.inspect',{assetId:donorId})).asset,donor)
   for(const r of applied.rows){
    assert.deepEqual(actual.clips.find(c=>c.tag===r.tag).order,r.destinationOrder)
    for(const f of r.frames){assert.equal(actual.frames[f.index].event,f.event);const png=(await api('render.preview',{assetId:target,frame:f.index})).data;assert.equal(hash(decode(Buffer.from(png,'base64')).data),f.rgbaSha256)}
   }
   const packFrames=actual.frames.length
   assert.equal(packFrames,1+preview.frameCount)
   // Import an actual single flat PNG and manually separate one visible head.
   // Stage by existing public tools; the UI explicitly maps renamed layers
   // and selects one source clip without pretending it knows hidden anatomy.
   const flat=(await api('render.preview',{assetId:donorId,frame:0})).data
   const {assetId:art}=await api('image.import',{name:'Imported 32px portrait',png:flat,category:'Characters'})
   const body=(await api('asset.inspect',{assetId:art})).asset.layers[0].id
   await api('selection.create_mask',{assetId:art,mode:'rectangle',x:0,y:0,width:32,height:12})
   await api('layer.split_selection',{assetId:art,layerId:body,name:'My separated head'})
   const unrigged=(await api('asset.inspect',{assetId:art})).asset
   assert.equal(unrigged.layers.length,2);assert.ok(!unrigged.skeleton)
   assert.equal(hash(decode(Buffer.from((await api('render.preview',{assetId:art})).data,'base64')).data),hash(decode(Buffer.from(flat,'base64')).data))
   await go(art);await openRig('reuseSkeleton')
   await modal.locator('[name=templateId]').selectOption(donorId)
   const torso=donor.skeleton.bindings.find(b=>b.boneId==='torso').layerId
   const head=donor.skeleton.bindings.find(b=>b.boneId==='head'&&donor.layers.find(l=>l.id===b.layerId).name==='Head').layerId
   await modal.locator('[name=rigLayer0]').selectOption(torso)
   await modal.locator('[name=rigLayer1]').selectOption(head)
   for(const box of await modal.locator('[data-rig-tags] input').all())await box.uncheck()
   await modal.locator('[data-rig-tags] input[value="run"]').check()
   await modal.screenshot({path:join(out,'reuse-'+width+'.png')})
   pending=response('skeleton.reuse');await modal.locator('.primary').click();const reused=await result(pending);await modal.waitFor({state:'hidden'})
   const r=(await api('asset.inspect',{assetId:reused.assetId})).asset
   assert.deepEqual(r.clips.map(c=>c.tag),['run'])
   assert.equal(r.skeleton.bindings.length,2)
   assert.deepEqual((await api('asset.inspect',{assetId:art})).asset,unrigged)
   const exported=await api('project.export_file')
   const reopened=(await call('project.import_file',{data:exported.data})).id
   const round=(await call('asset.inspect',{projectId:reopened,assetId:target})).asset
   assert.deepEqual(round.frames,actual.frames);assert.deepEqual(round.clips,actual.clips);assert.deepEqual(round.skeleton,actual.skeleton)
   const eng=await api('export.engine',{ids:[target],engine:'phaser'})
   assert.ok(eng.data)
   assert.deepEqual(errors,[])
   proof.push({width,locale:az?'az':'en',appended:applied.rows.map(r=>({tag:r.tag,frames:r.destinationOrder.length,rasterDependent:r.rasterDependent})),packFrames,reviewedEventRemoval:preview.eventReview,explicitBindings:r.skeleton.bindings.length,selectedReuseTags:r.clips.map(x=>x.tag),targetPortableExact:true,originalSourceUnchanged:true})
   console.log('PASS',width,'actual clip pack UI, raster-dependent warnings, explicit image layer mapping, portable reopen')
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
