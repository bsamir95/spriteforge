import assert from 'node:assert/strict'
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
  assert.doesNotMatch(await d.getByLabel('Scene player',{exact:true}).locator('option:checked').innerText(),/Test avatar/)
  assert.ok(!before.scene.blocked.some(([x,y])=>x===9&&y===3))
  assert.ok(before.scene.blocked.some(([x,y])=>x===10&&y===3))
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
