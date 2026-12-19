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
  page.on('pageerror',x=>errors.push(x.message))
  await page.goto(server.url)
  const button=name=>page.getByRole('button',{name,exact:true})
  const dialog=page.getByRole('dialog')
  await page.locator('#project').click()
  await button('Open editable project').click()
  const file=resolve(process.argv[2]??'output/caspian-pixels/day/caspian-day.spriteforge')
  await page.locator('input[name=projectFile]').setInputFiles(file)
  await button('Open project').click()
  await page.locator('#project').getByText('Caspian Quay / day').waitFor()
  await button('Environment').click()
  await button('Scene Editor').click()
  await dialog.getByText('Scene preview ready.',{exact:true}).waitFor()
  await dialog.getByLabel('Saved scene',{exact:true}).selectOption({label:'Caspian Quay'})
  const load=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.stage.preview'&&r.request().postDataJSON()?.args?.assetId)
  await button('Open saved scene').click()
  const initial=(await (await load).json()).result.data
  assert.ok(initial.length>1000)
  const tile=(x,y)=>dialog.locator(`[data-stage-cell="${x},${y}"]`)
  await dialog.getByText('Scene preview ready.',{exact:true}).waitFor()
  await dialog.getByLabel('Scene tool',{exact:true}).selectOption('move')
  await tile(3,4).click()
  const moved=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='scene.stage.preview')
  await tile(4,3).click()
  const after=(await (await moved).json())
  assert.ok(after.ok,JSON.stringify(after.error))
  assert.notEqual(after.result.data,initial)
  assert.deepEqual(errors,[])
  console.log('Chromium: opened portable day project, loaded editable scene, moved the lead building and verified different live pixels.')
}finally{
  await browser?.close()
  await server.stop()
}
