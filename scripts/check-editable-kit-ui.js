import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync, zipSync } from 'fflate'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const [fixture,output]=process.argv.slice(2)
assert.ok(fixture,'Pass a SpriteForge project with three stand-alone layered sprites.')
if(output)await mkdir(output,{recursive:true})
const projectBytes=await readFile(fixture)
const assets=Object.values(JSON.parse(projectBytes).project.assets).slice(0,3)
assert.equal(assets.length,3)
const pixels=data=>PNG.sync.read(Buffer.from(data,'base64')).data
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const test=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(9000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const b=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const pending=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    async function call(projectId,tool,args={}){
      const r=await(await page.request.post(test.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
      assert.ok(r.ok,r.error?.message);return r
    }
    try{
      await page.goto(test.url)
      await b(page,'Start here').click()
      const opener=page.getByRole('dialog')
      await b(opener,'Open editable project').click()
      await opener.getByLabel('Spriteforge project file').setInputFiles({name:'Layered fixtures.spriteforge',mimeType:'application/json',buffer:projectBytes})
      const importProject=pending('project.import_file');await b(opener,'Open project').click()
      const loaded=await(await importProject).json(); assert.ok(loaded.ok,loaded.error?.message)
      await opener.waitFor({state:'hidden'})
      const sourceId=loaded.result.id
      const baseline=await Promise.all(assets.map(a=>call(sourceId,'render.preview',{assetId:a.id})))
      await page.locator('#project').click()
      await page.getByText('Export editable kit ZIP',{exact:true}).last().click()
      const exporting=page.getByRole('dialog',{name:'Export editable kit ZIP'})
      await exporting.getByLabel('Kit name',{exact:true}).fill('Dəyirman, samovar və əl arabası')
      const send=b(exporting,'Download editable kit')
      assert.equal(await send.isDisabled(),true)
      for(const asset of assets){
        const box=exporting.getByRole('checkbox',{name:asset.name,exact:true})
        if(!await box.isChecked())await box.check()
      }
      const exported=page.waitForEvent('download');await send.click()
      const archive=await exported, archiveBytes=await readFile(await archive.path())
      assert.match(archive.suggestedFilename(),/\.sfkit\.zip$/)
      if(output&&width===1280)await writeFile(join(output,'Kit-UI.sfkit.zip'),archiveBytes)
      await exporting.waitFor({state:'hidden'})
      // Keep the outer ZIP valid, but damage a second layered member. No first member may be saved.
      const files=unzipSync(archiveBytes)
      const packPaths=Object.keys(files).filter(k=>k.endsWith('/pixels.rgba')).sort()
      assert.equal(packPaths.length,3)
      files[packPaths[1]][0]^=255
      const corrupt=Buffer.from(zipSync(files))
      await page.locator('#project').click();await page.getByText('New project',{exact:true}).last().click()
      const project=page.getByRole('dialog',{name:'New project'})
      await project.locator('[name=name]').fill('Empty kit test '+width)
      const creating=pending('project.create')
      await b(project,'Create').click()
      const joined=await(await creating).json();assert.ok(joined.ok,joined.error?.message)
      const projectId=joined.result.id
      await project.waitFor({state:'hidden'})
      const empty=await call(projectId,'workspace.inspect')
      assert.equal(empty.result.assets.length,0)
      const importEntry=page.locator('[data-do=importMenu]')
      if(!await importEntry.isVisible())await page.locator('[data-do=toggleleft]').click()
      await importEntry.click();await page.getByText('Import editable kit ZIP',{exact:true}).last().click()
      const panel=page.getByRole('dialog',{name:'Import editable kit ZIP'})
      const set=(name,buffer)=>panel.getByLabel('Editable kit ZIP',{exact:true}).setInputFiles({name,mimeType:'application/zip',buffer})
      const preview=async()=>{
        const reading=pending('editable_kit.preview')
        await b(panel,'Preview editable kit').click()
        return (await reading).json()
      }
      await set('broken-member.sfkit.zip',corrupt)
      const corruptPreview=await preview()
      assert.equal(corruptPreview.ok,false)
      assert.deepEqual((await call(projectId,'workspace.inspect')).result.assets,[])
      assert.equal((await call(projectId,'workspace.inspect')).version,empty.version)
      const apply=b(panel,'Import entire editable kit')
      assert.equal(await apply.isDisabled(),true)
      await set('Layered-kit.sfkit.zip',archiveBytes)
      const review=await preview()
      assert.ok(review.ok,review.error?.message)
      assert.equal(review.result.metadata.count,3)
      assert.equal(review.version,empty.version)
      await panel.getByRole('img',{name:'Editable kit preview'}).waitFor()
      assert.equal(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      if(output)await panel.screenshot({path:join(output,'editable-kit-import-'+width+'.png')})
      const applying=pending('editable_kit.restore');await apply.click()
      const restored=await(await applying).json()
      assert.ok(restored.ok,restored.error?.message)
      await panel.waitFor({state:'hidden'})
      assert.equal(restored.version,empty.version+1)
      const ws=(await call(projectId,'workspace.inspect')).result
      assert.equal(ws.assets.length,3)
      assert.deepEqual(ws.style.palette,empty.result.style.palette)
      for(const asset of ws.assets){
        const i=assets.findIndex(a=>a.name===asset.name)
        assert.ok(i>=0)
        assert.deepEqual(asset.layers.map(l=>l.name),assets[i].layers.map(l=>l.name))
        assert.deepEqual(pixels((await call(projectId,'render.preview',{assetId:asset.id})).result.data),pixels(baseline[i].result.data))
      }
      const undo=pending('history.undo')
      await page.locator('[data-do=undo]').click()
      assert.ok((await(await undo).json()).ok)
      assert.equal((await call(projectId,'workspace.inspect')).result.assets.length,0)
      const redo=pending('history.redo')
      await page.locator('[data-do=redo]').click()
      assert.ok((await(await redo).json()).ok)
      assert.deepEqual((await call(projectId,'workspace.inspect')).result.assets.map(a=>a.id),ws.assets.map(a=>a.id))
      assert.deepEqual(errors,[])
      console.log(width+' px: one kit archive → damaged member refused → all three assets exact → one Undo/Redo')
    }finally{await page.close();await test.stop()}
  }
}finally{await browser.close()}
