import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try {
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390})
    const errors=[]
    page.setDefaultTimeout(7000)
    page.on('pageerror',error=>errors.push(error.message))
    const button=(where,name)=>where.getByRole('button',{name,exact:true})
    const response=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const open=async()=>{
      if(width===390&&!await page.locator('#reference-studio-entry').isVisible())
        await page.locator('[data-do=toggleleft]').click()
      await page.locator('#reference-studio-entry').click();await showReferenceStudioAll(page)
      const panel=page.getByRole('dialog',{name:'Reference Studio'})
      await panel.waitFor()
      return panel
    }
    try{
      await page.goto(server.url)
      await button(page,'Start here').click()
      await button(page,'Start a blank project').click()
      const project=page.getByRole('dialog',{name:'New project'})
      await project.locator('[name=name]').fill('Reshape check '+width)
      await button(project,'Create').click()
      await project.waitFor({state:'hidden'})
      let flow=await open()
      assert.equal(await button(flow,'Reshape component').isDisabled(),true)
      // The advanced inventory deliberately lists unavailable routes; without a selection the operation must remain disabled.
      assert.equal(await button(flow,'Trim transparent from selection').count(),1)
      assert.equal(await button(flow,'Trim transparent from selection').isDisabled(),true)
      await button(flow,'Prepare reference image').click()
      const prep=page.getByRole('dialog',{name:'Prepare reference image'})
      const source=new PNG({width:24,height:24});source.data.fill(0)
      for(let y=6;y<=10;y++)for(let x=3;x<=10;x++){
        if(x===5&&y===8)continue
        source.data.set([80+x*9,34+y*7,70,255],4*(y*24+x))
      }
      source.data.set([24,160,78,255],4*(7*24+14))
      source.data.set([24,160,78,255],0);source.data.set([24,160,78,255],4*(24*24-1))
      await prep.locator('input[type=file]').setInputFiles({name:'reshape-test.png',mimeType:'image/png',buffer:PNG.sync.write(source)})
      await prep.locator('[name=name]').fill('Reshape fixture '+width)
      for(const k of ['width','height'])await prep.locator('[name='+k+']').fill('24')
      await prep.locator('[name=padding]').fill('0')
      const addingPreview=response('reference.prepare_preview')
      await button(prep,'Preview').click()
      assert.ok((await(await addingPreview).json()).ok)
      const adding=response('reference.prepare_asset')
      await button(prep,'Save editable sprite').click()
      assert.ok((await(await adding).json()).ok)
      await prep.waitFor({state:'hidden'})

      flow=await open()
      await button(flow,'Freehand lasso').click()
      await page.waitForFunction(()=>document.querySelector('#canvas').dataset.ready===document.querySelector('#canvas').dataset.url)
      const bounds=await page.locator('#canvas').boundingBox()
      const point=(x,y)=>[bounds.x+x*bounds.width/24,bounds.y+y*bounds.height/24]
      let writes=[]
      page.on('request',r=>{if(r.method()==='POST'&&r.postDataJSON()?.tool?.startsWith('selection.')) writes.push(r.postDataJSON().tool)})
      // An invalid line neither changes the previous selection nor sends a tool request.
      await page.mouse.move(...point(3,6))
      await page.mouse.down()
      await page.mouse.move(...point(10,6),{steps:5})
      await page.mouse.up()
      await page.getByText('Trace around an area instead of drawing a line.',{exact:true}).waitFor()
      assert.deepEqual(writes,[])
      // Escape cancels a valid-looking in-progress trace.
      await page.mouse.move(...point(3,6))
      await page.mouse.down()
      await page.mouse.move(...point(11,6))
      await page.mouse.move(...point(11,11))
      assert.ok(await page.locator('#overlay').evaluate(canvas=>
        canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0)))
      await page.keyboard.press('Escape')
      await page.mouse.up()
      assert.deepEqual(writes,[])
      // Selection controls can also enter the mode. Use actual touch input at 390 px.
      await button(page,'Selection controls').click()
      await button(page,'Freehand lasso').click()
      const previousPreview=await page.locator("#canvas").getAttribute("data-url")
      const selecting=response('selection.polygon')
      const polygon=[[3,6],[11,6],[11,9],[8,11],[3,11],[3,6]]
      if(width===390){
        const cdp=await page.context().newCDPSession(page)
        for(const [i,xy] of polygon.entries()){
          const [x,y]=point(...xy)
          await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]})
        }
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }else{
        await page.mouse.move(...point(...polygon[0]))
        await page.mouse.down()
        for(const xy of polygon.slice(1)) await page.mouse.move(...point(...xy))
        await page.mouse.up()
      }
      const res=await selecting
      assert.ok((await res.json()).ok)
      assert.deepEqual(res.request().postDataJSON().args.points,polygon)
      assert.deepEqual(writes,['selection.polygon'])
      await page.waitForFunction(old=>{const ds=document.querySelector("#canvas").dataset;return ds.url!==old&&ds.ready===ds.url},previousPreview)
      const rectangle=response('selection.create_mask')
      await page.mouse.move(...point(4,7))
      await page.mouse.down()
      await page.mouse.move(...point(9,9))
      await page.mouse.up()
      assert.ok((await(await rectangle).json()).ok)
      await button(await open(),'Add with lasso').click()
      const follow=async vertices=>{
        const pending=response('selection.polygon')
        if(width===390){
          const cdp=await page.context().newCDPSession(page)
          for(const [i,xy] of vertices.entries()){
            const [x,y]=point(...xy)
            await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]})
          }
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
          await cdp.detach()
        }else{
          await page.mouse.move(...point(...vertices[0]))
          await page.mouse.down()
          for(const xy of vertices.slice(1)) await page.mouse.move(...point(...xy))
          await page.mouse.up()
        }
        const res=await pending
        assert.ok((await res.json()).ok)
        return res.request().postDataJSON().args.combine
      }
      assert.equal(await follow([[10,7],[12,7],[12,10],[10,10]]),'add')
      await button(page,'Selection controls').click()
      await button(page,'Subtract with lasso').click()
      assert.equal(await follow([[5,7],[7,7],[7,9],[5,9]]),'subtract')
      assert.deepEqual(writes,['selection.polygon','selection.create_mask','selection.polygon','selection.polygon'])
      const trim=async where=>{
        const request=response('selection.trim_transparent')
        await button(where,'Trim transparent from selection').click()
        const res=await request
        assert.equal(res.request().postDataJSON().args.frame,0)
        assert.ok((await res.json()).ok)
        await page.getByText('Only the selection changed. Undo restores it.',{exact:true}).first().waitFor()
      }
      await trim(await open())
      await page.keyboard.press('Control+z')
      await page.waitForFunction(()=>document.querySelector('#canvas').dataset.ready===document.querySelector('#canvas').dataset.url)
      await button(page,'Selection controls').click()
      await trim(page)
      assert.deepEqual(errors,[])
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
      console.log(width+' px: lasso entry, guards, exact outline, rectangle restored')
    } finally{await page.close();await server.stop()}
  }
} finally{await browser.close()}
