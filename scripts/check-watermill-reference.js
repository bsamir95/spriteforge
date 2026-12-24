import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const dir=process.argv[2]
assert.ok(dir,'Pass the watermill proof fixture folder.')
const source=await readFile(join(dir,'view-6.png'))
const valid=PNG.sync.read(source)
const oracle=PNG.sync.read(await readFile(join(dir,'wheel-only.png')))
const {polygon,colors,metrics}=JSON.parse(await readFile(join(dir,'mill-proof.json'),'utf8'))
const raster=b64=>PNG.sync.read(Buffer.from(b64,'base64'))
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
  for(const width of [1280,390]){
    const test=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(8000)
    const btn=(scope,name)=>scope.getByRole('button',{name,exact:true})
    const pending=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const studio=async()=>{
      const entry=page.locator('#reference-studio-entry')
      if(width===390&&!await entry.isVisible())await page.locator('[data-do=toggleleft]').click()
      await entry.click();await showReferenceStudioAll(page)
      return page.getByRole('dialog',{name:'Reference Studio'})
    }
    try{
      await page.goto(test.url)
      await btn(page,'Start here').click();await btn(page,'Start a blank project').click()
      const newProject=page.getByRole('dialog',{name:'New project'})
      await newProject.locator('[name=name]').fill('Watermill reference '+width)
      await btn(newProject,'Create').click();await newProject.waitFor({state:'hidden'})
      const read=pending('image.import')
      await page.locator('#import').setInputFiles({name:'Pixor Watermill.png',mimeType:'image/png',buffer:source})
      const request=await read, imported=await request.json()
      assert.ok(imported.ok,imported.error?.message)
      const {projectId}=request.request().postDataJSON().args
      const call=async(tool,args={})=>{
        const r=await (await page.request.post(test.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
        assert.ok(r.ok,r.error?.message);return r
      }
      const {assetId}=imported.result
      let flow=await studio()
      await btn(flow,'Freehand lasso').click()
      await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
      const box=await page.locator('#canvas').boundingBox()
      const path=polygon.map(([x,y])=>[box.x+x*box.width/128,box.y+y*box.height/128])
      const selecting=pending('selection.polygon')
      await page.mouse.move(...path[0]);await page.mouse.down()
      for(const xy of path.slice(1))await page.mouse.move(...xy)
      await page.mouse.up()
      const select=await(await selecting).json()
      assert.ok(select.ok,select.error?.message)
      flow=await studio()
      const swatches=pending('selection.keep_colors_swatches')
      await btn(flow,'Keep selected colors').click()
      const dialog=page.getByRole('dialog',{name:'Keep selected colors'})
      const listed=await(await swatches).json()
      assert.ok(listed.ok,listed.error?.message)
      for(const color of colors)await dialog.getByRole('button',{name:new RegExp('^Keep '+color+' \\(')}).click()
      const compare=pending('selection.keep_colors_preview')
      await btn(dialog,'Preview filtered selection').click()
      const preview=await(await compare).json()
      assert.ok(preview.ok,preview.error?.message)
      assert.equal(preview.version,select.version)
      assert.equal(preview.result.matched,metrics.selectedPixels)
      assert.ok(preview.result.removed>0)
      await dialog.getByRole('img',{name:'Filtered selection mask'}).waitFor()
      assert.equal(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      await dialog.screenshot({path:join(dir,'Keep-colors-'+width+'.png')})
      const saving=pending('selection.keep_colors')
      await btn(dialog,'Keep colors in selection').click()
      const saved=await(await saving).json();assert.ok(saved.ok,saved.error?.message)
      assert.equal(saved.version,select.version+1)
      await dialog.waitFor({state:'hidden'})
      flow=await studio();await btn(flow,'Separate component').click()
      const separate=page.getByRole('dialog',{name:'Separate component'})
      await separate.getByLabel('New layer name').fill('Wheel')
      const reviewing=pending('reference_component.preview')
      await btn(separate,'Preview separation').click()
      const review=await(await reviewing).json();assert.ok(review.ok,review.error?.message)
      assert.deepEqual(raster(review.result.component).data,oracle.data)
      assert.deepEqual(raster(review.result.before).data,valid.data)
      const applying=pending('reference_component.apply')
      await btn(separate,'Save separated editable copy').click()
      const applied=await(await applying).json();assert.ok(applied.ok,applied.error?.message)
      const copyId=applied.result.assetId
      assert.deepEqual(raster((await call('render.preview',{assetId:copyId})).result.data).data,valid.data)
      assert.deepEqual(raster((await call('render.preview',{assetId})).result.data).data,valid.data)
      await separate.waitFor({state:'hidden'})
      if(width===1280)await writeFile(join(dir,'browser-wheel.png'),Buffer.from(review.result.component,'base64'))
      assert.deepEqual(errors,[])
      console.log(width+' px: lasso → exact color filter → '+preview.result.matched+' wheel pixels in a separate layer, source and composite exact.')
    }finally{await page.close();await test.stop()}
  }
}finally{await browser.close()}
