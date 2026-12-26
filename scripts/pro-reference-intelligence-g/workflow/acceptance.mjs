import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { unzipSync } from 'fflate'
import { testServer } from '../../test-server.js'

const out=resolve(process.argv[2]??'output/reference-workflow-g')
await mkdir(out,{recursive:true})
const baseline=execFileSync('git',['show','dbb594f8d55fd10c7558fc0c36d8fc79e17e745c:public/reference-studio-panel.js'],{encoding:'utf8'})
const sha=b=>createHash('sha256').update(b).digest('hex')
// Synthetic diagnostic fixture, not a visual art or recognition benchmark.
// Deliberate disconnected same-RGB 2x2 plaque, to be removed from wood mask.
const src=new PNG({width:24,height:24}),wood=['#47302a','#825031','#be9359'],metal=['#33424e','#74848e','#cad3d2']
const pixel=(x,y,c)=>src.data.set(Buffer.from(c.slice(1)+'ff','hex'),(y*24+x)*4)
for(let y=4;y<14;y++)for(let x=4;x<14;x++)pixel(x,y,wood[Math.floor((y-4)/4)])
for(let y=5;y<11;y++)for(let x=14;x<20;x++)pixel(x,y,metal[Math.floor((y-5)/2)])
for(let y=18;y<20;y++)for(let x=17;x<19;x++)pixel(x,y,wood[0])
const fixture=PNG.sync.write(src)
await writeFile(join(out,'source.png'),fixture)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const proof=[]
try{
 for(const [width,locale] of [[1440,'en'],[390,'az']]){
  const server=await testServer()
  const page=await browser.newPage({viewport:{width,height:width===390?844:1050},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
   await page.route('**/reference-studio-panel.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:baseline}))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k)
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const btn=async(scope,k)=>scope.getByRole('button',{name:await t(k),exact:true})
   const fld=async(scope,k)=>scope.getByLabel(await t(k),{exact:true})
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async ev=>{const j=await(await ev).json();assert.ok(j.ok,j.error?.message);return j}
   const ready=()=>page.waitForFunction(()=>!document.querySelector('dialog[open] section')?.inert)
   const open=async()=>{const e=page.locator('#reference-studio-entry');if(!await e.isVisible())await page.locator('[data-do=toggleleft]').click();await e.click();return page.getByRole('dialog',{name:await t('Reference Studio'),exact:true})}
   const search=async d=>{await d.locator('[data-reference-all]').click();const s=d.getByRole('searchbox');await s.fill(await t('Saved material masks'));return d.locator('[data-reference-route]')}
   await (await btn(page,'Start here')).click();await (await btn(page,'Start a blank project')).click()
   const blank=page.getByRole('dialog',{name:await t('New project')})
   await blank.locator('[name=name]').fill('Reference G workflow '+locale)
   const created=pending('project.create');await (await btn(blank,'Create')).click();const projectId=(await done(created)).result.id
   await blank.waitFor({state:'hidden'})
   const imp=pending('image.import');await page.locator('#import').setInputFiles({name:'review-control.png',mimeType:'image/png',buffer:fixture})
   const imported=(await done(imp)).result,assetId=imported.assetId
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),assetId)
   const original=(await api('render.preview',{assetId})).result.data
   assert.deepEqual(PNG.sync.read(Buffer.from(original,'base64')).data,src.data)
   // Actual historical module and identical source state, not inferred clicks.
   let d=await open();assert.equal(await (await search(d)).count(),0)
   await page.screenshot({path:join(out,'baseline-search-'+locale+'.png')})
   await (await btn(d,'Close')).click()
   await page.unroute('**/reference-studio-panel.js');await page.reload()
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),assetId)
   d=await open()
   let result=await search(d);assert.equal(await result.count(),1)
   assert.equal(await result.getAttribute('data-reference-route'),'materialBrushStudio');assert.ok(await result.isEnabled())
   await page.screenshot({path:join(out,'improved-search-'+locale+'.png')})
   await d.locator('[data-reference-back]').click()
   await d.locator('[data-reference-stage=select]').click()
   const route=d.locator('[data-reference-route=materialBrushStudio]');assert.ok(await route.isEnabled());await route.click()
   const panel=page.getByRole('dialog',{name:await t('Material brush studio'),exact:true})
   await panel.waitFor();await ready()
   const maskName=await fld(panel,'Material mask name'),colors=panel.locator('textarea').first()
   const invoke=async(tool,label)=>{const p=pending(tool);await (await btn(panel,label)).click();const j=await done(p);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version>=v),j.version);await ready();return j}
   const before=await api('workspace.inspect')
   await (await fld(panel,'Use connected seed pixels')).uncheck()
   await colors.fill(wood.join(', '));await maskName.fill('Wood reviewed')
   const review=await invoke('material_masks.preview','Preview material mask')
   assert.equal(review.version,before.version);assert.equal(review.result.selectedPixels,104)
   await writeFile(join(out,'wood-candidate.png'),Buffer.from(review.result.mask,'base64'))
   const saved=await invoke('material_masks.save','Save reviewed mask')
   assert.equal(saved.version,before.version+1)
   const woodId=saved.result.maskId
   await (await fld(panel,'Saved material masks')).selectOption(woodId)
   await invoke('material_masks.activate','Activate mask selection')
   const detail=panel.locator('details').filter({hasText:await t('Refine or update saved mask')})
   await detail.locator('summary').click();await ready()
   const img=panel.getByAltText(await t('Named material mask delta overlay'),{exact:true})
   await img.waitFor();await img.scrollIntoViewIfNeeded()
   const box=await img.boundingBox()
   const points=[[17,18],[18,18],[18,19],[17,19]]
   const xy=([x,y])=>[box.x+(x+.5)*box.width/24,box.y+(y+.5)*box.height/24]
   const stroke=pending('selection.paint_mask')
   await page.mouse.move(...xy(points[0]));await page.mouse.down()
   for(const p of points.slice(1))await page.mouse.move(...xy(p))
   await page.mouse.up();await done(stroke);await ready()
   const update=await invoke('material_masks.update_preview','Preview saved mask update')
   assert.equal(update.result.removedPixels,4);assert.equal(update.result.addedPixels,0);assert.equal(update.result.retainedPixels,100)
   await page.screenshot({path:join(out,'correction-'+locale+'.png')})
   const applied=await invoke('material_masks.update_apply','Apply saved mask update');assert.equal(applied.version,update.version+1)
   // New independent mask, replace rather than intersect.
   await colors.fill(metal.join(', '));await maskName.fill('Metal reviewed')
   const metalReview=await invoke('material_masks.preview','Preview material mask');assert.equal(metalReview.result.selectedPixels,36)
   const metalSaved=await invoke('material_masks.save','Save reviewed mask')
   assert.equal(metalSaved.version,metalReview.version+1)
   const masks=(await api('material_masks.list',{assetId})).result.masks
   assert.deepEqual(masks.map(m=>[m.name,m.pixels]),[['Wood reviewed',100],['Metal reviewed',36]])
   assert.equal((await api('render.preview',{assetId})).result.data,original)
   await (await btn(panel,'Close')).click()
   // Native style review remains read-only; no inferred camera or light.
   d=await open();await d.locator('[data-reference-stage=review]').click();await d.locator('[data-reference-route=referenceStyleFit]').click()
   const fitPanel=page.getByRole('dialog',{name:await t('Inspect project style fit'),exact:true})
   const fp=pending('reference_style.fit');await (await btn(fitPanel,'Review project style fit')).click();const fit=await done(fp)
   assert.equal(fit.result.declarations.perspective.status,'unknown');assert.equal(fit.result.declarations.lighting.status,'unknown')
   assert.equal(fit.result.native.visiblePixels,140);assert.equal(fit.version,metalSaved.version)
   await fitPanel.locator('[data-fit-field=visibleColors]').waitFor()
   await page.screenshot({path:join(out,'fit-'+locale+'.png')});await (await btn(fitPanel,'Close')).click()
   // Export from UI, then reopen the editable archive and inspect exact raw masks.
   const download=async fn=>{const [d]=await Promise.all([page.waitForEvent('download'),fn()]);return readFile(await d.path())}
   d=await open();await d.locator('[data-reference-stage=export]').click()
   const archive=await download(()=>d.locator('[data-reference-route=saveProjectFile]').click())
   await writeFile(join(out,locale+'.spriteforge'),archive)
   d=await open();await d.locator('[data-reference-stage=export]').click();await d.locator('[data-reference-route=export]').click()
   const exp=page.getByRole('dialog');await exp.getByRole('heading',{name:await t('Export Center')}).waitFor()
   await exp.getByLabel(await t('Format')).selectOption('reusable')
   const pack=unzipSync(await download(()=>btn(exp,'Download').then(b=>b.click())))
   const native=PNG.sync.read(Buffer.from(pack['asset.png']));assert.deepEqual(native.data,src.data)
   const meta=JSON.parse(Buffer.from(pack['asset.json']));assert.equal(meta.sha256.rgba,sha(src.data))
   await writeFile(join(out,locale+'-native.png'),pack['asset.png'])
   await exp.waitFor({state:'hidden'})
   await page.locator('#project').click();await(await btn(page,'Open editable project')).click()
   const dialog=page.getByRole('dialog')
   await (await fld(dialog,'Spriteforge project file')).setInputFiles({name:locale+'.spriteforge',mimeType:'application/json',buffer:archive})
   const reopen=pending('project.import_file');await(await btn(dialog,'Open project')).click();const restored=await done(reopen)
   const reopenedId=restored.result.id;assert.notEqual(projectId,reopenedId)
   const reopened=await api('workspace.inspect',{projectId:reopenedId})
   const asset=reopened.result.assets.find(a=>a.id===assetId)
   assert.ok(asset)
   const check=(await api('material_masks.list',{projectId:reopenedId,assetId:asset.id})).result.masks
   assert.deepEqual(check,masks)
   assert.equal((await api('render.preview',{projectId:reopenedId,assetId:asset.id})).result.data,original)
   assert.equal(asset.layers.length,1)
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   proof.push({width,locale,sourcePixels:140,beforeSearch:0,afterSearch:1,initialCandidate:104,removed:4,retained:100,secondMask:36,sourceRGBA:sha(src.data),archiveReopened:true,masksExact:true,nativePNGExact:true,styleReviewReadOnly:true,unknownCameraAndLight:true,errors})
   console.log('PASS',locale,width)
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
