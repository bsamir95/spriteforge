import assert from 'node:assert/strict'
import { mkdir,readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const dir=process.argv[2]
if(dir)await mkdir(dir,{recursive:true})
const exp=process.env.SPRITEFORGE_BROWSER_PATH
const browser=await chromium.launch({executablePath:exp||undefined})
try{
  for(const width of [1440,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:920}})
    page.setDefaultTimeout(10000)
    const errors=[];page.on('pageerror',error=>errors.push(error.message))
    const b=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const on=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const open=async()=>{
      await b(page,'Create').click()
      const modal=page.getByRole('dialog',{name:'Generator Lab'})
      await modal.getByRole('checkbox',{name:'Item Kit',exact:true}).check()
      return modal
    }
    const apply=async (perspective,scale)=>{
      const options=b(page,'Palette options')
      if(!await options.isVisible())await page.locator('[data-do=toggleright]').click()
      await options.click()
      await page.getByText('Style Lab',{exact:true}).click()
      const panel=page.getByRole('dialog',{name:'Style Lab'})
      const saving=on('style.update')
      await panel.getByLabel('Perspective',{exact:true}).fill(perspective)
      await panel.getByLabel('Pixel scale',{exact:true}).fill(String(scale))
      await b(panel,'Save profile').click()
      const update=await(await saving).json()
      assert.ok(update.ok,update.error?.message)
      await panel.waitFor({state:'hidden'})
    }
    const inspect=async(panel,success=true)=>{
      const pending=page.waitForResponse(r=>{
        if(r.request().method()!=='POST')return false
        const {tool,args}=r.request().postDataJSON()
        return tool==='generator.preview'&&args.geometrySource==='project'
      })
      await panel.getByRole('checkbox',{name:'Camera and pixel scale from project profile',exact:true}).check()
      const response=await pending,{args}=response.request().postDataJSON(), r=await response.json()
      assert.equal(args.width,undefined);assert.equal(args.height,undefined);assert.equal(args.resolution,undefined)
      assert.equal(r.ok,success,r.error?.message)
      return r
    }
    try{
      await page.goto(server.url+'?kind=lantern')
      await apply('Three-quarter',1)
      let panel=await open()
      const old=await inspect(panel)
      const src=PNG.sync.read(Buffer.from(old.result.data,'base64'))
      assert.equal(src.width,32);assert.equal(src.height,32)
      await b(panel,'Close').click()
      await apply('Front',2)
      panel=await open()
      const front=await inspect(panel)
      assert.equal(front.result.recipe.camera.yaw,0)
      assert.equal(front.result.recipe.width,64)
      assert.equal(front.result.recipe.resolution,32)
      assert.equal(front.result.geometry.source,'project')
      const dst=PNG.sync.read(Buffer.from(front.result.data,'base64'))
      assert.equal(dst.width,64);assert.equal(dst.height,64)
      let alphaDifferences=0
      for(let y=0;y<32;y++)for(let x=0;x<32;x++){
        const a=4*((2*y)*64+2*x)
        if(dst.data[a+3]!==src.data[4*(y*32+x)+3])alphaDifferences++
        for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
          const b=4*((2*y+dy)*64+2*x+dx)
          assert.deepEqual(dst.data.subarray(a,a+4),dst.data.subarray(b,b+4))
        }
      }
      assert.ok(alphaDifferences>0)
      await page.waitForFunction(()=>document.querySelector('#artInfo')?.textContent.includes('Front view · 2× pixel scale'))
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      if(dir){
        await panel.screenshot({path:dir+'/profile-camera-'+width+'.png'})
        if(width<600){
          await panel.locator('.forgeMain').evaluate(n=>{n.scrollTop=0})
          await panel.screenshot({path:dir+'/profile-camera-'+width+'-preview.png'})
        }
      }
      await b(panel,'Code').click()
      const code=await panel.locator('#recipeBox pre').textContent()
      assert.match(code,/"camera"/);assert.doesNotMatch(code,/"geometrySource"/)
      const generating=on('generator.create')
      await b(panel,'Generate').click();await panel.waitFor({state:'hidden'})
      const made=await(await generating).json();assert.ok(made.ok,made.error?.message)
      const exportButton=b(page,'Export asset')
      if(!await exportButton.isVisible()){
        const inspector=page.locator('[data-do=toggleright]')
        if(await inspector.isVisible())await inspector.click()
      }
      await exportButton.click()
      const exportPanel=page.getByRole('dialog',{name:'Export Center'})
      await exportPanel.getByLabel('Format').selectOption('reusable')
      const [file]=await Promise.all([page.waitForEvent('download'),b(exportPanel,'Download').click()])
      const parts=unzipSync(await readFile(await file.path()))
      const meta=JSON.parse(Buffer.from(parts['asset.json']))
      assert.deepEqual(Buffer.from(parts['asset.png']),Buffer.from(front.result.data,'base64'))
      assert.deepEqual(meta.camera,front.result.recipe.camera)
      assert.deepEqual(meta.pivot,[32,50])
      assert.equal(meta.pixelGrid.step,2)
      await page.goto(server.url+'?kind=lantern')
      await apply('Arbitrary painted perspective',1)
      panel=await open()
      const unavailable=await inspect(panel,false)
      assert.match(unavailable.error.message,/perspective|camera/i)
      await page.waitForFunction(()=>/perspective|camera/i.test(document.querySelector('#err')?.textContent))
      assert.equal(await b(panel,'Generate').isDisabled(),true)
      await panel.getByRole('checkbox',{name:'Camera and pixel scale from project profile',exact:true}).uncheck()
      await panel.locator('#createArt:enabled').waitFor()
      assert.deepEqual(errors,[])
      console.log(width+' px: profile camera/scale changes rendered geometry; exact preview, save and native PNG/JSON; unsupported angle blocked, manual remains available.')
    }catch(error){
      console.error('Visible dialogs:',(await page.locator('dialog[open]').allTextContents()).map(t=>t.slice(-700)),errors)
      throw error
    }finally{await page.close();await server.stop()}
  }
}finally{await browser.close()}
