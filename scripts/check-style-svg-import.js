import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const server=await testServer()
let browser
try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:940}})
  const errors=[],offsite=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',r=>{ if(!r.url().startsWith(server.url)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))offsite.push(r.url()) })
  const calls=[]
  page.on('response',r=>{
    if(r.url().endsWith('/api/call')&&r.request().method()==='POST')calls.push(r.request().postDataJSON().tool)
  })
  await page.goto(server.url)
  const button=(name)=>page.getByRole('button',{name,exact:true})
  const launch=async()=>{
    await button("New asset").click()
    await button('Import SVG as linked styles').click()
  }
  await launch()
  const chooser=page.locator('input[name=styleSVG]')
  await chooser.setInputFiles({name:'raster.svg',mimeType:'image/svg+xml',
    buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="10" height="10" href="sample.png"/></svg>')})
  await button('Import linked styles').click()
  await page.getByText(/SVG uses features not supported/).waitFor()
  assert.equal(calls.filter(n=>n==='style_family.create').length,0)
  const drawing=await readFile(new URL('../tests/fixtures/style-svg/cedar-workbench.svg',import.meta.url))
  await chooser.setInputFiles({name:'cedar-workbench.svg',mimeType:'image/svg+xml',buffer:drawing})
  await page.getByRole('spinbutton',{name:'Long edge · px'}).fill('80')
  await button('Import linked styles').click()
  await page.getByRole('heading',{name:'Style Family',exact:true}).waitFor()
  assert.equal(calls.filter(n=>n==='style_family.create').length,1)
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete&&img.naturalWidth).length===5)
  const [evt]=await Promise.all([page.waitForEvent('download'),button('Download all styles').click()])
  const zip=unzipSync(await readFile(await evt.path()))
  const meta=JSON.parse(Buffer.from(zip['asset.json']))
  assert.deepEqual(meta.canvas,{width:80,height:64})
  assert.deepEqual(meta.pivot.px,[40,56])
  assert.equal(meta.styles.length,5)
  assert.match(Buffer.from(zip['svg/cartoon.svg']).toString(),/<title>Worktop and brass details<\/title>/)
  assert.deepEqual(offsite,[])
  assert.deepEqual(errors,[])
  console.log('Chromium: local SVG from a blank entry, retained groups and aspect, 5 variants in one ZIP, unsupported image refused without writes or network.')
}finally{await browser?.close();await server.stop()}
