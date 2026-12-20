import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { bitmap, png, set } from '../core/raster.js'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport:{ width:1440,height:900 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(server.url)
  const toolbar = page.getByRole('button',{name:'Reference image',exact:true})
  await toolbar.click()
  const window = page.locator('#floating-reference')
  const field = key => window.locator('[data-ref=' + key + ']')
  const status = () => window.locator('.reference-status').textContent()
  const file = bitmap(16,16)
  for (let y=0;y<16;y++) for (let x=0;x<16;x++) set(file,x,y,x<8?[22,154,174,255]:[244,179,62,255])
  set(file,0,0,[0,0,0,0])
  const requests = []
  page.on('request',r => { if (r.url().endsWith('/api/call')) requests.push(r.postDataJSON()?.tool) })
  await field('file').setInputFiles({name:'reference-local.png',mimeType:'image/png',buffer:png(file)})
  await window.getByText('reference-local.png',{exact:true}).waitFor()
  const canvas = window.locator('canvas')
  const at = async (x,y) => {
    const r = await canvas.boundingBox()
    await page.mouse.click(r.x+(x+.5)*r.width/16, r.y+(y+.5)*r.height/16)
  }
  await at(0,0)
  assert.equal(await status(),'That pixel is transparent.')
  await at(2,2)
  assert.equal(await status(),'Foreground sampled: #169aae')
  assert.match(await page.locator('.swatch').first().getAttribute('style'),/#169aae/i)
  await field('x').fill('12')
  await field('y').fill('7')
  await field('sample').click()
  assert.equal(await status(),'Foreground sampled: #f4b33e')
  const origZoom = (await canvas.boundingBox()).width
  await field('zoom').focus()
  await page.keyboard.press('End')
  assert.ok((await canvas.boundingBox()).width > origZoom)
  const orig = await window.boundingBox()
  await field('move').focus()
  await page.keyboard.press('ArrowLeft')
  assert.ok((await window.boundingBox()).x < orig.x)
  await field('pin').click()
  assert.equal(await field('pin').getAttribute('aria-pressed'),'true')
  assert.ok(await field('move').isDisabled())
  await field('pin').click()
  const before = await window.boundingBox(), grip = await field('move').boundingBox()
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2)
  await page.mouse.down()
  await page.mouse.move(grip.x+grip.width/2-50,grip.y+grip.height/2+40)
  await page.mouse.up()
  assert.ok((await window.boundingBox()).x < before.x)
  await page.setViewportSize({width:390,height:740})
  const narrow=await window.boundingBox()
  assert.ok(narrow.x>=0 && narrow.x+narrow.width<=390)
  assert.deepEqual(requests,[],'reference interactions must not read or write through the project API')
  await page.setViewportSize({width:1440,height:900})
  await page.screenshot({path:'/tmp/spriteforge-reference.png'})
  await field('close').click()
  assert.equal(await window.count(),0)
  assert.deepEqual(errors,[])
  console.log('Floating Reference Chromium: local PNG, zoom, pointer/keyboard positioning, pin, transparent and RGB sampling, mobile bounds, no project API.')
} finally { await browser?.close(); await server.stop() }
