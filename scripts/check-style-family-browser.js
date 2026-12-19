import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const server = await testServer()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport: { width:1440, height:900 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const api = async (tool,args={}) => {
    const r = await (await page.request.post(server.url + '/api/call', { data:{tool,args} })).json()
    assert.ok(r.ok, JSON.stringify(r.error))
    return r.result
  }
  const {assetId} = await api('style_family.create', {name:'Linked browser workshop', width:64,height:64,layers:[
    {name:'Roof',paths:[{id:'roof',role:'accent',d:'M12 24 L32 10 L52 24 Z'}]},
    {name:'Facade',paths:[{id:'wall',role:'base',d:'M16 25 L48 25 L48 47 L16 47 Z'}]}]})
  await page.goto(server.url+'/?asset='+assetId)
  await page.getByRole('button',{name:'Properties',exact:true}).click()
  await page.getByRole('button',{name:'Style Family',exact:true}).click()
  const d=page.getByRole('dialog'), btn=name=>d.getByRole('button',{name,exact:true})
  const views=d.locator('#family-previews img')
  await views.first().waitFor()
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete && img.naturalWidth).length===5)
  const getViews=()=>views.evaluateAll(images=>images.map(img=>img.src))
  const before=await getViews()
  await d.locator('#family-editor path[data-shape=wall]').click({position:{x:30,y:30}})
  assert.equal(await d.getByLabel('Layer and shape',{exact:true}).inputValue(),'wall')
  const circ = d.locator('#family-editor circle')
  await circ.evaluate(el=>el.scrollIntoView({block:'center'}))
  const box=await circ.boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width/2+22,box.y+box.height/2-16,{steps:4})
  await page.mouse.up()
  assert.notEqual(await d.getByLabel('Endpoint X offset',{exact:true}).inputValue(),'0')
  await d.getByLabel('Color role',{exact:true}).selectOption('glass')
  await btn('Apply shape edit').click()
  await d.getByText('Shape updated in every style.',{exact:true}).waitFor()
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete && img.naturalWidth).length===5)
  assert.equal((await getViews()).filter((png,i)=>png!==before[i]).length,5)
  const family=await api('style_family.inspect',{assetId})
  assert.equal(family.layers[1].paths[0].id,'wall')
  assert.equal(family.layers[1].paths[0].role,'glass')
  assert.match(family.layers[1].paths[0].d,/^M 16 25 L 48 25 L 48 47 L(?! 16 47)/)
  await btn('Neon').click()
  await btn('Set active style').click()
  await d.getByText('Active style updated.',{exact:true}).waitFor()
  assert.equal((await api('style_family.inspect',{assetId})).activeStyle,'neon')
  const [image]=await Promise.all([page.waitForEvent('download'),btn('Download SVG').click()])
  assert.match(String(await readFile(await image.path())),/<svg/)
  await api('style_family.edit', { assetId, pathId:'wall', role:'shade' })
  await d.getByLabel('Endpoint Y offset',{exact:true}).fill('2')
  await btn('Apply shape edit').click()
  await d.getByText('This family changed in another editor. Review the current shapes and try again.', { exact:true }).waitFor()
  assert.equal((await api('style_family.inspect',{assetId})).layers[1].paths[0].role,'shade')
  assert.deepEqual(errors,[])
  console.log('Style Family Chromium: layer select, endpoint deformation, role, five previews, activation, SVG export and stale-edit protection.')
} finally { await browser?.close(); await server.stop() }
