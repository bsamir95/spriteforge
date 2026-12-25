// Native actual human workflow: scoped FK copy+reset, selected-frame local prop
// drawing copy, old timeline/other frames and portable roundtrip preserved.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {testServer} from '../../scripts/test-server.js'
import {decode,bitmap,blit,png} from '../../core/raster.js'
const input=process.argv[2]??'output/human-hybrid/input/human-right/editable.spriteforge'
const out=process.argv[3]??'output/human-hybrid/scoped-browser'
const bytes=await readFile(input),hash=b=>createHash('sha256').update(b).digest('hex')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const proof=[]
try{for(const width of [1440,390]){
 const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
 try{
  const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  const pid=(await call('project.import_file',{data:bytes.toString('base64')})).id
  const api=(tool,args={})=>call(tool,{projectId:pid,...args})
  const originalId='77ebc419-f80',inspect=async assetId=>(await api('asset.inspect',{assetId})).asset
  const original=await inspect(originalId),target=(await api('asset.duplicate',{assetId:originalId,name:'Native manual edit practice'})).assetId
  const donor=(await api('asset.duplicate',{assetId:originalId,name:'Native source with manual crate edit'})).assetId
  const crate=(await inspect(donor)).layers.find(l=>l.name==='Wooden floor crate')
  assert.ok(crate)
  const im=decode(Buffer.from((await api('render.preview',{assetId:donor,layerId:crate.id,frame:24})).data,'base64'))
  const colors=new Map(),positions=[]
  for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){const ix=4*(y*im.w+x);if(im.data[ix+3]===255){const h='#'+im.data.subarray(ix,ix+3).toString('hex');colors.set(h,(colors.get(h)??0)+1);positions.push({x,y,h})}}
  assert.ok(colors.size>1)
  const ink=[...colors].sort((a,b)=>b[1]-a[1])[0][0],pixel=positions.find(p=>p.h!==ink)
  const renderedBefore=hash(im.data)
  await api('draw.set_pixel',{assetId:donor,layerId:crate.id,frame:24,x:pixel.x,y:pixel.y,color:ink})
  const donorBefore=await inspect(donor);assert.ok(donorBefore.frames[24].overrides[crate.id].cel)
  assert.notEqual(renderedBefore,hash(decode(Buffer.from((await api('render.preview',{assetId:donor,frame:24,layerId:crate.id})).data,'base64')).data))
  const before=await inspect(target)
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  await page.goto(server.url+'/?project='+pid+'&asset='+target)
  await page.locator('#project').waitFor()
  await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[pid,target])
  await page.locator('[data-do=animation]').first().click()
  const modal=page.getByRole('dialog')
  const selectFrames=async arr=>{
    const clear=page.locator('[data-do=clearFrameSelection]').first();if(await clear.isVisible())await clear.click()
    const mode=page.locator('[data-do=frameSelectionMode]').first();if(await mode.getAttribute('aria-pressed')!=='true')await mode.click()
    for(const f of arr)await page.locator('[data-do="frame:'+f+'"]').click()
    assert.equal(await page.locator('.frames button[aria-pressed=true]').count(),arr.length)
  }
  const response=tool=>page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool===tool)
  const result=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r.result}
  const bone='near-forearm',boneIndex=before.skeleton.bones.findIndex(b=>b.id===bone),selected=[86,87]
  async function scope(op){
   await page.locator('[data-do=editSelected]').first().click();await modal.waitFor()
   await modal.locator('[name=operation]').selectOption(op)
   await modal.locator('[name=scopeEnabled]').check()
   await modal.locator('[name=scopeBone'+boneIndex+']').check()
   await modal.locator('[name=scopeX]').uncheck();await modal.locator('[name=scopeY]').uncheck()
  }
  await selectFrames(selected);await scope('apply-pose')
  await modal.locator('[name=source]').fill('86')
  await modal.screenshot({path:join(out,'scoped-pose-'+width+'.png')})
  let pending=response('timeline.selection');await modal.locator('.primary').click();const copied=await result(pending);await modal.waitFor({state:'hidden'})
  const afterCopy=await inspect(target)
  for(const index of selected){const expected=structuredClone(before.frames[index]);expected.bonePose[bone].degrees=before.frames[85].bonePose[bone].degrees;assert.deepEqual(afterCopy.frames[index],expected)}
  for(let i=0;i<before.frames.length;i++)if(!selected.includes(i))assert.deepEqual(afterCopy.frames[i],before.frames[i])
  assert.deepEqual(afterCopy.layers,before.layers);assert.deepEqual(afterCopy.clips,before.clips)
  await scope('reset-pose')
  pending=response('timeline.selection');await modal.locator('.primary').click();const reset=await result(pending);await modal.waitFor({state:'hidden'})
  const afterReset=await inspect(target)
  for(const index of selected){const expected=structuredClone(afterCopy.frames[index]);delete expected.bonePose[bone].degrees;assert.deepEqual(afterReset.frames[index],expected)}
  assert.deepEqual(afterReset.layers,before.layers);assert.deepEqual(afterReset.clips,before.clips)
  // Copy one already-authored crate cel into two selected target frames (an
  // explicit overwrite). All target-specific offsets, masks, pose are retained.
  await selectFrames([24,25])
  await page.locator('#dock [data-do=rigMenu]').click();await page.locator('[data-do=frameAppearance]').last().click();await modal.waitFor()
  await modal.locator('[name=sourceAssetId]').selectOption(donor)
  await modal.locator('[name=sourceFrame]').fill('25')
  const dest=afterReset.layers.find(l=>l.name===crate.name)
  await modal.locator('[data-appearance-target]').selectOption(dest.id)
  await modal.locator('[data-appearance-source]').selectOption(crate.id)
  // Without explicit replace, the selected native painted cels are protected.
  pending=response('character.swap_attachment');await modal.locator('.primary').click();const refused=await(await pending).json();assert.equal(refused.ok,false)
  assert.deepEqual((await inspect(target)).frames[24],afterReset.frames[24])
  await modal.locator('[name=replaceCels]').check()
  await modal.screenshot({path:join(out,'scoped-artwork-'+width+'.png')})
  pending=response('character.swap_attachment');await modal.locator('.primary').click();const changed=await result(pending);await modal.waitFor({state:'hidden'})
  const final=await inspect(target)
  for(let i=0;i<before.frames.length;i++){
   const expected=structuredClone(afterReset.frames[i]);if([24,25].includes(i)){delete expected.overrides[dest.id].celLink;expected.overrides[dest.id].cel=true}
   assert.deepEqual(final.frames[i],expected)
  }
  assert.deepEqual(final.layers,afterReset.layers);assert.deepEqual(final.skeleton,afterReset.skeleton);assert.deepEqual(final.clips,afterReset.clips)
  assert.deepEqual(await inspect(originalId),original);assert.deepEqual(await inspect(donor),donorBefore)
  const portable=await api('project.export_file',{assetIds:[target]})
  const file=JSON.parse(Buffer.from(portable.data,'base64').toString('utf8'))
  const rawTarget=file.project.assets[target],rawDonor=file.project.assets[donor]
  for(const index of [24,25])assert.equal(rawTarget.frames[index].overrides[dest.id].pixels,rawDonor.frames[24].overrides[crate.id].pixels)
  const reopened=(await call('project.import_file',{data:portable.data})).id
  const round=(await call('asset.inspect',{projectId:reopened,assetId:target})).asset
  assert.deepEqual(round.frames,final.frames);assert.deepEqual(round.clips,final.clips);assert.deepEqual(round.skeleton,final.skeleton)
  assert.deepEqual(errors,[])
  const proofs={width,locale:az?'az':'en',copied:copied.indices,reset:reset.indices,artworkFrames:changed.changedFrames,unchangedFrames:before.frames.length-4,baseArtExact:true,originalExact:true,sourceExact:true,portableExact:true,explicitOverwriteGate:true,poseMutationCalls:2,artworkMutationCalls:1}
  proof.push(proofs)
  if(!az){
   await writeFile(join(out,'edited-human.spriteforge'),Buffer.from(portable.data,'base64'))
   const strip=bitmap(32*4,64)
   for(const [col,index] of [86,87,24,25].entries())for(const [row,id] of [originalId,target].entries()){
    const data=(await api('render.preview',{assetId:id,frame:index})).data;blit(strip,decode(Buffer.from(data,'base64')),col*32,row*32)
   }
   await writeFile(join(out,'native-before-after.png'),png(strip))
  }
  console.log('PASS',width,JSON.stringify(proofs))
 }finally{await page.close();await server.stop()}
}
await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
