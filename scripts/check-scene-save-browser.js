import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
import { makeSceneDemo } from './fixtures/scene-editor/demo.js'

const server=await testServer()
let browser
try {
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:950}})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const api=async(tool,args={})=>{
    const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
    assert.ok(r.ok,tool+': '+r.error?.message)
    return r
  }
  const {scene}=await makeSceneDemo({call:api})
  const {result:original}=await api('scene.stage.save',{scene,name:'Quay revision test'})
  const d=page.getByRole('dialog')
  const b=(name,root=page)=>root.getByRole('button',{name,exact:true})
  const select=d.getByLabel('Saved scene',{exact:true})
  await page.goto(server.url)
  const editor=async()=>{
    await b('Environment').click()
    await b('Scene Editor').click()
    await d.getByText('Scene preview ready.',{exact:true}).waitFor()
  }
  const capture=async(tool,fn)=>{
    const response=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
    await fn()
    const j=await (await response).json()
    assert.ok(j.ok,tool+': '+j.error?.message)
    return j
  }
  const open=async id=>{
    await select.selectOption(id)
    return (await capture('scene.stage.preview',()=>b('Open saved scene',d).click())).result
  }
  const block=async cell=>{
    await d.getByLabel('Scene tool',{exact:true}).selectOption('blocked')
    const {result}=await capture('scene.stage.preview',()=>d.locator('[data-stage-cell="'+cell+'"]').click())
    await d.getByText('Scene preview ready.',{exact:true}).waitFor()
    return result.scene
  }
  await editor()
  assert.ok(!await b('Save scene as copy',d).isVisible())
  const loaded=await open(original.assetId)
  assert.deepEqual(loaded.scene,scene)
  await d.getByText('Editing Quay revision test. Save updates this scene; Save as copy makes a separate scene.').waitFor()
  const updated=await block('3,4')
  await d.getByLabel('Scene name',{exact:true}).fill('Quay updated')
  const {result:changed}=await capture('scene.stage.save',()=>b('Save scene',d).click())
  assert.equal(changed.assetId,original.assetId)
  await d.getByText('Saved changes to this scene.',{exact:true}).waitFor()
  assert.deepEqual(await select.locator('option').allTextContents(),['Quay updated'])
  assert.deepEqual((await open(original.assetId)).scene,updated)
  const copyScene=await block('4,4')
  const {result:copy}=await capture('scene.stage.save',()=>b('Save scene as copy',d).click())
  assert.notEqual(copy.assetId,original.assetId)
  await d.getByText('Scene copy saved.',{exact:true}).waitFor()
  assert.deepEqual(await select.locator('option').allTextContents(),['Quay updated','Quay updated · Copy'])
  assert.equal(await select.inputValue(),copy.assetId)
  assert.deepEqual((await open(copy.assetId)).scene,copyScene)
  assert.deepEqual((await open(original.assetId)).scene,updated)
  await b('Close',d).click()
  await api('history.undo')
  await api('history.undo')
  await page.reload()
  await editor()
  assert.deepEqual(await select.locator('option').allTextContents(),['Quay revision test'])
  assert.deepEqual((await open(original.assetId)).scene,scene)
  assert.deepEqual(errors,[])
  console.log('Chromium: Save updates the selected scene ID, Save as copy adds a separate visible entry, and Undo restores the original without changing the map.')
}finally{await browser?.close();await server.stop()}
