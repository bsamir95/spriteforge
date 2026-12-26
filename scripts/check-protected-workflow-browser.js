import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {performance} from 'node:perf_hooks'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {unzipSync} from 'fflate'
import {translations} from '../public/locales.js'
import {testServer} from './test-server.js'

// --compare serves the exact previous dialog to baseline browser pages,
// with the same engine, project and real UI actions as the current path.
const flags=new Set(process.argv.slice(2).filter(a=>a.startsWith('--')))
const out=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))??'output/protected-workflow')
await mkdir(out,{recursive:true})
const baseline=flags.has('--compare')?execFileSync('git',['show','8326359530e52f78eb350ca540b370030919037b:public/protected-regions-panel.js'],{encoding:'utf8'}):null
const phases=baseline?['before','after']:['after']
const source=await readFile(resolve('sample/reference-06-workflow/heldout-materials/apothecary-shelf-source.png'))
const png=PNG.sync.read(source),{width:w,height:h}=png
const hash=b=>createHash('sha256').update(b).digest('hex')
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
const report=[]
try {
 for(const [width,locale] of (flags.has('--mobile-only')?[[390,'az']]:[[1440,'en'],[390,'az']]))for(const phase of phases){
  const server=await testServer()
  const mobile=width===390,page=await browser.newPage({viewport:{width,height:844},hasTouch:mobile})
  page.setDefaultTimeout(20000)
  const errors=[],writes=[],actions=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().endsWith('/api/call')&&r.method()==='POST'){const tool=r.postDataJSON()?.tool;if(['protected_regions.save','selection.create_mask','material_ramp.apply','history.undo','history.redo'].includes(tool))writes.push(tool)}})
  const t=key=>locale==='en'?key:(translations[key]?.[0]??key)
  const btn=(key,scope=page)=>scope.getByRole('button',{name:t(key),exact:true})
  const d=key=>page.getByRole('dialog',{name:t(key),exact:true})
  const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const result=async pending=>{const r=await(await pending).json();assert.ok(r.ok,r.error?.message);return r}
  const projectCall=(projectId,tool,args={})=>result(page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
  const download=async trigger=>{const [dl]=await Promise.all([page.waitForEvent('download'),trigger()]);assert.equal(await dl.failure(),null);return readFile(await dl.path())}
  let touchedCanvas=false
  const click=async(locator,description,tracked=false)=>{
    // CDP's synthetic touch drag can leave subsequent synthetic taps
    // suppressed in Chromium; preserve the real touch drag and use
    // ordinary pointer clicks for subsequent narrow-layout navigation.
    if(mobile&&!touchedCanvas)await locator.tap();else await locator.click()
    if(tracked)actions.push(description)
  }
  const studio=async()=>{
   const entry=page.locator('#reference-studio-entry')
   if(mobile){
     if(!await page.locator('body').evaluate(n=>n.classList.contains('mobile-left')))await click(page.locator('[data-do=toggleleft]'),'Open asset panel')
    }else if(!await entry.isVisible())await click(page.locator('[data-do=toggleleft]'),'Open asset panel')
   await click(entry,'Reference Studio')
   const dialog=d('Reference Studio');await dialog.waitFor()
   return dialog
  }
  const route=async(dialog,key,stage)=>{
   const button=dialog.locator('[data-reference-route="'+key+'"]')
   if(!await button.isVisible())await click(dialog.locator('[data-reference-stage="'+stage+'"]'),stage)
   await click(button,key)
  }
  const ready=async()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
  const select=async(x0,y0,x1,y1)=>{
   await ready()
   const box=await page.locator('#canvas').boundingBox()
   assert.ok(box?.width>w&&box?.height>h)
   const at=(x,y)=>({x:box.x+(x+.5)*box.width/w,y:box.y+(y+.5)*box.height/h})
   const start=at(x0,y0),end=at(x1,y1),pending=wait('selection.create_mask')
   if(mobile){
    touchedCanvas=true
    const cdp=await page.context().newCDPSession(page)
    try {
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]})
     for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+(end.x-start.x)*i/8,y:start.y+(end.y-start.y)*i/8}]})
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }finally{await cdp.detach()}
   }else{
    await page.mouse.move(start.x,start.y);await page.mouse.down()
    await page.mouse.move(end.x,end.y,{steps:8});await page.mouse.up()
   }
   const response=await result(pending)
   await page.waitForFunction(version=>import('/app.js').then(a=>a.s.version===version),response.version)
   await ready()
   return response
  }
  try {
   if(phase==='before')await page.route('**/protected-regions-panel.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:baseline}))
   if(mobile)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url)
   await click(btn('Start here'),'Start here')
   await click(btn('Start a blank project'),'Blank project')
   const newProject=d('New project')
   await newProject.getByLabel(t('Project name')).fill('Protected workflow '+locale)
   let pending=wait('project.create')
   await click(btn('Create',newProject),'Create')
   const {result:{id:projectId}}=await result(pending)
   await newProject.waitFor({state:'hidden'})
   assert.equal((await projectCall(projectId,'workspace.inspect')).result.assets.length,0)
   // The source is already native pixel art. Normal PNG import preserves
   // its original canvas and colors; no preparation resampling/remapping.
   let pendingImport=wait('image.import')
   await page.locator('#import').setInputFiles({name:'Apothecary shelf.png',mimeType:'image/png',buffer:source})
   const {result:{assetId}}=await result(pendingImport)
   const call=(tool,args={})=>projectCall(projectId,tool,args)
   const original=(await call('render.preview',{assetId})).result.data
   assert.deepEqual(PNG.sync.read(Buffer.from(original,'base64')).data,png.data)
   // The user enters Protected areas before making a selection.
   await route(await studio(),'protectedRegions','select')
   let protection=d('Protected areas');await protection.waitFor()
   await protection.getByText(t('No protected areas saved yet.'),{exact:true}).waitFor()
   assert.equal(await btn('Save selection as protected',protection).isDisabled(),true)
   assert.equal(await protection.getByLabel(t('Protected area name')).isDisabled(),true)
   assert.ok(await protection.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   if(phase==='after'){
    assert.equal(await btn('Save selection as protected',protection).evaluate(el=>el.classList.contains('primary')),false)
    assert.ok((await btn('Select on canvas',protection).boundingBox()).height>=44)
   }
   await protection.screenshot({path:join(out,phase+'-'+locale+'-no-selection.png')})
   const versionBeforeSelect=(await call('workspace.inspect')).version
   const recoveryStart=performance.now()
   if(phase==='before'){
    await click(btn('Close',protection),'Close protected areas',true)
    await protection.waitFor({state:'hidden'})
    // Fastest ordinary toolbar path, not the longer Reference Studio menu.
    const selectionButton=page.locator('[data-do="tool:select"]')
    if(mobile&&await page.locator('body').evaluate(n=>n.classList.contains('mobile-left')))await click(page.locator('[data-do=toggleleft]'),'Close asset drawer',true)
    await click(selectionButton,'Select rectangle tool',true)
   }else{
    await click(btn('Select on canvas',protection),'Select on canvas',true)
    await protection.waitFor({state:'hidden'})
   }
   const recoveryMs=performance.now()-recoveryStart
   assert.equal((await call('workspace.inspect')).version,versionBeforeSelect,'navigation must not mutate project')
   await select(0,0,22,30)
   await route(await studio(),'protectedRegions','select')
   protection=d('Protected areas')
   await protection.getByLabel(t('Protected area name')).fill('Keep left bottle')
   pending=wait('protected_regions.save')
   await click(btn('Save selection as protected',protection),'Save protection')
   await result(pending)
   await protection.getByText(t('Protected area saved.'),{exact:true}).waitFor()
   assert.ok(await protection.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   const protectedInfo=(await call('protected_regions.list',{assetId})).result.regions
   assert.equal(protectedInfo.length,1)
   assert.equal(protectedInfo[0].pixels,23*31)
   assert.equal((await call('render.preview',{assetId})).result.data,original)
   await protection.screenshot({path:join(out,phase+'-'+locale+'-protected.png')})
   const versionBeforeNextSelection=(await call('workspace.inspect')).version
   if(phase==='before'){
    // Prior rectangle tool remains active, so this is one Close and drag.
    await click(btn('Close',protection),'Close after save')
    if(mobile&&await page.locator('body').evaluate(n=>n.classList.contains('mobile-left')))await click(page.locator('[data-do=toggleleft]'),'Close asset drawer')
   }else{
    await click(btn('Select another area on canvas',protection),'Select another area')
   }
   await protection.waitFor({state:'hidden'})
   assert.equal((await call('workspace.inspect')).version,versionBeforeNextSelection)
   // One selected area covers the entire sprite, so the same glass colors
   // are present both inside protection and outside. Verify both groups.
   await select(0,0,w-1,h-1)
   await route(await studio(),'materialRamp','edit')
   const tones=d('Material tones')
   const colors=['#31535a','#47777c','#70a2a0'], replacements=['#503854','#946b9b','#e8bdd9']
   for(const color of colors){
    const swatch=tones.locator('[data-source-swatch="'+color+'"]')
    await swatch.waitFor();await click(swatch,'Choose '+color)
   }
   for(const [i,name] of ['New shadow color','New midtone color','New highlight color'].entries())await tones.getByLabel(t(name)).fill(replacements[i])
   pending=wait('material_ramp.preview');await click(btn('Compare material tones',tones),'Compare tones')
   const {result:review}=await result(pending)
   assert.ok(review.metrics.changedPixels>0)
   assert.ok(review.metrics.protectedPixels>0)
   const revised=PNG.sync.read(Buffer.from(review.after,'base64')).data
   const exp=Buffer.from(png.data),from=colors.map(c=>Buffer.from(c.slice(1),'hex')),to=replacements.map(c=>Buffer.from(c.slice(1),'hex'))
   let protectedPixels=0,editedPixels=0
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4
    if(x<23&&y<31){protectedPixels++;continue}
    if(!png.data[i+3])continue
    const match=from.findIndex(c=>png.data.subarray(i,i+3).equals(c))
    if(match>=0){to[match].copy(exp,i);editedPixels++}
   }
   assert.deepEqual(revised,exp,'only declared material colors outside protected area change')
   assert.equal(editedPixels,review.metrics.changedPixels)
   assert.equal((await call('render.preview',{assetId})).result.data,original)
   await tones.screenshot({path:join(out,phase+'-'+locale+'-review.png')})
   pending=wait('material_ramp.apply');await click(btn('Save tones as editable copy',tones),'Save reviewed copy')
   const {result:{assetId:copyId}}=await result(pending)
   await tones.waitFor({state:'hidden'})
   assert.notEqual(assetId,copyId)
   assert.equal((await call('workspace.inspect')).result.assets.length,2)
   assert.equal((await call('render.preview',{assetId})).result.data,original)
   // Actual UI Undo removes one draft, Redo restores exact draft.
   pending=wait('history.undo');await click(page.locator('[data-do=undo]'),'Undo reviewed copy');await result(pending)
   assert.equal((await call('workspace.inspect')).result.assets.length,1)
   assert.equal((await call('render.preview',{assetId})).result.data,original)
   pending=wait('history.redo');await click(page.locator('[data-do=redo]'),'Redo reviewed copy');await result(pending)
   assert.equal((await call('workspace.inspect')).result.assets.length,2)
   assert.deepEqual(PNG.sync.read(Buffer.from((await call('render.preview',{assetId:copyId})).result.data,'base64')).data,revised)
   // Select the reviewed copy from the ordinary Asset Library before export.
   await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   if(!await page.locator('#reference-studio-entry').isVisible())await click(page.locator('[data-do=toggleleft]'),'Open asset panel')
   const assetButton=page.locator('[data-id="'+copyId+'"]')
   if(await assetButton.count())await click(assetButton,'Choose reviewed copy')
   else {
    const {result:{assets}}=await call('workspace.inspect')
    const reviewedAsset=assets.find(a=>a.id===copyId)
    await click(page.getByText(reviewedAsset.name,{exact:true}).first(),'Choose reviewed copy')
   }
   await route(await studio(),'export','export')
   const exporter=d('Export Center')
   await exporter.getByLabel(t('Format')).selectOption('reusable')
   const pack=unzipSync(await download(()=>click(btn('Download',exporter),'Export reviewed PNG+JSON')))
   assert.deepEqual(PNG.sync.read(Buffer.from(pack['asset.png'])).data,revised)
   const meta=JSON.parse(Buffer.from(pack['asset.json']))
   assert.equal(meta.sha256.rgba,hash(revised))
   await writeFile(join(out,phase+'-'+locale+'-asset.png'),pack['asset.png'])
   await writeFile(join(out,phase+'-'+locale+'-asset.json'),pack['asset.json'])
   await exporter.waitFor({state:'hidden'})
   const archive=await download(async()=>route(await studio(),'saveProjectFile','export'))
   const document=JSON.parse(archive)
   assert.equal(document.format,'spriteforge-project')
   assert.equal(Object.keys(document.project.assets).length,2)
   await click(page.locator('#project'),'Project menu')
   await click(btn('Open editable project'),'Open editable project')
   const opener=d('Open editable project')
   await opener.getByLabel(t('Spriteforge project file')).setInputFiles({name:'protection.spriteforge',mimeType:'application/json',buffer:archive})
   pending=wait('project.import_file');await click(btn('Open project',opener),'Open project')
   const {result:{id:reopenedId}}=await result(pending)
   await opener.waitFor({state:'hidden'})
   const reopened=await projectCall(reopenedId,'workspace.inspect')
   assert.equal(reopened.result.assets.length,2)
   for(const [name,rgba] of [['Apothecary shelf',png.data],['Apothecary shelf · material ramp',revised]]){
    const asset=reopened.result.assets.find(a=>a.name===name||name.endsWith('material ramp')&&a.name.includes('material ramp'))
    assert.ok(asset,name)
    const rendered=await projectCall(reopenedId,'render.preview',{assetId:asset.id})
    assert.deepEqual(PNG.sync.read(Buffer.from(rendered.result.data,'base64')).data,rgba)
    if(name==='Apothecary shelf')assert.equal((await projectCall(reopenedId,'protected_regions.list',{assetId:asset.id})).result.regions[0].pixels,protectedInfo[0].pixels)
   }
   assert.deepEqual(errors,[])
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   report.push({phase,width,locale,recoveryActions:actions,recoveryMs:Math.round(recoveryMs),protectedCanvasPixels:protectedPixels,protectedMatchingPixels:review.metrics.protectedPixels,editedPixels,rgbaSha256:hash(revised),sourceUnchanged:true,oneUndoRedo:true,exactPngJson:true,editableArchiveReopened:true,errors,writes,notes:'Scripted browser operations, not human timing. AZ390 uses real CDP touch drags, initial recovery taps, and pointer navigation after touch.'})
   console.log('PASS',phase,locale,width,actions.length,'recovery navigation clicks/taps; exact protected',review.metrics.protectedPixels,'changed',editedPixels)
  }catch(error){
   await page.screenshot({path:join(out,phase+'-'+locale+'-failure.png')}).catch(()=>{})
   console.error('Browser state',await page.evaluate(()=>({body:document.body.className,active:document.activeElement?.outerHTML?.slice(0,200),viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],library:getComputedStyle(document.querySelector('#library')).display})).catch(()=>null))
   throw error
  }finally{await page.close();await server.stop()}
 }
 if(baseline)for(const locale of new Set(report.map(r=>r.locale))){
  const before=report.find(r=>r.phase==='before'&&r.locale===locale),after=report.find(r=>r.phase==='after'&&r.locale===locale)
  assert.equal(before.rgbaSha256,after.rgbaSha256)
  assert.ok(after.recoveryActions.length<before.recoveryActions.length)
  assert.deepEqual(after.writes,before.writes)
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
