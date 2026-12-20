import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { bitmap, decode, png, set, get } from '../core/raster.js'
import { testServer } from './test-server.js'

const server=await testServer()
let browser
try {
  browser=await chromium.launch({ executablePath:process.env.SPRITEFORGE_BROWSER_PATH || undefined })
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const call=async (tool,args={})=>{
    const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const image=bitmap(24,16)
  for(let y=0;y<16;y++)for(let x=0;x<24;x++) {
    const edge=Math.min(x,y,23-x,15-y), topLeft=x<=23-x || y<=15-y
    if ((x===0||x===23)&&(y===0||y===15)) continue
    const rgb=edge===0?[57,40,42]:edge===1?topLeft?[195,137,77]:[148,89,60]
      :edge===2?topLeft?[244,188,107]:[193,126,72]:edge===3?[91,58,50]:[48,81,87]
    set(image,x,y,[...rgb,255])
  }
  const original=png(image)
  const {assetId}=(await call('image.import',{name:'Amberwood dialog panel',png:original.toString('base64')})).result
  const version=async()=> (await call('workspace.inspect')).version
  const before=await version()
  await page.goto(server.url+'/?asset='+assetId)
  await page.getByRole('button',{name:'Properties',exact:true}).click()
  await page.getByRole('button',{name:'9-Slice panel',exact:true}).click()
  const d=page.getByRole('dialog'), button=name=>d.getByRole('button',{name,exact:true})
  await d.getByText('Preview ready. Save margins before exporting.',{exact:true}).waitFor()
  assert.equal(await version(),before)
  await d.getByLabel('Left',{exact:true}).fill('20')
  await d.getByText('Margins must leave at least one center pixel on both source and target.',{exact:true}).waitFor()
  assert.ok(await button('Save margins').isDisabled())
  await d.getByLabel('Left',{exact:true}).fill('4')
  await d.getByLabel('Right',{exact:true}).fill('5')
  await d.getByLabel('Top',{exact:true}).fill('3')
  await d.getByLabel('Bottom',{exact:true}).fill('4')
  await d.getByLabel('Target width',{exact:true}).fill('66')
  await d.getByLabel('Target height',{exact:true}).fill('41')
  await d.getByText('Preview ready. Save margins before exporting.',{exact:true}).waitFor()
  assert.ok(await button('Download 9-Slice ZIP').isDisabled())
  assert.equal(await d.locator('.nine-guide').count(),4)
  const resized=await d.locator('#nine-result').getAttribute('src')
  const rendered=decode(Buffer.from(resized.split(',')[1],'base64'))
  assert.deepEqual([rendered.w,rendered.h],[66,41])
  assert.deepEqual(get(rendered,0,0),get(image,0,0))
  assert.deepEqual(get(rendered,65,40),get(image,23,15))
  assert.equal(await version(),before)
  await button('Save margins').click()
  await d.getByText('Saved margins. Ready to export.',{exact:true}).waitFor()
  assert.equal(await version(),before+1)
  const saved=await call('asset.inspect',{assetId})
  assert.deepEqual(saved.result.asset.nineSlice,[4,3,5,4])
  for(const target of ['godot','phaser','css']){
    await d.getByLabel('Export target',{exact:true}).selectOption(target)
    const [file]=await Promise.all([page.waitForEvent('download'),button('Download 9-Slice ZIP').click()])
    assert.equal(file.suggestedFilename(),'spriteforge-nine-slice-'+target+'.zip')
    const zip=unzipSync(await readFile(await file.path()))
    assert.deepEqual(JSON.parse(Buffer.from(zip['nine-slice.json'])).target,{width:66,height:41})
    assert.deepEqual(decode(Buffer.from(zip['panel.png'])).data,image.data)
  }
  await button('Close').click()
  await page.getByRole('button',{name:'9-Slice panel',exact:true}).click()
  await d.getByText('Saved margins. Ready to export.',{exact:true}).waitFor()
  assert.equal(await d.getByLabel('Right',{exact:true}).inputValue(),'5')
  await page.setViewportSize({width:390,height:740})
  const box=await d.boundingBox()
  assert.ok(box.x>=0 && box.x+box.width<=390)
  await page.setViewportSize({width:1440,height:900})
  assert.deepEqual(errors,[])
  await d.getByLabel('Target width',{exact:true}).fill('66')
  await d.getByLabel('Target height',{exact:true}).fill('41')
  await d.getByText('Saved margins. Ready to export.',{exact:true}).waitFor()
  const originalWidth=(await d.locator('#nine-source').boundingBox()).width
  const resizedWidth=(await d.locator('#nine-result').boundingBox()).width
  assert.equal(originalWidth/24,resizedWidth/66,'both views use the same pixel scale')
  const screenshot=process.argv[2] ?? 'output/playwright/spriteforge-nine-slice.png'
  await mkdir(dirname(screenshot),{recursive:true})
  await d.screenshot({path:screenshot,animations:'disabled'})
  await call('asset.update',{assetId,patch:{tags:['concurrent edit']}})
  await d.getByLabel('Target width',{exact:true}).fill('67')
  await d.getByText('Project conflict',{exact:true}).waitFor()
  assert.ok(await button('Save margins').isDisabled())
  assert.ok(await button('Download 9-Slice ZIP').isDisabled())
  console.log('9-Slice Chromium: UI guides, invalid margins, read-only preview, exact corners, one save, three ZIP targets.')
} finally { await browser?.close(); await server.stop() }
