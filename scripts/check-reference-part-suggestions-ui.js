import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

const output=process.argv[2]
if(output)await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try {
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
    const errors=[]
    page.setDefaultTimeout(9000)
    page.on('pageerror',error=>errors.push(error.message))
    const b=(target,name)=>target.getByRole('button',{name,exact:true})
    const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    try{
      await page.goto(server.url)
      await b(page,'Start here').click()
      await b(page,'Start a blank project').click()
      const project=page.getByRole('dialog',{name:'New project'})
      await project.locator('[name=name]').fill('Part suggestions '+width)
      const creating=wait('project.create')
      await b(project,'Create').click()
      const created=await(await creating).json()
      assert.ok(created.ok,created.error?.message)
      const projectId=created.result.id
      await project.waitFor({state:'hidden'})
      const call=async(tool,args={})=>{
        const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
        assert.ok(r.ok,r.error?.message)
        return r
      }
      const png=new PNG({width:24,height:24})
      for(let y=5;y<13;y++)for(let x=4;x<11;x++)png.data.set([142,99,58,255],(y*24+x)*4)
      for(let y=10;y<19;y++)for(let x=14;x<21;x++)png.data.set([62,108,156,255],(y*24+x)*4)
      const importing=wait('image.import')
      await page.locator('#import').setInputFiles({name:'Workshop trims.png',mimeType:'image/png',buffer:PNG.sync.write(png)})
      const loaded=await(await importing).json()
      assert.ok(loaded.ok,loaded.error?.message)
      const assetId=loaded.result.assetId
      await call('selection.create_mask',{assetId,mode:'rectangle',x:14,y:10,width:7,height:9})
      await call('protected_regions.save',{assetId,name:'Keep blue plaque'})
      await call('selection.create_mask',{assetId,mode:'rectangle',x:3,y:4,width:3,height:4})
      const base=await call('render.preview',{assetId})
      await page.reload()
      const entry=page.locator('#reference-studio-entry')
      if(!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
      await entry.click()
      const studio=page.getByRole('dialog',{name:'Reference Studio'})
      await b(studio,'Suggest a sprite part').click()
      const panel=page.getByRole('dialog',{name:'Suggest a sprite part'})
      const accept=b(panel,'Use as canvas selection'), refine=b(panel,'Use and refine selection')
      const x=panel.getByLabel('Seed X · px'),y=panel.getByLabel('Seed Y · px')
      const pick=panel.getByAltText('Source sprite; click a pixel to set the seed')
      assert.ok(await accept.isDisabled())
      const ask=async(u,v)=>{
        await x.fill(String(u));await y.fill(String(v))
        const pending=wait('reference_part.preview')
        await b(panel,'Preview suggested part').click()
        const r=await(await pending).json();assert.ok(r.ok,r.error?.message);return r
      }
      const empty=await ask(1,1)
      assert.equal(empty.result.status,'abstain')
      assert.equal(empty.result.reason,'background')
      assert.ok(await accept.isDisabled())
      assert.equal(empty.version,base.version)
      const blocked=await ask(16,12)
      assert.equal(blocked.result.status,'abstain')
      assert.ok(await refine.isDisabled())
      const limit=panel.getByLabel('Limit to current canvas selection',{exact:true})
      await limit.check()
      assert.equal((await ask(7,8)).result.reason,'outside-selection')
      const bounded=await ask(4,5)
      assert.equal(bounded.result.status,'candidate')
      assert.equal(bounded.result.candidate.pixels,6)
      await limit.uncheck()
      assert.ok(await accept.isDisabled())
      const positive=wait('reference_part.preview')
      const dims=await pick.boundingBox()
      const px=dims.width*(7.5/24),py=dims.height*(8.5/24)
      if(width===390)await panel.getByAltText('Source sprite; click a pixel to set the seed').tap({position:{x:px,y:py}})
      else await pick.click({position:{x:px,y:py}})
      const observed=await positive
      const review=await observed.json()
      assert.ok(review.ok,review.error?.message)
      assert.equal(review.result.status,'candidate',JSON.stringify(review.result))
      assert.equal(review.version,base.version)
      assert.equal(observed.request().postDataJSON().args.x,7)
      assert.equal(observed.request().postDataJSON().args.y,8)
      await panel.getByAltText('Suggested part overlay').waitFor()
      assert.ok(await refine.isEnabled())
      await panel.getByRole('status').filter({hasText:'Unknown material'}).waitFor()
      await x.fill('8')
      assert.ok(await accept.isDisabled())
      const revised=await ask(7,8)
      assert.equal(revised.result.fingerprint,review.result.fingerprint)
      await panel.getByAltText('Suggested part overlay').waitFor()
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      if(output)await panel.screenshot({path:output+'/part-preview-'+width+'.png'})
      const confirming=wait('reference_part.select')
      await refine.click()
      const result=await(await confirming).json()
      assert.ok(result.ok,result.error?.message)
      assert.equal(result.version,base.version+1)
      await panel.waitFor({state:'hidden'})
      const after=await call('render.preview',{assetId})
      assert.equal(after.result.data,base.result.data)
      assert.equal((await call('protected_regions.list',{assetId})).result.regions.length,1)
      await page.waitForFunction(()=>{const cv=document.querySelector('#canvas');return cv.dataset.url&&cv.dataset.url===cv.dataset.ready})
      const canvas=await page.locator('#canvas').boundingBox()
      const center=[canvas.x+canvas.width*(7.5/24),canvas.y+canvas.height*(8.5/24)]
      const subtract=wait('selection.create_mask')
      await page.mouse.move(...center);await page.mouse.down();await page.mouse.up()
      const lowered=await subtract
      assert.equal(lowered.request().postDataJSON().args.combine,'subtract')
      assert.ok((await lowered.json()).ok)
      assert.deepEqual(errors,[])
      console.log(width+' px: seed preview, abstention, reviewed selection, protected art unchanged, subtract refinement')
    }catch(error){console.error(errors,(await page.locator('body').innerText()).slice(0,400));throw error}finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
