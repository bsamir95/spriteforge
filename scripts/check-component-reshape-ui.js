import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try {
  for(const width of [1280,390]){
    const server=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const button=(where,name)=>where.getByRole('button',{name,exact:true})
    const response=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const open=async()=>{
      if(width===390&&!await page.locator('#reference-studio-entry').isVisible())
        await page.locator('[data-do=toggleleft]').click()
      await page.locator('#reference-studio-entry').click()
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
      await button(flow,'Select on canvas').click()
      const canvas=page.locator('#canvas'),bounds=await canvas.boundingBox()
      const pick=(x,y)=>[bounds.x+(x+.5)*bounds.width/24,bounds.y+(y+.5)*bounds.height/24]
      const selecting=response('selection.create_mask')
      await page.mouse.move(...pick(3,6))
      await page.mouse.down()
      await page.mouse.move(...pick(10,10),{steps:8})
      await page.mouse.up()
      assert.ok((await(await selecting).json()).ok)
      flow=await open()
      await button(flow,'Reshape component').click()
      const panel=page.getByRole('dialog',{name:'Reshape component'})
      const guide=panel.getByLabel('Source image with the current selection and seam',{exact:true})
      await guide.waitFor()
      const view=await guide.boundingBox()
      await guide.click({position:{x:5.5*view.width/24,y:view.height/2}})
      assert.equal(await panel.getByLabel('Seam coordinate').inputValue(),'5')
      const amount=panel.getByLabel('Pixels to insert')
      const save=button(panel,'Save as editable copy')
      const showPreview=async n=>{
        await amount.fill(String(n))
        const pending=response('component_reshape.preview')
        await button(panel,'Preview reshape').click()
        return (await pending).json()
      }
      const collision=await showPreview(4)
      assert.equal(collision.ok,false)
      assert.match(collision.error.message,/overlap pixels outside/)
      assert.equal(await save.isDisabled(),true)
      let pass=await showPreview(2)
      assert.ok(pass.ok,pass.error?.message)
      assert.equal(pass.result.metrics.afterBounds.w-pass.result.metrics.beforeBounds.w,2)
      await panel.getByRole('img',{name:'After reshape · 1×',exact:true}).waitFor()
      await panel.getByRole('img',{name:'After reshape · Enlarged view',exact:true}).waitFor()
      assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'dialog must fit without horizontal overflow')
      await amount.fill('3')
      assert.equal(await save.isDisabled(),true)
      pass=await showPreview(2)
      assert.ok(pass.ok,pass.error?.message)
      const apply=response('component_reshape.apply')
      await save.click()
      assert.ok((await(await apply).json()).ok)
      await panel.waitFor({state:'hidden'})
      flow=await open()
      assert.match(await flow.getByText(/Current sprite:/).textContent(),/· reshape$/)
      await button(flow,'Export asset').click()
      const exports=page.getByRole('dialog',{name:'Export Center'})
      const pending=page.waitForEvent('download')
      await button(exports,'Download').click()
      const file=await(await pending).path()
      const actual=PNG.sync.read(await readFile(file))
      assert.deepEqual(actual.data,PNG.sync.read(Buffer.from(pass.result.after,'base64')).data)
      assert.deepEqual(errors,[])
      console.log(width+' px: seam guide → collision refusal → safe preview → editable copy → exact exported PNG')
    }finally{
      await page.close()
      await server.stop()
    }
  }
}finally{await browser.close()}
