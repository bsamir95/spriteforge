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
  const perfect = page.getByRole('button',{name:'Pixel Perfect',exact:true})
  await perfect.click()
  await page.getByRole('button',{name:'Mirror drawing',exact:true}).click()
  await page.getByText('Mirror both axes',{exact:true}).click()
  await page.getByLabel('Mirror X axis',{exact:true}).fill('4.5')
  await page.getByLabel('Mirror X axis',{exact:true}).blur()
  await page.getByLabel('Mirror Y axis',{exact:true}).fill('5')
  await page.getByLabel('Mirror Y axis',{exact:true}).blur()
  const board=await page.locator('#board').boundingBox()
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
  console.log('Drawing Chromium: exact pencil preview vs commit with corner cleanup and both movable axes.')
} finally { await browser?.close(); await server.stop() }
