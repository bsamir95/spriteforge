import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const input=process.argv[2], output=process.argv[3]
assert.ok(input,'Pass the editable watermill project file.')
if(output)await mkdir(output,{recursive:true})
const data=await readFile(input)
const reference=Object.values(JSON.parse(data).project.assets).find(a=>a.layers.some(l=>l.name==='Su təkəri'))
assert.ok(reference)
const pixels=base64=>PNG.sync.read(Buffer.from(base64,'base64')).data
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(9000)
    const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const pending=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const ready=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
    const call=async(projectId,tool,args={})=>{
      const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
      assert.ok(r.ok,r.error?.message);return r
    }
    const menu=async key=>{
      const b=page.locator('[data-do="'+key+'"]').filter({visible:true}).first()
      await b.click()
    }
    const exportAsset=async()=>{
      const direct=page.locator('[data-do=export]:visible').first()
      if(await direct.count())await direct.click()
      else await page.keyboard.press('Control+s')
      const panel=page.getByRole('dialog',{name:'Export Center'})
      await panel.waitFor();return panel
    }
    try{
      await page.goto(server.url)
      await button(page,'Start here').click()
      const open=page.getByRole('dialog')
      await button(open,'Open editable project').click()
      await open.getByLabel('Spriteforge project file').setInputFiles({name:'Watermill.spriteforge',mimeType:'application/json',buffer:data})
      const opening=pending('project.import_file')
      await button(open,'Open project').click()
      const opened=await(await opening).json();assert.ok(opened.ok,opened.error?.message)
      await open.waitFor({state:'hidden'})
      const sourceId=opened.result.id
      if(width===390&&!await page.locator('#assets').isVisible())await menu('toggleleft')
      await page.locator('#assets').getByText(reference.name,{exact:true}).click()
      const source=(await call(sourceId,'render.preview',{assetId:reference.id})).result.data
      const exports=await exportAsset()
      await exports.locator('[name=format]').selectOption('editable-asset')
      const archive=page.waitForEvent('download')
      await button(exports,'Download').click()
      const zip=await archive
      const zipBytes=await readFile(await zip.path())
      assert.match(zip.suggestedFilename(),/\.sfasset\.zip$/)
      await exports.waitFor({state:'hidden'})
      if(output&&width===1280)await writeFile(join(output,'watermill-ui.sfasset.zip'),zipBytes)
      await menu('project')
      await page.getByText('New project',{exact:true}).last().click()
      const project=page.getByRole('dialog',{name:'New project'})
      await project.locator('[name=name]').fill('New empty destination '+width)
      const creating=pending('project.create')
      await button(project,'Create').click()
      const created=await(await creating).json();assert.ok(created.ok,created.error?.message)
      await project.waitFor({state:'hidden'})
      const projectId=created.result.id
      const empty=await call(projectId,'workspace.inspect')
      assert.equal(empty.result.assets.length,0)
      if(width===390&&!await page.locator('[data-do=importMenu]').isVisible())await menu('toggleleft')
      await menu('importMenu')
      await page.getByText('Import editable asset ZIP',{exact:true}).last().click()
      const panel=page.getByRole('dialog',{name:'Import editable asset ZIP'})
      const choose=(name,buffer)=>panel.getByLabel('Editable asset ZIP',{exact:true}).setInputFiles({name,mimeType:'application/zip',buffer})
      const restore=button(panel,'Import as editable copy')
      assert.equal(await restore.isDisabled(),true)
      await choose('wrong.sfasset.zip',Buffer.from('not a zip'))
      let reviewing=pending('editable_asset.preview')
      await button(panel,'Preview editable asset').click()
      assert.equal((await(await reviewing).json()).ok,false)
      assert.equal(await restore.isDisabled(),true)
      assert.equal((await call(projectId,'workspace.inspect')).version,empty.version)
      await choose(zip.suggestedFilename(),zipBytes)
      reviewing=pending('editable_asset.preview')
      await button(panel,'Preview editable asset').click()
      const review=await(await reviewing).json(); assert.ok(review.ok,review.error?.message)
      assert.deepEqual(pixels(review.result.data),pixels(source))
      assert.equal(review.result.metadata.layerCount,2)
      assert.equal((await call(projectId,'workspace.inspect')).version,empty.version)
      await panel.getByRole('img',{name:'Editable asset at original size'}).waitFor()
      assert.equal(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      if(output)await panel.screenshot({path:join(output,'editable-import-'+width+'.png')})
      const restoring=pending('editable_asset.restore')
      await restore.click()
      const saved=await(await restoring).json();assert.ok(saved.ok,saved.error?.message)
      await panel.waitFor({state:'hidden'})
      const assetId=saved.result.assetId
      const state=await call(projectId,'workspace.inspect')
      assert.equal(state.result.assets.length,1)
      assert.equal(state.version,empty.version+1)
      assert.deepEqual(state.result.style.palette,empty.result.style.palette)
      const imported=state.result.assets[0]
      assert.equal(imported.id,assetId)
      assert.notEqual(assetId,reference.id)
      const layerId=imported.layers.find(l=>l.name==='Su təkəri').id
      assert.deepEqual(pixels((await call(projectId,'render.preview',{assetId})).result.data),pixels(source))
      const rendering=()=>call(projectId,'render.preview',{assetId})
      if(width===390&&!await page.locator('[data-layer="'+layerId+'"]').isVisible())await menu('toggleright')
      const row=page.locator('[data-layer="'+layerId+'"]')
      const hide=pending('layer.update');await button(row,'Hide layer').click()
      assert.ok((await(await hide).json()).ok)
      const without=pixels((await rendering()).result.data)
      assert.notDeepEqual(without,pixels(source))
      const reveal=pending('layer.update');await button(row,'Show layer').click()
      assert.ok((await(await reveal).json()).ok)
      assert.deepEqual(pixels((await rendering()).result.data),pixels(source))
      await row.click()
      // Select the pencil on desktop and narrow screens via its keyboard shortcut.
      if(width===390&&await row.isVisible())await menu('toggleright')
      await page.keyboard.press('b')
      await ready()
      const box=await page.locator('#canvas').boundingBox()
      const before=pixels(source)
      const x=62,y=94,at=(128*y+x)*4
      assert.notDeepEqual(before.subarray(at,at+4),without.subarray(at,at+4))
      const drawing=pending('draw.stroke')
      await page.mouse.click(box.x+(x+.5)*box.width/128,box.y+(y+.5)*box.height/128)
      const painted=await(await drawing).json()
      assert.ok(painted.ok,painted.error?.message)
      const after=pixels((await rendering()).result.data)
      assert.notDeepEqual(after,before)
      for(let i=0;i<after.length;i+=4)if(!after.subarray(i,i+4).equals(before.subarray(i,i+4)))
        assert.notDeepEqual(before.subarray(i,i+4),without.subarray(i,i+4),'paint must remain on editable wheel')
      assert.deepEqual(pixels((await call(sourceId,'render.preview',{assetId:reference.id})).result.data),before)
      assert.deepEqual(errors,[])
      console.log(width+' px: ZIP export → invalid file refused → real preview → fresh project → exact layered import → wheel edited')
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
