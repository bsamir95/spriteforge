import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const server=await testServer()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:950}})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const b=name=>page.getByRole('button',{name,exact:true})
  const d=page.getByRole('dialog')
  await page.goto(server.url)
  await page.locator('#project').click()
  await b('Open editable project').click()
  await page.locator('input[name=projectFile]').setInputFiles(resolve(process.argv[2]??'output/caspian-market/caspian-market.spriteforge'))
  await b('Open project').click()
  await page.locator('#project').getByText('Caspian Fish Market',{exact:true}).waitFor()
  await b('Environment').click()
  await b('Scene Editor').click()
  await d.getByText('Scene preview ready.',{exact:true}).waitFor()
  const waitPreview=save=>page.waitForResponse(r=>{
    if(!r.url().endsWith('/api/call')||r.request().method()!=='POST')return false
    const req=r.request().postDataJSON()
    return req.tool==='scene.stage.preview'&&Boolean(req.args.assetId)===save
  })
  const opened=waitPreview(true)
  await b('Open saved scene').click()
  const before=(await (await opened).json()).result
  assert.equal(before.scene.props.length,25)
  assert.ok(before.scene.player?.assetId)
  if(process.argv.includes('--arcade')){
    await b('Compare linked styles on map').click()
    await d.getByRole('heading',{name:'Same map at 1×'}).waitFor()
    const looks=await d.locator('#stage-style-views img').evaluateAll(async list=>Promise.all(list.map(async img=>{
      await img.decode()
      const rect=img.getBoundingClientRect()
      return {name:img.alt,width:rect.width,height:rect.height,source:img.src}
    })))
    assert.deepEqual(looks.map(x=>x.name),['Flat','Cartoon','Color Wash','Ink','Neon'])
    assert.ok(looks.every(x=>x.width===384&&x.height===256))
    assert.equal(new Set(looks.map(x=>x.source)).size,5)
    const screenshot=process.argv.find(v=>v.startsWith('--screenshot='))?.slice(13)
    if(screenshot)await d.screenshot({path:resolve(screenshot),animations:'disabled'})
    console.log('Chromium: the authored market counter compares in all five looks without scaling the scene.')
  }
  assert.doesNotMatch(await d.getByLabel('Scene player',{exact:true}).locator('option:checked').innerText(),/Test avatar/)
  assert.ok(!before.scene.blocked.some(([x,y])=>x===9&&y===3))
  assert.ok(before.scene.blocked.some(([x,y])=>x===10&&y===3))
  if(process.argv.includes('--styled-export')){
    const wash=await d.getByRole('img',{name:'Color Wash',exact:true}).getAttribute('src')
    await b('Use Color Wash in this scene').click()
    const sceneStyle=d.getByLabel('Scene style',{exact:true})
    assert.equal(await sceneStyle.inputValue(),'wash')
    await b('Download Godot scene ZIP').waitFor()
    await page.waitForFunction(expected=>document.querySelector('#stage-board img')?.getAttribute('src')===expected,wash)
    const placed=d.getByLabel('Placed prop',{exact:true})
    const rack=(await placed.locator('option').allTextContents()).find(o=>o.startsWith('Fishers’ Buoy Rack #'))
    await placed.selectOption({label:rack})
    await d.getByLabel('Selected prop style',{exact:true}).selectOption('ink')
    await page.waitForFunction(()=>!document.querySelector('[data-stage="export"]').disabled)
    const picked=await d.locator('#stage-board img').getAttribute('src')
    assert.notEqual(picked,wash)
    for(const [target,button,prefix] of [['godot','Download Godot scene ZIP',''],['phaser','Download Phaser scene ZIP','assets/']]){
      const [download]=await Promise.all([page.waitForEvent('download'),b(button).click()])
      const files=unzipSync(await readFile(await download.path()))
      const manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']))
      assert.equal(manifest.style,'wash')
      assert.equal(manifest.props[15].style,'ink')
      assert.deepEqual(manifest.blocked,before.scene.blocked)
      if(target==='godot'){
        assert.equal(Buffer.from(files['preview.png']).toString('base64'),picked.split(',')[1])
        const dest=process.argv.find(x=>x.startsWith('--godot-out='))?.slice(12)
        if(dest)await download.saveAs(dest)
      }
    }
    await b('Open saved scene').click()
    await page.waitForFunction(()=>!document.querySelector('[data-stage="export"]').disabled)
    console.log('Chromium: chose Wash from comparison, set one prop to Ink, and downloaded matching Godot and Phaser ZIPs.')
  }
  await d.getByLabel('Scene tool',{exact:true}).selectOption('move')
  const placed=d.getByLabel('Placed prop',{exact:true})
  const name=(await placed.locator('option').allTextContents()).find(o=>o.startsWith('Moored Workboat #'))
  await placed.selectOption({label:name})
  const moved=waitPreview(false)
  await d.locator('[data-stage-cell="10,5"]').click()
  const after=(await (await moved).json()).result
  assert.notEqual(before.data,after.data)
  assert.equal(after.scene.props.filter((p,i)=>p.x!==before.scene.props[i].x||p.y!==before.scene.props[i].y).length,1)
  assert.deepEqual(after.scene.blocked,before.scene.blocked)
  assert.deepEqual(errors,[])
  console.log('Chromium: imported the editable scene, moved one independent asset, collision cells preserved.')
}finally{await browser?.close();await server.stop()}
