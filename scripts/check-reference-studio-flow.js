import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

let browser,test
try {
  browser = await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
  for(const width of [1280,390]){
    test=await testServer()
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(7500)
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    const exact=(where,name)=>where.getByRole('button',{name,exact:true})
    const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
    const library=async()=>{
      if(width<741 && !await page.locator('#reference-studio-entry').isVisible())
        await page.locator('[data-do=toggleleft]').click()
    }
    const open=async()=>{
      await library()
      await page.locator('#reference-studio-entry').click();await showReferenceStudioAll(page)
      const flow=page.getByRole('dialog',{name:'Reference Studio'})
      await flow.waitFor()
      assert.equal(await flow.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true)
      return flow
    }
    await page.goto(test.url)
    await exact(page,'Start here').click()
    await exact(page,'Start a blank project').click()
    const project=page.getByRole('dialog',{name:'New project'})
    await project.locator('[name=name]').fill('Flow test '+width)
    await exact(project,'Create').click();await project.waitFor({state:'hidden'})
    let flow=await open()
    assert.equal(await exact(flow,'Material tones').isDisabled(),true)
    await exact(flow,'Prepare reference image').click()
    const prep=page.getByRole('dialog',{name:'Prepare reference image'})
    const input=new PNG({width:16,height:16})
    const colors=[[35,28,35,255],[106,70,52,255],[218,178,132,255]]
    for(let y=0;y<16;y++)for(let x=0;x<16;x++)input.data.set(colors[Math.min(2,Math.floor(x/6))],4*(y*16+x))
    input.data.fill(0,0,4)
    await prep.locator('input[type=file]').setInputFiles({name:'local-test.png',mimeType:'image/png',buffer:PNG.sync.write(input)})
    await prep.locator('[name=name]').fill('First steps fixture '+width)
    for(const k of ['width','height'])await prep.locator('[name='+k+']').fill('16')
    await prep.locator('[name=padding]').fill('0')
    const preview=wait('reference.prepare_preview');await exact(prep,'Preview').click()
    const p=await(await preview).json();assert.ok(p.ok,p.error?.message)
    const saved=wait('reference.prepare_asset');await exact(prep,'Save editable sprite').click()
    assert.ok((await(await saved).json()).ok);await prep.waitFor({state:'hidden'})
    const select=async(x1,y1,x2,y2)=>{
      const flow=await open();await exact(flow,'Select on canvas').click()
      const c=page.locator('#canvas'),box=await c.boundingBox()
      assert.ok(box.width>16)
      const [x,y]=[box.x,box.y]
      const mask=wait('selection.create_mask')
      await page.mouse.move(x+(x1+.5)*box.width/16,y+(y1+.5)*box.height/16);await page.mouse.down()
      await page.mouse.move(x+(x2+.5)*box.width/16,y+(y2+.5)*box.height/16,{steps:8});await page.mouse.up()
      const r=await(await mask).json();assert.ok(r.ok,r.error?.message)
    }
    await select(1,1,4,4)
    flow=await open();await exact(flow,'Protected areas').click()
    const protect=page.getByRole('dialog',{name:'Protected areas'})
    await protect.getByLabel('Protected area name').fill('First corner')
    const protecting=wait('protected_regions.save');await exact(protect,'Save selection as protected').click()
    assert.ok((await(await protecting).json()).ok)
    await exact(protect,'Close').click()
    await select(0,0,15,15)
    flow=await open();await exact(flow,'Material tones').click()
    const tones=page.getByRole('dialog',{name:'Material tones'})
    const colorsBox=tones.getByRole('region',{name:'Colors in selection'})
    await colorsBox.getByRole('button',{name:/available pixels/}).first().waitFor()
    const swatches=await colorsBox.getByRole('button',{name:/available pixels/}).allTextContents()
    assert.equal(swatches.length,3)
    const luma=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0)
    swatches.sort((a,b)=>luma(a)-luma(b))
    for(const item of swatches)await colorsBox.getByRole('button',{name:new RegExp('Use color '+item.slice(0,7))}).click()
    const compared=wait('material_ramp.preview');await exact(tones,'Compare material tones').click()
    const r=await(await compared).json();assert.ok(r.ok,r.error?.message);assert.ok(r.result.metrics.protectedPixels>0)
    const applying=wait('material_ramp.apply');await exact(tones,'Save tones as editable copy').click()
    const applied=await(await applying).json();assert.ok(applied.ok,applied.error?.message)
    await tones.waitFor({state:'hidden'})
    flow=await open()
    assert.ok((await flow.getByText(/Current sprite:/).textContent()).includes('material ramp'))
    if(process.env.SPRITEFORGE_FLOW_SCREENSHOTS){
      await mkdir(process.env.SPRITEFORGE_FLOW_SCREENSHOTS,{recursive:true})
      await flow.screenshot({path:process.env.SPRITEFORGE_FLOW_SCREENSHOTS+'/reference-flow-'+width+'.png'})
    }
    const pendingProject=page.waitForEvent('download')
    await exact(flow,'Download editable project').click()
    const projectDownload=await pendingProject
    const archive=JSON.parse(await readFile(await projectDownload.path(),'utf8'))
    assert.equal(archive.format,'spriteforge-project')
    assert.ok(Object.values(archive.project.assets).some(a=>a.protectedRegions?.length))
    flow=await open()
    await exact(flow,'Export asset').click()
    const exportModal=page.getByRole('dialog',{name:'Export Center'})
    const download=page.waitForEvent('download');await exact(exportModal,'Download').click()
    const bytes=await readFile(await (await download).path())
    const output=PNG.sync.read(bytes),expected=PNG.sync.read(Buffer.from(r.result.after,'base64'))
    assert.equal(output.width,expected.width);assert.deepEqual(output.data,expected.data)
    assert.deepEqual(errors,[])
    await page.close()
    console.log(width+' px: Reference Studio → PNG preview → canvas selection → protection → material preview → editable copy → identical PNG export')
    await test.stop();test=null
  }
}finally{await browser?.close();await test?.stop()}
