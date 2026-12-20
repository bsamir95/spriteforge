import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { decode, get } from '../core/raster.js'
import { testServer } from './test-server.js'

const server = await testServer()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page = await browser.newPage({ viewport: { width:1440,height:900 } })
  const call = async (tool,args={}) => {
    const r = await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
    assert.ok(r.ok,r.error?.message)
    return r.result
  }
  const {assetId} = await call('asset.create',{width:16,height:16,name:'Brush smoke'})
  const ref={assetId}
  await call('draw.stroke',{...ref,points:[[3,2]],color:'#ee0000'})
  await page.goto(server.url+'/?asset='+assetId)
  await page.waitForSelector('#canvas[data-ready]')
  const perfect = page.getByRole('button',{name:'Pixel Perfect',exact:true})
  await perfect.click()
  await page.getByRole('button',{name:'Mirror drawing',exact:true}).click()
  await page.getByText('Mirror both axes',{exact:true}).click()
  const board=await page.locator('#board').boundingBox()
  const xInput = page.getByLabel('Mirror X axis',{exact:true})
  const yInput = page.getByLabel('Mirror Y axis',{exact:true})
  const xGuide = page.getByRole('slider',{name:'Vertical mirror guide',exact:true})
  const yGuide = page.getByRole('slider',{name:'Horizontal mirror guide',exact:true})
  const version = async () => page.evaluate(async () => (await import('/app.js')).s.version)
  const beforeGuides = await version()
  assert.equal(await xGuide.getAttribute('aria-valuenow'), '7.5')
  assert.equal(await yGuide.getAttribute('aria-valuenow'), '7.5')
  let startX, startY
  async function holdGuide(guide, dx, dy) {
    const handle = await guide.boundingBox()
    startX = handle.x + handle.width / 2
    startY = handle.y + handle.height / 2
    await page.mouse.move(startX,startY)
    await page.mouse.down()
    await page.mouse.move(startX+dx,startY+dy,{steps:4})
  }
  await holdGuide(xGuide,-3*board.width/16,0)
  await page.mouse.up()
  assert.equal(await xInput.inputValue(), '4.5')
  await holdGuide(yGuide,0,-2.5*board.height/16)
  await page.mouse.up()
  assert.equal(await yInput.inputValue(), '5')
  await holdGuide(xGuide,2*board.width/16,0)
  assert.equal(await xInput.inputValue(), '6.5')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  assert.equal(await xInput.inputValue(), '4.5', 'cancel reverts the UI drag')
  await xGuide.press('ArrowRight')
  assert.equal(await xInput.inputValue(), '5')
  await xInput.fill('4.5'); await xInput.blur()
  assert.equal(await xGuide.getAttribute('aria-valuenow'), '4.5')
  await yGuide.press('Enter')
  assert.equal(await yInput.inputValue(), '')
  assert.equal(await yGuide.getAttribute('aria-valuenow'), '7.5')
  await yInput.fill('5'); await yInput.blur()
  assert.equal(await yGuide.getAttribute('aria-valuenow'), '5')
  assert.equal(await version(),beforeGuides,'adjusting guides must not save the project')
  const move=(x,y)=>page.mouse.move(board.x+(x+.5)*board.width/16,board.y+(y+.5)*board.height/16)
  await move(2,2); await page.mouse.down(); await move(3,2); await move(3,3)
  const ghost=await page.locator('#overlay').evaluate(c=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data))
  const committed=page.waitForResponse(r=>r.request().postDataJSON()?.tool==='draw.stroke')
  await page.mouse.up()
  const response=await committed
  const {args}=response.request().postDataJSON()
  assert.equal(args.pixelPerfect,true)
  assert.equal(args.mirror,'both')
  assert.equal(args.mirrorX,4.5)
  assert.equal(args.mirrorY,5)
  assert.ok((await response.json()).ok)
  const data=decode(Buffer.from((await call('render.preview',ref)).data,'base64'))
  for(let y=0;y<16;y++) for(let x=0;x<16;x++) {
    if (x===3 && y===2) assert.deepEqual(get(data,x,y),[238,0,0,255])
    else assert.equal(get(data,x,y)[3],ghost[4*(y*16+x)+3], 'ghost differs at '+x+','+y)
  }
  assert.equal(ghost[4*(2*16+3)+3],0)
  assert.equal(ghost[4*(8*16+7)+3],255)
  const originalLayer = (await call('asset.inspect',ref)).asset.layers[0].id
  await page.evaluate(async ({ assetId }) => {
    const studio = await import('/app.js')
    const { layerId } = await studio.change('layer.create',{assetId,name:'Moved layer'})
    await studio.change('layer.update',{assetId,layerId,patch:{x:2}})
  }, ref)
  await xGuide.press('Enter')
  assert.equal(await xGuide.getAttribute('aria-valuenow'), '9.5')
  await page.locator('[data-do="selectLayer:'+originalLayer+'"]').click()
  assert.equal(await xGuide.getAttribute('aria-valuenow'), '7.5', 'center follows the selected layer')
  const phone = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true })
  await phone.goto(server.url+'/?asset='+assetId)
  await phone.getByRole('button',{name:'Mirror drawing',exact:true}).tap()
  await phone.getByText('Mirror horizontally',{exact:true}).tap()
  const beforeTouch = await phone.evaluate(async () => (await import('/app.js')).s.version)
  const touchGuide = phone.getByRole('slider',{name:'Vertical mirror guide',exact:true})
  const touchHandle = await touchGuide.boundingBox(), touchBoard = await phone.locator('#board').boundingBox()
  const touchStartAxis = Number(await touchGuide.getAttribute('aria-valuenow'))
  const tx = touchHandle.x + touchHandle.width / 2, ty = touchHandle.y + touchHandle.height / 2
  const cdp = await phone.context().newCDPSession(phone)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx-2*touchBoard.width/16,y:ty}]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await phone.waitForFunction(expected => Number(document.querySelector('#mirror-axis-x').value) === expected,touchStartAxis-2)
  assert.equal(await phone.evaluate(async () => (await import('/app.js')).s.version),beforeTouch)
  await phone.close()
  console.log('Drawing Chromium: desktop and 390px touch drag, cancel, keyboard and numeric sync without a write; exact mirrored pencil preview vs commit.')
} finally { await browser?.close(); await server.stop() }
