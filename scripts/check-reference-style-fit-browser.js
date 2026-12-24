import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {decode,bounds} from '../core/raster.js'
import {testServer} from './test-server.js'
const out=resolve(process.argv[2]??'output/reference-style-fit-browser');await mkdir(out,{recursive:true})
const root='sample/reference-to-game-holdouts'
const sources=JSON.parse(await readFile(join(root,'sources.json'),'utf8'))
const fixtureNames=['tree.png','complex-fountain.png','crawl-tree.png']
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const change=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).change(tool,args),[tool,args])
   const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k)
   const pending=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async promise=>{const r=await(await promise).json();assert.ok(r.ok,r.error?.message);return r}
   // Existing real procedural animated actor, used only as one fixed frame for scale.
   const actor=await change('generator.create_character',{name:'Actor scale comparison',motion:'modular-study',facing:'right'})
   const actorId=actor.assetId;assert.ok(actor.asset.frames.length>1)
   const actorImage=decode(Buffer.from((await api('render.preview',{assetId:actorId,frame:1})).result.data,'base64'))
   const actorBounds=bounds(actorImage)
   for(const filename of fixtureNames){
    const bytes=await readFile(join(root,filename)),raw=decode(bytes),meta=sources.find(m=>m.inputPath===filename)
    assert.ok(meta,filename)
    const imp=pending('image.import')
    await page.locator('#import').setInputFiles({name:filename,mimeType:'image/png',buffer:bytes})
    const imported=await done(imp),id=imported.result.assetId
    await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&a.s.p.assets.some(a=>a.id===id)),id)
    const before=await api('workspace.inspect'),renderBefore=(await api('render.preview',{assetId:id})).result.data
    const entry=page.locator('#reference-studio-entry');if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
    await entry.click();await showReferenceStudioAll(page);await page.getByRole('dialog',{name:await t('Reference Studio'),exact:true}).getByRole('button',{name:await t('Inspect project style fit'),exact:true}).click()
    const panel=page.getByRole('dialog',{name:await t('Inspect project style fit'),exact:true})
    const perspective=panel.getByLabel(await t('Declared source perspective (optional)'),{exact:true})
    const light=panel.getByLabel(await t('Declared source lighting (optional)'),{exact:true})
    assert.equal(await perspective.inputValue(),'');assert.equal(await light.inputValue(),'')
    await panel.getByLabel(await t('Compare scale against asset'),{exact:true}).selectOption(actorId)
    await panel.getByLabel(await t('Comparison frame index'),{exact:true}).fill('1')
    const fit=pending('reference_style.fit');await panel.getByRole('button',{name:await t('Review project style fit'),exact:true}).click()
    const initial=await done(fit),r=initial.result
    assert.equal(initial.version,before.version);assert.equal(r.status,'human-visual-review-required')
    assert.equal(r.declarations.perspective.status,'unknown');assert.equal(r.declarations.lighting.status,'unknown')
    assert.equal(r.recorded.evidence,'metadata-only')
    assert.equal(r.native.visibleColors,meta.visibleRGB)
    assert.equal(r.native.partialAlphaPixels,meta.partialAlpha)
    assert.deepEqual(r.native.bounds,bounds(raw));assert.deepEqual(r.scale.reference.bounds,actorBounds);assert.equal(r.scale.reference.frame,1)
    assert.equal(r.palette.insidePixels+r.palette.outsidePixels,r.native.visiblePixels)
    assert.equal(r.palette.distance.status,'measured')
    await panel.locator('[data-fit-field=visibleColors]').waitFor()
    assert.equal(await panel.locator('[data-fit-field=visibleColors]').innerText(),String(meta.visibleRGB))
    assert.equal(await panel.locator('[data-fit-field=sourcePerspective]').innerText(),await t('Unknown (not observed)'))
    assert.equal(await panel.locator('[data-fit-field=sourceLighting]').innerText(),await t('Unknown (not observed)'))
    const im=panel.getByAltText(await t('Source artwork at native scale'),{exact:true})
    await page.waitForFunction(el=>el.complete&&el.naturalWidth>0,await im.elementHandle())
    assert.equal(await panel.getByLabel(await t('Pixel comparison zoom'),{exact:true}).inputValue(),'1')
    assert.equal(await im.evaluate(el=>el.getBoundingClientRect().width),raw.w)
    await panel.locator('.refinement-pictures').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,filename.replace('.png','')+'-'+width+'-native.png')})
    await panel.locator('[data-fit-field=visibleColors]').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,filename.replace('.png','')+'-'+width+'-metrics.png')})
    // A negative control mismatches the chosen perspective; agreement with
    // user-declared target light still does not imply actual observed light.
    if(filename==='complex-fountain.png'){
     await perspective.fill('Side view');await light.fill(r.project.lighting)
     assert.equal(await panel.locator('[data-fit-field=status]').count(),0)
     const req=pending('reference_style.fit');await panel.getByRole('button',{name:await t('Review project style fit'),exact:true}).click()
     const declared=await done(req)
     assert.equal(declared.result.declarations.perspective.status,'mismatch')
     assert.equal(declared.result.declarations.lighting.status,'match')
     await panel.locator('[data-fit-warning=perspective-mismatch]').waitFor()
     await panel.locator('[data-fit-field=perspectiveStatus]').scrollIntoViewIfNeeded();await page.screenshot({path:join(out,'twemoji-'+width+'-declarations.png')})
    }
    const current=await api('workspace.inspect');assert.equal(current.version,before.version)
    assert.equal((await api('render.preview',{assetId:id})).result.data,renderBefore)
    // Imported composite canonicalizes hidden RGB at alpha zero. Visible RGBA must still match the input.
    const rendered=decode(Buffer.from(renderBefore,'base64'));for(let i=0;i<raw.data.length;i+=4){assert.equal(rendered.data[i+3],raw.data[i+3]);if(raw.data[i+3])assert.ok(rendered.data.subarray(i,i+4).equals(raw.data.subarray(i,i+4)),filename+' visible RGBA changed')}
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'dialog overflow')
    await panel.getByRole('button',{name:await t('Close'),exact:true}).click()
    report.push({width,locale:az?'az':'en',filename,counts:r.native,palette:r.palette,actorFrame:r.scale.reference.frame,ratio:r.scale.reference.ratio,
     gridStatus:r.grid.status,unknownIsDefault:true,noWrites:true,sourceUnchanged:true,native1x:true})
   }
   assert.deepEqual(errors,[])
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: actual external tree, Twemoji negative and Crawl high-tone style evidence with fixed actor pose EN1440/AZ390.')
}finally{await browser.close()}
