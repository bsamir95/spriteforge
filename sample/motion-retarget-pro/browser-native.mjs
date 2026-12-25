// Actual user-facing browser retarget of previously authored native art.
// Input: human-right/editable.spriteforge from Editable Action Pack.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {testServer} from '../../scripts/test-server.js'
import {decode,bitmap,blit,png,region,bounds} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const input=process.argv[2]??'output/retarget-pro/input/human-right/editable.spriteforge'
const out=process.argv[3]??'output/retarget-pro/human'
const bytes=await readFile(input),hash=b=>createHash('sha256').update(b).digest('hex')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const proof=[]
try{
for(const width of [1440,390]){
 const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
 try{
  const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  const pid=(await call('project.import_file',{data:bytes.toString('base64')})).id
  const api=(tool,args={})=>call(tool,{projectId:pid,...args})
  const donorId='77ebc419-f80',inspect=async assetId=>(await api('asset.inspect',{assetId})).asset
  const donor=await inspect(donorId)
  // Existing UI/core operations; no new generator. Make neutral independent
  // layered artwork, adapt its existing body (10% shorter) and rename the head.
  const b=(await api('skeleton.reuse',{assetId:donorId,templateId:donorId,name:'Independent neutral artwork',tags:['idle']})).assetId
  await api('timeline.selection',{assetId:b,operation:'delete',indices:(await inspect(b)).frames.slice(1).map((_,i)=>i+1)})
  const chainNames=[['near-grip','near-hand'],['far-grip','far-hand'],['near-plant','near-foot'],['far-plant','far-foot']]
  for(const [chainId,newChainId] of chainNames) await api('skeleton.rename_chain',{assetId:b,chainId,newChainId})
  const target=(await api('skeleton.retarget_dimensions',{assetId:b,name:'Compact body, own rig',scaleX:.9,scaleY:.9})).assetId
  await api('skeleton.rename_bone',{assetId:target,boneId:'head',newBoneId:'custom-head'})
  const baseline=await inspect(target);assert.equal(baseline.frames.length,1)
  const getPng=async(id,i)=>(await api('render.preview',{assetId:id,frame:i})).data
  const neutralHash=hash(decode(Buffer.from(await getPng(target,0),'base64')).data)
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  await page.goto(server.url+'/?project='+pid+'&asset='+target)
  await page.locator('#project').waitFor()
  await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[pid,target])
  await page.locator('[data-do=animation]').first().click()
  await page.locator('#dock [data-do=rigMenu]').click()
  await page.locator('[data-do=motionPack]').last().click()
  const modal=page.getByRole('dialog');await modal.waitFor()
  await modal.locator('[name=sourceAssetId]').selectOption(donorId)
  const headIndex=donor.skeleton.bones.findIndex(b=>b.id==='head')
  assert.equal(await modal.locator('[name=packBone'+headIndex+']').inputValue(),'')
  const tags=['run','floor-pickup','attack','jump','death']
  for(const tag of tags)await modal.locator('[data-pack-tags] input[value="'+tag+'"]').check()
  await modal.locator('[data-pack-preview]').click()
  assert.notEqual(await modal.locator('#err').textContent(),'')
  assert.ok(await modal.locator('.primary').isDisabled())
  await modal.locator('[name=packBone'+headIndex+']').selectOption('custom-head')
  await modal.locator('[data-pack-mapping] details').nth(1).locator('summary').click()
  for(const [i,chain] of donor.skeleton.chains.entries())await modal.locator('[name=packChain'+i+']').selectOption(chainNames.find(x=>x[0]===chain.id)[1])
  await modal.locator('[name=packRootScale]').fill('0.9')
  await modal.locator('[data-pack-mapping] details').nth(1).locator('summary').click()
  await modal.locator('[data-pack-mapping] details').first().locator('summary').click()
  await modal.screenshot({path:join(out,'mapping-'+width+'.png')})
  const response=tool=>page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool===tool)
  const result=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r.result}
  let pending=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();const prev=await result(pending)
  assert.equal(prev.retarget.method,'proportion-only-v1')
  assert.deepEqual(prev.rows.map(r=>r.tag),tags)
  assert.ok(prev.rows.find(r=>r.tag==='floor-pickup').warnings.includes('retargeted-ik-not-world-lock'))
  assert.equal((await inspect(target)).frames.length,1)
  await modal.locator('[data-pack-output] img').waitFor()
  await modal.locator('.primary').evaluate(el=>new Promise((res,rej)=>{const end=Date.now()+30000;const tick=()=>!el.disabled?res():Date.now()>end?rej(Error('preview never enabled')):setTimeout(tick,100);tick()}))
  await modal.screenshot({path:join(out,'preview-'+width+'.png')})
  // Any mapping edit invalidates preview, even before a server call.
  await modal.locator('[name=packRootScale]').fill('0.95')
  assert.ok(await modal.locator('.primary').isDisabled())
  await modal.locator('[name=packRootScale]').fill('0.9')
  pending=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();const reviewed=await result(pending)
  await modal.locator('.primary').evaluate(el=>new Promise((res,rej)=>{const end=Date.now()+30000;const tick=()=>!el.disabled?res():Date.now()>end?rej(Error('preview never enabled')):setTimeout(tick,100);tick()}))
  pending=response('timeline.apply_motion_pack');await modal.locator('.primary').click();const applied=await result(pending);await modal.waitFor({state:'hidden'})
  const actual=await inspect(target)
  assert.deepEqual(actual.frames[0],baseline.frames[0]);assert.deepEqual(actual.layers,baseline.layers);assert.deepEqual(actual.skeleton,baseline.skeleton);assert.deepEqual(await inspect(donorId),donor)
  assert.equal(hash(decode(Buffer.from(await getPng(target,0),'base64')).data),neutralHash)
  assert.deepEqual(applied.rows,reviewed.rows)
  const strip=bitmap(8*32,10*32)
  let edges=0,blank=0
  for(const [ri,row] of applied.rows.entries()){
   assert.deepEqual(actual.clips.find(c=>c.tag===row.tag).order,row.destinationOrder)
   for(const [ci,f] of row.frames.entries()){
    const im=decode(Buffer.from(await getPng(target,f.index),'base64')),source=decode(Buffer.from(await getPng(donorId,f.sourceIndex),'base64'))
    assert.equal(hash(im.data),f.rgbaSha256);blit(strip,source,ci*32,2*ri*32);blit(strip,im,ci*32,(2*ri+1)*32)
    const b=bounds(im);if(!b)blank++;else if(!b.x||!b.y||b.x+b.w===32||b.y+b.h===32)edges++
   }
  }
  const portable=await api('project.export_file',{assetIds:[target]})
  const opened=(await call('project.import_file',{data:portable.data})).id
  const round=(await call('asset.inspect',{projectId:opened,assetId:target})).asset
  assert.deepEqual(round.frames,actual.frames);assert.deepEqual(round.skeleton,actual.skeleton);assert.deepEqual(round.clips,actual.clips)
  const exports={}
  for(const engine of ['godot','phaser']){
   const packed=Buffer.from((await api('export.engine',{ids:[target],engine})).data,'base64'),files=unzipSync(packed)
   const atlas=decode(Buffer.from(files['atlas.png'])),cs=JSON.parse(Buffer.from(files['animations.json']))
   for(const clip of cs)for(const f of clip.frames)assert.deepEqual(region(atlas,...f.rect),decode(Buffer.from(await getPng(target,f.index),'base64')))
   exports[engine]={clips:cs.length,occurrences:cs.reduce((sum,c)=>sum+c.frames.length,0)}
   if(!az)await writeFile(join(out,engine+'.zip'),packed)
  }
  if(!az){await writeFile(join(out,'compact-editable.spriteforge'),Buffer.from(portable.data,'base64'));await writeFile(join(out,'donor-target-native.png'),png(strip))}
  assert.deepEqual(errors,[])
  proof.push({width,locale:az?'az':'en',canvas:32,rows:applied.rows.map(r=>({tag:r.tag,frames:r.frames.length,occurrences:r.destinationOrder.length,distinct:r.distinctRenders,warnings:r.warnings,maxContactError:r.maxContactError})),oldLayersExact:true,sourceExact:true,portableExact:true,edges,blank,neutralHash,export:exports})
  console.log('PASS',width,applied.frameCount,'new frames',edges,'edge contacts',blank,'blank')
 }finally{await page.close();await server.stop()}
}
await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
