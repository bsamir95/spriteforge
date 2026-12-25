import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { unzipSync } from 'fflate'
import { translations } from '../public/locales.js'
import { testServer } from './test-server.js'

const out=resolve(process.argv[2]??'output/reference-quick-start')
await mkdir(out,{recursive:true})
const sourcePath=resolve('sample/reference-06-readiness/material-segmentation/driftwood-source.png')
const fixture=await readFile(sourcePath)
const dimensions=PNG.sync.read(fixture)
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const browser=await chromium.launch({
  executablePath:process.env.SPRITEFORGE_CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,
  args:['--no-sandbox'],
})
const proof=[]
try{
  for (const [width, locale] of [[1440,'en'],[390,'az']]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:width===390})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(15000)
    const t=key=>locale==='en'?key:(translations[key]?.[0]??key)
    const dialog=page.getByRole('dialog')
    const btn=(key,scope=dialog)=>scope.getByRole('button',{name:t(key),exact:true})
    const call=async(tool,args={})=>{
      const json=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
      assert.ok(json.ok,json.error?.message);return json
    }
    const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
    const response=async pending=>{const r=await(await pending).json();assert.ok(r.ok,r.error?.message);return r}
    const clickDownload=async trigger=>{
      const [download]=await Promise.all([page.waitForEvent('download'),trigger()])
      return readFile(await download.path())
    }
    const showGuide=async()=>{await btn('Help',page).click();await dialog.getByRole('heading',{name:t('Quick start')}).waitFor()}
    const noOverflow=async()=> assert.ok(await dialog.evaluate(el=> el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('.guide-paths,.guide-selected,.guide-content')].every(p=>p.scrollWidth<=p.clientWidth+1)))
    const assertPath=async()=>assert.equal(await dialog.locator('[data-guide-path=reference]').getAttribute('aria-pressed'),'true')
    const guideBtn=key=>dialog.locator('.guide-step-actions [data-guide-open="'+key+'"]')
    const inspect=projectId=>call('workspace.inspect',{projectId})
    try{
      if(locale==='az')await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
      await page.goto(server.url)
      const sample=await inspect('woodland')
      await showGuide()
      await dialog.locator('[data-guide-path=reference]').click()
      await assertPath()
      assert.equal(await dialog.locator('.guide-steps>li').count(),3)
      assert.equal(await guideBtn('export').count(),0,'sample asset must not become reference export target')
      assert.equal(await guideBtn('referenceSelect').count(),0)
      await noOverflow()
      if(locale==='az'){
        assert.ok(await dialog.locator('#guide-path-title').evaluate(el=>{
          const box=el.getBoundingClientRect(),modal=el.closest('dialog').getBoundingClientRect()
          return box.top>=modal.top&&box.bottom<=modal.bottom
        }), 'activating a workflow on mobile should reveal its instructions')
        assert.ok((await dialog.locator('#guide-path-title').textContent()).includes('Referans spriti'))
        assert.ok(!(await dialog.locator('.guide-steps').innerText()).includes('Choose a PNG or JPEG'))
      }
      await dialog.screenshot({path:join(out,locale+'-guide-first.png')})
      await btn('Close').click()
      await btn('Start here',page.locator('#first-use')).click()
      await btn('Start a blank project').click()
      await dialog.getByLabel(t('Project name')).fill('QStart '+locale)
      const newProject=wait('project.create')
      await btn('Create').click()
      const created=(await response(newProject)).result
      await dialog.waitFor({state:'hidden'})
      assert.equal((await inspect(created.id)).result.assets.length,0)
      await showGuide();await assertPath()
      assert.equal(await guideBtn('export').count(),0)
      await guideBtn('referenceImport').click()
      await dialog.getByRole('heading',{name:t('Prepare reference image')}).waitFor()
      await dialog.locator('input[type=file]').setInputFiles({name:'driftwood-source.png',mimeType:'image/png',buffer:fixture})
      await dialog.locator('[name=name]').fill('First-use driftwood')
      for(const [key,value] of [['width',dimensions.width],['height',dimensions.height],['padding',0]])await dialog.locator('[name='+key+']').fill(String(value))
      assert.ok(await btn('Save editable sprite').isDisabled())
      let pending=wait('reference.prepare_preview')
      await btn('Preview').click();const prepared=(await response(pending)).result
      await btn('Save editable sprite').waitFor()
      await dialog.screenshot({path:join(out,locale+'-prepared.png')})
      pending=wait('reference.prepare_asset')
      await btn('Save editable sprite').click()
      const assetId=(await response(pending)).result.assetId
      await dialog.waitFor({state:'hidden'})
      const initial=(await call('render.preview',{projectId:created.id,assetId})).result.data
      assert.equal(initial,prepared.data,'initial saved pixels must equal approved preview')
      await showGuide();await assertPath();await noOverflow()
      assert.equal(await guideBtn('materialRamp').count(),0)
      assert.equal(await guideBtn('referenceSelect').count(),1)
      assert.equal(await guideBtn('export').getAttribute('data-guide-asset'),assetId)
      assert.match(await dialog.locator('#guide-reference-target').textContent(),/First-use driftwood/)
      await guideBtn('referenceSelect').click()
      const canvas=page.locator('#canvas'), box=await canvas.boundingBox()
      assert.ok(box&&box.width>dimensions.width&&box.height>dimensions.height)
      pending=wait('selection.create_mask')
      await page.mouse.move(box.x+box.width*.5/dimensions.width,box.y+box.height*.5/dimensions.height)
      await page.mouse.down()
      await page.mouse.move(box.x+box.width*(dimensions.width-.5)/dimensions.width,box.y+box.height*(dimensions.height-.5)/dimensions.height,{steps:12})
      await page.mouse.up();await response(pending)
      await showGuide();await assertPath()
      assert.ok(await guideBtn('materialRamp').isVisible());await noOverflow()
      await guideBtn('materialRamp').scrollIntoViewIfNeeded()
      await dialog.screenshot({path:join(out,locale+'-selection-guide.png')})
      await guideBtn('materialRamp').click()
      const tones=page.getByRole('dialog',{name:t('Material tones')})
      const swatches=tones.getByRole('region',{name:t('Colors in selection')}).locator('[data-source-swatch]')
      await swatches.first().waitFor()
      const colors=await swatches.evaluateAll(nodes=>nodes.map(n=>n.dataset.sourceSwatch))
      assert.ok(colors.length>=3)
      const luma=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0)
      colors.sort((a,b)=>luma(a)-luma(b))
      const chosen=[colors[0],colors[Math.floor(colors.length/2)],colors.at(-1)]
      for(const color of chosen)await swatches.filter({hasText:color}).click()
      pending=wait('material_ramp.preview')
      await btn('Compare material tones',tones).click()
      const reviewed=(await response(pending)).result
      await btn('Save tones as editable copy',tones).waitFor()
      await tones.screenshot({path:join(out,locale+'-material-comparison.png')})
      const beforeApply=await inspect(created.id)
      pending=wait('material_ramp.apply')
      await btn('Save tones as editable copy',tones).click()
      const applied=await response(pending),copyId=applied.result.assetId
      await tones.waitFor({state:'hidden'})
      assert.notEqual(copyId,assetId)
      assert.equal(applied.version,beforeApply.version+1)
      assert.equal((await call('render.preview',{projectId:created.id,assetId})).result.data,initial,'original must remain unchanged')
      const revised=PNG.sync.read(Buffer.from(reviewed.after,'base64'))
      assert.notDeepEqual(revised.data,PNG.sync.read(Buffer.from(initial,'base64')).data,'a visible edit must occur')
      // A user may organize the reviewed copy as a prop. Actual provenance,
      // not the mutable Library category, must keep the guide available.
      if(!await page.locator('[data-do=properties]').isVisible())await page.locator('[data-do=toggleright]').click()
      await page.locator('[data-do=properties]').click()
      await page.locator('[data-do=metadata]').click()
      await dialog.getByRole('heading',{name:t('Asset properties')}).waitFor()
      await dialog.getByLabel(t('Category'),{exact:true}).fill('Props')
      pending=wait('asset.update')
      await btn('Save').click();await response(pending);await dialog.waitFor({state:'hidden'})
      if(width===390&&await page.locator('[data-do=properties]').isVisible())await page.locator('[data-do=toggleright]').click()
      assert.equal((await inspect(created.id)).result.assets.find(a=>a.id===copyId).category,'Props')
      await showGuide();await assertPath()
      assert.equal(await guideBtn('export').getAttribute('data-guide-asset'),copyId,'reviewed copy should be active export target')
      const archive=await clickDownload(()=>guideBtn('saveProjectFile').click())
      const document=JSON.parse(archive)
      assert.equal(document.format,'spriteforge-project')
      assert.equal(Object.keys(document.project.assets).length,2,'both original and edited copy in archive')
      assert.ok(Object.values(document.project.assets).every(a=>a.layers?.length>=1))
      await showGuide();await assertPath()
      await guideBtn('export').click()
      await dialog.getByRole('heading',{name:t('Export Center')}).waitFor()
      await dialog.getByLabel(t('Format')).selectOption('reusable')
      await dialog.screenshot({path:join(out,locale+'-export.png')})
      const pack=unzipSync(await clickDownload(()=>btn('Download').click()))
      const output=PNG.sync.read(Buffer.from(pack['asset.png']))
      const meta=JSON.parse(Buffer.from(pack['asset.json']))
      assert.deepEqual(output.data,revised.data,'PNG export must match approved copy')
      assert.equal(meta.sha256.rgba,hash(output.data))
      assert.equal(meta.sha256.png,hash(pack['asset.png']))
      assert.deepEqual([meta.width,meta.height],[dimensions.width,dimensions.height])
      assert.equal(meta.frame,0)
      assert.equal(meta.coordinateSpace,'top-left-canvas-pixels')
      await dialog.waitFor({state:'hidden'})
      // Reopen through the ordinary UI, not via direct writes to the API.
      await page.locator('#project').click()
      await btn('Open editable project',page).click()
      await dialog.getByLabel(t('Spriteforge project file')).setInputFiles({name:'first-use.spriteforge',mimeType:'application/json',buffer:archive})
      pending=wait('project.import_file')
      await btn('Open project').click()
      const reopened=(await response(pending)).result
      await dialog.waitFor({state:'hidden'})
      assert.notEqual(reopened.id,created.id)
      const assets=(await inspect(reopened.id)).result.assets
      assert.equal(assets.length,2)
      const old=assets.find(a=>a.name==='First-use driftwood'),copy=assets.find(a=>a.name.includes('material ramp'))
      assert.ok(old&&copy)
      assert.equal((await call('render.preview',{projectId:reopened.id,assetId:old.id})).result.data,initial)
      assert.deepEqual(PNG.sync.read(Buffer.from((await call('render.preview',{projectId:reopened.id,assetId:copy.id})).result.data,'base64')).data,revised.data)
      assert.equal((await inspect('woodland')).version,sample.version,'sample project unchanged')
      assert.deepEqual(errors,[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      proof.push({width,locale,sourceDimensions:[dimensions.width,dimensions.height],selectedColors:chosen,sourceUnchanged:true,reviewedCopy:true,
        nativeOutputPixelSha256:meta.sha256.rgba,exportPNGAndJSON:true,editableArchiveReopened:true,reclassifiedCopyExportable:true,sampleUnchanged:true,jsErrors:errors,notes:'Automated Playwright UI run, not an independent human usability study.'})
      await writeFile(join(out,locale+'-asset.png'),pack['asset.png'])
      await writeFile(join(out,locale+'-asset.json'),pack['asset.json'])
      console.log('PASS',locale,width, 'blank → guide → reference import → selection → reviewed copy → PNG+JSON → archive reopen')
    }finally{await page.close();await server.stop()}
  }
  assert.equal(proof[0].nativeOutputPixelSha256,proof[1].nativeOutputPixelSha256,'localized workflows produce identical pixels')
  await writeFile(join(out,'report.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
