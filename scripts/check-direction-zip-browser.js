import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { eightCharacterDirections } from '../core/direction-set.js'
import { bitmap, png, set } from '../core/raster.js'
import { testServer } from './test-server.js'

const fixture = new Engine(':memory:')
const call = (tool,args) => {
  const response = fixture.call(tool,args)
  assert.ok(response.ok, tool + ': ' + response.error?.message)
  return response.result
}
let zipped
try {
  const views = Object.fromEntries(eightCharacterDirections.map(d=>[d,{kind:'blank'}]))
  const original = call('character.create_direction_set',{name:'Tall fixture',views,width:512,height:512})
  for (const [i,assetId] of Object.values(original.directionSet.members).entries())
    call('draw.set_pixel',{assetId,x:250,y:260,color:'#ab29' + (64+i).toString(16)})
  zipped = call('character.export_direction_set',{assetId:original.assetId,columns:1})
  assert.deepEqual(zipped.metadata.size,[512,4096])
} finally { fixture.store.db.close() }

const bytes = Buffer.from(zipped.data,'base64')
const large = Buffer.from(unzipSync(bytes)['sheet.png'])
const server = await testServer()
let browser
try {
  browser = await chromium.launch({ executablePath:process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({viewport:{width:1440,height:940}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  const button = name=>page.getByRole('button',{name,exact:true})
  await page.goto(server.url)
  await page.waitForSelector('canvas')
  const largeGeneric = await page.evaluate(async base64=>{
    const { api } = await import('/app.js')
    try { await api('image.import',{name:'Large generic PNG',png:base64}); return '' }
    catch(error) { return error.message }
  },large.toString('base64'))
  assert.match(largeGeneric,/Invalid or oversized PNG/)

  await page.locator('[data-do=importMenu]').click()
  await button('Import directional animation ZIP').click()
  await page.getByText('This import is flattened:',{exact:false}).waitFor()
  await page.getByRole('textbox',{name:'Character name (optional)'}).fill('Tall eight-view return')
  await page.locator('input[name=directionArchive]').setInputFiles({name:'tall-directions.zip',mimeType:'application/zip',buffer:bytes})
  const posted = (tool) => page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().method()==='POST'&&r.request().postDataJSON().tool===tool)
  const request = posted('character.import_direction_set')
  await button('Import directions').click()
  const imported = await (await request).json()
  assert.ok(imported.ok,imported.error?.message)
  assert.equal(imported.result.flattened,true)
  assert.deepEqual(Object.keys(imported.result.directionSet.members),eightCharacterDirections)
  for (const asset of imported.result.assets) {
    assert.match(asset.name,/^Tall eight-view return/)
    assert.equal(asset.width,512)
    assert.equal(asset.height,512)
  }
  await page.waitForFunction(async () => (await import('/app.js')).s.mode === 'animation')
  await page.keyboard.press('Escape')
  await page.locator('dialog[open]').waitFor({state:'hidden'})

  const p=bitmap(32,32)
  set(p,4,4,[255,120,80,255])
  await page.evaluate(async base64=>{
    const {api,select,load,action}=await import('/app.js')
    const {result}=await api('image.import',{name:'Legacy PNG',png:base64})
    select(result.assetId); await load(); await action('restoreSheet')
  },png(p).toString('base64'))
  const metadata={width:32,height:32,scale:1,frames:[{
    id:'fixture',rect:[0,0,32,32],sourceSize:[32,32],trim:[0,0,32,32],duration:150,tag:'idle',rotated:false,
  }]}
  await page.locator('input[name=metadataFile]').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(metadata))})
  const prior=posted('spritesheet.restore')
  await button('Restore animation').click()
  const legacy=await (await prior).json()
  assert.ok(legacy.ok,legacy.error?.message)
  assert.equal(legacy.result.asset.width,32)
  assert.deepEqual(errors,[])
  console.log('Chromium: actual 512×4096 directional ZIP restores all eight flattened views; generic PNG limit and legacy PNG+JSON restore preserved.')
} finally { await browser?.close(); await server.stop() }
