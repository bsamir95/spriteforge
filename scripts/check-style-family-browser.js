import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const server = await testServer()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport: { width:1440, height:900 } })
  page.setDefaultTimeout(15000)
  const errors = [], requests = []
  page.on('request', r => {
    if (r.url().endsWith('/api/call') && r.method() === 'POST') requests.push(r.postDataJSON().tool)
  })
  const previewCount = () => requests.filter(tool => tool === 'style_family.previews').length
  const singleCount = () => requests.filter(tool => tool === 'style_family.preview').length
  page.on('pageerror', e => errors.push(e.message))
  const api = async (tool,args={}) => {
    const r = await (await page.request.post(server.url + '/api/call', { data:{tool,args} })).json()
    assert.ok(r.ok, JSON.stringify(r.error))
    return r.result
  }
  const {assetId} = await api('style_family.create', {name:'Linked browser workshop', width:64,height:64,layers:[
    {name:'Roof',paths:[{id:'roof',role:'accent',d:'M12 24 Q20 7 30 10 C36 6 48 10 52 24 H45 V27 Z'}]},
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
  assert.equal(previewCount(),1)
  assert.equal(singleCount(),0)
  const styles=await d.locator('#family-previews [data-style]').evaluateAll(buttons=>buttons.map(b=>b.dataset.style))
  const parity=await Promise.all(styles.map(style=>api('style_family.preview',{assetId,style})))
  assert.deepEqual(before,parity.map(item=>'data:image/png;base64,'+item.data))
  await d.locator('#family-editor path[data-shape=wall]').click({position:{x:30,y:30}})
  assert.equal(await d.getByLabel('Layer and shape',{exact:true}).inputValue(),'wall')
  const circ = d.locator('#family-editor [data-joint="3"]')
  await circ.evaluate(el=>el.scrollIntoView({block:'center'}))
  const box=await circ.boundingBox()
  await d.locator('#family-editor path[data-shape=roof]').evaluate(path => {
    window.roofAttributeEdits = 0
    const observe = new MutationObserver(records => { window.roofAttributeEdits += records.length })
    observe.observe(path, { attributes: true })
  })
  const beforeDragRequests = requests.length
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width/2+22,box.y+box.height/2-16,{steps:4})
  await page.mouse.up()
  assert.equal(requests.length, beforeDragRequests)
  assert.equal(await page.evaluate(() => window.roofAttributeEdits), 0)
  assert.notEqual(await d.getByLabel('Endpoint X offset',{exact:true}).inputValue(),'0')
  await d.getByLabel('Color role',{exact:true}).selectOption('glass')
  await btn('Apply shape edit').click()
  await d.getByText('Shape updated in every style.',{exact:true}).waitFor()
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete && img.naturalWidth).length===5)
  assert.equal(previewCount(),2)
  assert.equal(singleCount(),0)
  assert.equal((await getViews()).filter((png,i)=>png!==before[i]).length,5)
  const family=await api('style_family.inspect',{assetId})
  assert.equal(family.layers[1].paths[0].id,'wall')
  assert.equal(family.layers[1].paths[0].role,'glass')
  assert.match(family.layers[1].paths[0].d,/^M 16 25 L 48 25 L 48 47 L(?! 16 47)/)
  await d.getByLabel('Layer and shape',{exact:true}).selectOption('roof')
  const node = d.getByLabel('Path node',{exact:true})
  assert.equal(await d.locator('#family-editor [data-control="true"]').count(), 3)
  await node.selectOption('1') // Q control
  await d.getByLabel('Endpoint X offset',{exact:true}).fill('2')
  await node.selectOption('4') // C second control
  await d.locator('#family-editor svg').focus()
  await page.keyboard.press('ArrowDown')
  const uncommitted = await api('style_family.inspect',{assetId})
  assert.equal(uncommitted.layers[0].paths[0].d,'M12 24 Q20 7 30 10 C36 6 48 10 52 24 H45 V27 Z')
  await d.getByLabel('Layer and shape',{exact:true}).selectOption('wall')
  assert.equal(await d.getByLabel('Layer and shape',{exact:true}).inputValue(),'roof')
  assert.ok(await btn('Download all styles').isDisabled())
  await d.getByText('Apply or discard the current shape changes first.',{exact:true}).waitFor()
  await node.selectOption('6') // H endpoint, moving Y converts it to L without moving following V endpoint
  await d.getByLabel('Endpoint Y offset',{exact:true}).fill('2')
  await btn('Apply shape edit').click()
  await d.getByText('Shape updated in every style.',{exact:true}).waitFor()
  const reshaped = await api('style_family.inspect',{assetId})
  assert.equal(reshaped.layers[0].paths[0].id,'roof')
  assert.equal(reshaped.layers[0].paths[0].d,'M 12 24 Q 22 7 30 10 C 36 6 48 11 52 24 L 45 26 V 27 Z')
  await btn('Neon').click()
  await btn('Set active style').click()
  await d.getByText('Active style updated.',{exact:true}).waitFor()
  assert.equal((await api('style_family.inspect',{assetId})).activeStyle,'neon')
  const [image]=await Promise.all([page.waitForEvent('download'),btn('Download SVG').click()])
  assert.match(String(await readFile(await image.path())),/<svg/)
  const [all]=await Promise.all([page.waitForEvent('download'),btn('Download all styles').click()])
  const packed=unzipSync(await readFile(await all.path()))
  const names=Object.keys(packed)
  assert.equal(names.filter(n=>n.endsWith('.png')).length,5)
  assert.equal(names.filter(n=>n.endsWith('.svg')).length,5)
  await d.getByLabel('Layer and shape',{exact:true}).selectOption('wall')
  await node.selectOption('0')
  await api('style_family.edit', { assetId, pathId:'wall', role:'shade' })
  await d.getByLabel('Endpoint Y offset',{exact:true}).fill('2')
  await btn('Apply shape edit').click()
  await d.getByText('This family changed in another editor. Review the current shapes and try again.', { exact:true }).waitFor()
  assert.equal((await api('style_family.inspect',{assetId})).layers[1].paths[0].role,'shade')
  assert.deepEqual(errors,[])
  console.log('Style Family performance: 1 request for 5 PNGs per initial load/edit; 0 API requests and 0 unselected path attribute writes during drag.')
  console.log('Style Family Chromium: layer select, endpoint and Q/C controls, staged edits, role, five previews, activation, SVG and pack exports, stale-edit protection.')
} finally { await browser?.close(); await server.stop() }
