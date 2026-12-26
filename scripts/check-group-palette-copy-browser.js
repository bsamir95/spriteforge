import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join,basename} from 'node:path'
import {chromium} from 'playwright'
import {bitmap,blit,decode,png,set} from '../core/raster.js'
import {digest} from '../core/store.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/group-palette-copy')
await mkdir(out,{recursive:true})
const external=process.env.SPRITEFORGE_GROUP_COPY_FIXTURES
const files=external?['cottage','forge','oak','birch'].map(n=>join(external,n+'-64color.png')):
 ['sample/night-vegetation-variations/weeping-willow.png','sample/night-vegetation-variations/storm-snag.png','sample/night-vegetation-variations/lombardy-poplar.png','sample/release-06-winter-props/ridge-lodge.png']
const targetColors=external?32:16,originalFiles=await Promise.all(files.map(f=>readFile(f)))
const originals=originalFiles.map(b=>decode(b))
const native=data=>decode(Buffer.from(data,'base64'))
const palette=b=>new Set(Array.from({length:b.w*b.h},(_,i)=>b.data[i*4+3]?'#'+b.data.subarray(i*4,i*4+3).toString('hex'):null).filter(Boolean))
const alpha=b=>b.data.filter((_,i)=>i%4===3)
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const reports=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  page.setDefaultTimeout(25000)
  const errors=[],posted=[],previews=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().endsWith('/api/call')&&r.method()==='POST')posted.push(r.postDataJSON().tool)})
  page.on('response',async r=>{if(r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='pixel_refinement.palette_preview')previews.push(await r.json())})
  const t=key=>page.evaluate(async k=>(await import('/i18n.js')).t(k),key)
  const btn=async(key,scope=page)=>scope.getByRole('button',{name:await t(key),exact:true})
  const dialog=async key=>page.getByRole('dialog',{name:await t(key),exact:true})
  const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
  const poll=async(fn,args)=>{for(let i=0;i<150;i++){if(await page.evaluate(fn,args))return;await page.waitForTimeout(100)}throw Error('Editor did not synchronize')}
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url)
   await poll(async()=>!!(await import('/app.js')).s.p)
   await page.locator('#project').click();await(await btn('New project')).click()
   const creating=await dialog('New project')
   await creating.locator('[name=name]').fill('Group palette copy · '+(external?'prepared AI references':'native import controls'))
   const pending=wait('project.create');await(await btn('Create',creating)).click()
   const projectId=(await done(pending)).result.id;await creating.waitFor({state:'hidden'})
   const api=(tool,args={})=>done(page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
   // Actual local browser PNG imports through the app's input.
   await page.locator('#import').setInputFiles(files.map((f,i)=>({name:basename(f),mimeType:'image/png',buffer:originalFiles[i]})))
   await poll(async count=>(await import('/app.js')).s.p.assets.length===count,files.length)
   const imported=await api('workspace.inspect')
   const ids=files.map(f=>imported.result.assets.find(a=>a.name===basename(f,'.png')).id)
   for(let i=0;i<ids.length;i++)assert.deepEqual(native((await api('render.preview',{assetId:ids[i]})).result.data),originals[i])
   const active=page.locator('[data-id="'+ids[0]+'"]')
   if(!await active.isVisible())await page.locator('[data-do=toggleleft]').click()
   await active.click()
   const lib=page.locator('#reference-studio-entry')
   if(!await lib.isVisible())await page.locator('[data-do=toggleleft]').click()
   await lib.click()
   const studio=await dialog('Reference Studio')
   await studio.locator('[data-reference-stage="prepare"]').click()
   await studio.locator('[data-reference-route="adaptivePalette"]').click()
   const d=await dialog('Adaptive shared palette')
   await d.getByText(await t('Review with other sprites'),{exact:true}).click()
   for(const id of ids.slice(1))await d.locator('[data-companion-asset-id="'+id+'"]').check()
   const limit=d.getByLabel(await t('Maximum shared colors'),{exact:true})
   await limit.fill(String(targetColors))
   const groupButton=await btn('Save shared palette copies',d)
   assert.ok(!await groupButton.isVisible())
   await (await btn('Preview shared palette',d)).click()
   await groupButton.waitFor()
   assert.ok(await groupButton.isEnabled())
   assert.equal(previews.length,ids.length)
   const group=previews.find(p=>p.result.groupReview.activeAssetId===ids[0]).result,plan=group.groupCopyPlan
   assert.equal(plan.targets.length,ids.length)
   assert.equal(plan.mapping.length,group.metrics.changedSourceColors)
   assert.ok(previews.every(p=>p.result.groupCopyPlan.fingerprint===plan.fingerprint))
   assert.ok(group.metrics.changedSourceColors>16)
   assert.equal(await d.locator('[data-group-palette-asset] img').count(),2*(ids.length-1))
   await d.locator('[data-group-palette-asset]').first().scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'preview-'+width+'.png')})
   assert.equal((await api('workspace.inspect')).version,imported.version)
   // Any setting invalidates old group save and all companion previews.
   await limit.fill(String(targetColors+1));assert.ok(!await groupButton.isVisible())
   await limit.fill(String(targetColors))
   previews.length=0
   await(await btn('Preview shared palette',d)).click()
   await groupButton.waitFor()
   assert.equal(previews.length,ids.length)
   await groupButton.scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'save-ready-'+width+'.png')})
   const writing=wait('workflow.batch')
   await groupButton.click()
   const saved=await done(writing);await d.waitFor({state:'hidden'})
   assert.equal(saved.version,imported.version+1)
   const copyIds=saved.result.steps.filter(s=>s.tool==='asset.duplicate').map(s=>s.assetId)
   assert.equal(copyIds.length,ids.length)
   const after=await api('workspace.inspect')
   assert.deepEqual(after.result.style,imported.result.style)
   for(const original of imported.result.assets)assert.deepEqual(after.result.assets.find(a=>a.id===original.id),original)
   const union=new Set(),outputs=[]
   for(const [i,id] of ids.entries()){
    const index=plan.targets.findIndex(r=>r.assetId===id),copyId=copyIds[index],row=plan.targets[index]
    const p=previews.find(p=>p.result.groupReview.activeAssetId===id).result
    const output=native((await api('render.preview',{assetId:copyId})).result.data)
    assert.equal(digest(output.data),row.afterRgbaSha256)
    assert.deepEqual(output,native(p.data))
    assert.deepEqual(alpha(output),alpha(originals[i]))
    assert.deepEqual(native((await api('render.preview',{assetId:id})).result.data),originals[i])
    const copy=after.result.assets.find(a=>a.id===copyId)
    assert.equal(copy.layers.length,1);assert.deepEqual(copy.references,[id])
    for(const c of palette(output))union.add(c)
    outputs.push(output)
   }
   assert.equal(union.size,targetColors)
   await poll(async v=>(await import('/app.js')).s.version===v,saved.version)
   const undo=wait('history.undo');await page.locator('[data-do=undo]').click();const undone=await done(undo)
   assert.deepEqual((await api('workspace.inspect')).result.assets,imported.result.assets)
   await poll(async v=>(await import('/app.js')).s.version===v,undone.version)
   const redo=wait('history.redo');await page.locator('[data-do=redo]').click();await done(redo)
   for(let i=0;i<copyIds.length;i++){
    const row=plan.targets[i];assert.equal(digest(native((await api('render.preview',{assetId:copyIds[i]})).result.data).data),row.afterRgbaSha256)
   }
   const archive=(await api('project.export_file')).result.data
   const reopened=await done(page.request.post(server.url+'/api/call',{data:{tool:'project.import_file',args:{data:archive}}}))
   const reopenedProject=reopened.result.id
   for(let i=0;i<copyIds.length;i++)assert.equal(digest(native((await done(page.request.post(server.url+'/api/call',{data:{tool:'render.preview',args:{projectId:reopenedProject,assetId:copyIds[i]}}}))).result.data).data),plan.targets[i].afterRgbaSha256)
   assert.equal(posted.filter(x=>x==='workflow.batch').length,1)
   assert.deepEqual(errors,[])
   if(width===1440){
    const w=originals.reduce((sum,b)=>sum+b.w+8,8),h=Math.max(...originals.map(b=>b.h))*2+24,board=bitmap(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)set(board,x,y,[203,200,182,255])
    let x=8
    for(let i=0;i<originals.length;i++){blit(board,originals[i],x,8);blit(board,outputs[i],x,16+Math.max(...originals.map(b=>b.h)));x+=originals[i].w+8}
    await writeFile(join(out,'native-before-after.png'),png(board))
   }
   reports.push({width,locale:az?'az':'en',inputType:external?'GPT reference prepared candidate PNGs':'original native flat PNG imports',
     originals:files.map((f,i)=>({file:basename(f),size:[originals[i].w,originals[i].h],sourceSha256:digest(originalFiles[i]),sourceColors:palette(originals[i]).size})),
     unionBefore:new Set(originals.flatMap(b=>[...palette(b)])).size,unionAfter:union.size,metrics:group.metrics,perAsset:group.groupReview.assets,
     sharedPalette:group.palette,completeMapping:plan.mapping.length,mappingSha256:digest(JSON.stringify(plan.mapping)),previewNativeExact:true,sourceProfileExact:true,allOriginalAssetsExact:true,oneUndoRedo:true,portableCopyExact:true,noPageErrors:true})
   console.log('PASS',width,az?'AZ':'EN',ids.length,'flat raster imports',group.metrics.sourceColors,'→',union.size,'one atomic copy/undo/redo')
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'browser-report.json'),JSON.stringify(reports,null,2)+'\n')
}finally{await browser.close()}
