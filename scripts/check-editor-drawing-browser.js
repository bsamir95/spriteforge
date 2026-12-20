import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { decode, get } from '../core/raster.js'
import { testServer } from './test-server.js'

const server = await testServer()
let browser, page
const output = process.argv[2] ?? 'output/editor-drawing'
const errors=[]
const action = (key, inPage=page) => inPage.locator('[data-do="' + key + '"]')
const button = (name, inPage=page) => inPage.getByRole('button',{name,exact:true})
const app = (fn,args) => page.evaluate(async ([fn,args])=>(await import('/app.js'))[fn](...args),[fn,args])
const selected = () => page.evaluate(async()=>{const {s}=await import('/app.js');return [s.id,s.version]})
const waitForCall = tool => page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().method()==='POST'&&r.request().postDataJSON().tool===tool)
async function completed(response) {
  const event = await response, payload=await event.json()
  assert.ok(payload.ok,payload.error?.message)
  await page.waitForFunction(async expected=>(await import('/app.js')).s.version>=expected,payload.version)
  return [event.request().postDataJSON().args,payload]
}
async function pixels(id,frame=0) {
  const path=await app('preview',[id,frame])
  const response=await page.request.get(server.url+path)
  assert.ok(response.ok())
  return decode(await response.body())
}
const opacity=(bitmap,x,y)=>get(bitmap,x,y)[3]
try {
  await mkdir(output,{recursive:true})
  browser=await chromium.launch({ executablePath:process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  page=await browser.newPage({viewport:{width:1440,height:960}})
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(server.url)
  await page.waitForSelector('#canvas[data-ready]')
  await button('New asset').click()
  await button('New canvas').click()
  const dialog=page.locator('dialog[open]')
  await dialog.getByLabel('Asset name').fill('Pixel drawing editor proof')
  await dialog.locator('[name=width]').fill('16')
  await dialog.locator('[name=height]').fill('16')
  const created=waitForCall('asset.create')
  await button('Create',dialog).click()
  const [, data]=await completed(created)
  const id=data.result.assetId
  await page.waitForFunction(expected=>document.querySelector('#canvas').dataset.ready?.includes(expected),id)
  assert.equal((await selected())[0],id)
  const canvas=page.locator('#canvas')
  async function stroke(points){
    const box=await canvas.boundingBox()
    const xy=([x,y])=>[box.x+(x+.5)*box.width/16,box.y+(y+.5)*box.height/16]
    const request=waitForCall('draw.stroke')
    await page.mouse.move(...xy(points[0]))
    await page.mouse.down()
    for(const point of points.slice(1)) await page.mouse.move(...xy(point))
    await page.mouse.up()
    return completed(request)
  }
  await action('tool:pencil').click()
  await action('pixelPerfect').click()
  const [, v1]=await stroke([[3,3],[4,3],[4,4]])
  let current=await pixels(id)
  assert.equal(opacity(current,3,3),255)
  assert.equal(opacity(current,4,4),255)
  assert.equal(opacity(current,4,3),0,'Pixel Perfect should remove the L elbow')
  await action('mirror').click()
  await action('mirrorMode:both').click()
  await page.locator('#mirror-axis-x').fill('6.5');await page.locator('#mirror-axis-x').press('Tab')
  await page.locator('#mirror-axis-y').fill('7');await page.locator('#mirror-axis-y').press('Tab')
  const [mirrored, v2]=await stroke([[2,5]])
  assert.equal(mirrored.mirror,'both')
  assert.equal(v2.version,v1.version+1)
  current=await pixels(id)
  for(const xy of [[2,5],[11,5],[2,9],[11,9]]) assert.equal(opacity(current,...xy),255,xy.join(','))
  await action('mirror').click()
  await action('mirrorMode:none').click()

  await action('properties').click()
  await action('pixelEffects').click()
  const effects=page.getByRole('dialog',{name:'Pixel effects',exact:true})
  await effects.getByLabel('Effect').selectOption('outline')
  const before=(await selected())[1]
  const preview=waitForCall('pixel_effect.preview')
  await button('Preview effect',effects).click()
  const [, shown]=await completed(preview)
  assert.equal(shown.version,before)
  await effects.getByAltText('Effect preview').waitFor()
  const save=waitForCall('pixel_effect.apply')
  await button('Create effect copy',effects).click()
  const [, copy]=await completed(save)
  assert.notEqual(copy.result.assetId,id)
  assert.equal(copy.version,before+1)
  assert.deepEqual((await pixels(id)).data,current.data)
  assert.notDeepEqual((await pixels(copy.result.assetId)).data,current.data)

  await effects.waitFor({state:'hidden'})
  await app('select',[id])
  await app('load',[])

  await action('animation').click()
  // Frame construction is setup via the same public API; onion controls below
  // use real UI interactions and must not change project revisions.
  await app('change',['timeline.frame',{assetId:id,index:0,action:'duplicate'}])
  await app('change',['timeline.frame',{assetId:id,index:1,action:'duplicate'}])
  const [,beforeGhosts]=await selected()
  await action('frame:1').click()
  await action('onion').click()
  await action('onionSettings').click()
  await dialog.getByLabel('Previous ghosts (red)').fill('1')
  await dialog.getByLabel('Next ghosts (blue)').fill('1')
  await dialog.getByLabel('Ghost opacity %').fill('43')
  await button('Apply',dialog).click()
  const previous=page.locator('#onion .onion-previous[data-frame="0"]')
  const next=page.locator('#onion .onion-next[data-frame="2"]')
  await previous.waitFor();await next.waitFor()
  assert.equal(await previous.evaluate(n=>n.style.opacity),'0.43')
  assert.equal(await next.evaluate(n=>n.style.opacity),'0.43')
  assert.equal((await selected())[1],beforeGhosts)
  await page.screenshot({ path:output+'/onion.png' })

  await action('frameSfx').click()
  const beforeSfx=(await selected())[1]
  const soundPreview=waitForCall('sfx.preview')
  await page.locator('#sfx-generate').click()
  const [, sound]=await completed(soundPreview)
  assert.equal(sound.version,beforeSfx)
  assert.equal(Buffer.from(sound.result.data,'base64').subarray(0,4).toString(),'RIFF')
  await page.waitForFunction(()=>{const a=document.querySelector('#sfx-audio');return a && !a.hidden && a.readyState>=1})
  const assigned=waitForCall('sfx.assign_frame')
  await button('Assign sound to frame',dialog).click()
  const [, frameSound]=await completed(assigned)
  assert.equal(frameSound.version,beforeSfx+1)
  assert.equal(frameSound.result.sfx.preset,'stone-impact')

  const phone=await browser.newPage({viewport:{width:390,height:844}})
  phone.on('pageerror',error=>errors.push(error.message))
  await phone.addInitScript(()=>localStorage.setItem('spriteforge.preferences', JSON.stringify({language:'az'})))
  await phone.goto(server.url)
  await phone.waitForSelector('#canvas[data-ready]')
  assert.equal(await phone.evaluate(()=>document.documentElement.lang),'az')
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=390))
  await phone.screenshot({path:output+'/az-mobile.png'})
  await phone.close()
  assert.deepEqual(errors,[])
  console.log('Chromium: blank canvas, 1px Pixel Perfect corner, custom both-axis pixels, onion controls/revision, local WAV preview and frame assignment, immutable effect preview + one-copy revision, AZ 390px.')
} finally {
  try { await browser?.close() } finally { await server.stop() }
}
