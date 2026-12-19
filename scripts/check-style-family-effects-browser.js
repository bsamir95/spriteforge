import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { PNG } from 'pngjs'
import { testServer } from './test-server.js'

const server=await testServer()
let browser
try {
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:950}})
  const errors=[],external=[],calls=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.url().startsWith(server.url)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url())})
  page.on('response',r=>{if(r.url().endsWith('/api/call')&&r.request().method()==='POST')calls.push(r.request().postDataJSON().tool)})
  await page.goto(server.url)
  const button=name=>page.getByRole('button',{name,exact:true})
  const start=async()=>{
    await button('New asset').click()
    await button('Import SVG as linked styles').click()
  }
  const dl=async()=>{
    const [download]=await Promise.all([page.waitForEvent('download'),button('Download all styles').click()])
    return readFile(await download.path())
  }
  const fixture=await readFile(new URL('../public/style-family-example.svg',import.meta.url),'utf8')
  const state=await page.evaluate(async source=>{
    const {importStyleSVG}=await import('/style-svg-import.js')
    const valid=importStyleSVG(source,{longEdge:96})
    const invalid=[
      source.replace('<feGaussianBlur stdDeviation="1.8"/>','<feImage href="https://example.com/a.png"/>'),
      source.replace('clip-path="url(#lens)"','clip-path="url(https://example.com/f.svg#lens)"'),
      source.replace('mask-type="alpha"','mask-type="unknown"'),
      source.replace('font-family="Inter"','font-family="unknown"'),
      source.replace('SAHİL','SA<tspan>Hİ</tspan>L'),
      source.replace('feGaussianBlur stdDeviation="1.8"','feGaussianBlur stdDeviation="17"'),
    ]
    let count=0
    for(const input of invalid)try{importStyleSVG(input,{longEdge:96})}catch{count++}
    return {valid,count}
  },fixture)
  assert.equal(state.count,6)
  assert.equal(state.valid.layers[0].paths[0].effects.mask.mode,'alpha')
  assert.equal(state.valid.layers[0].paths[1].effects.blur,1.8)
  assert.equal(state.valid.layers[1].paths[1].effects.shadow.dy,2)
  assert.equal(state.valid.layers[1].paths[3].effects.clip.units,'objectBoundingBox')
  assert.equal(state.valid.layers[2].paths.length,5)
  assert.ok(state.valid.layers[2].paths.every(p=>p.lettering&&/^[MCQL]/.test(p.d)))
  await start()
  await page.locator('input[name=styleSVG]').setInputFiles({name:'unsupported.svg',mimeType:'image/svg+xml',
    buffer:Buffer.from(fixture.replace('<feGaussianBlur stdDeviation="1.8"/>','<feImage href="https://example.com/a.png"/>'))})
  await button('Import linked styles').click()
  await page.getByText('SVG clip, mask or filter uses a feature this importer does not support.').waitFor()
  assert.equal(calls.filter(x=>x==='style_family.create').length,0)
  await page.getByRole('checkbox',{name:'Use the included Glass Harbor example instead'}).check()
  assert.ok(await page.locator('input[name=styleSVG]').isDisabled())
  await page.getByRole('spinbutton',{name:'Long edge · px'}).fill('96')
  await button('Import linked styles').click()
  await page.getByRole('heading',{name:'Style Family',exact:true}).waitFor()
  assert.equal(calls.filter(x=>x==='style_family.create').length,1)
  await page.waitForFunction(()=>[...document.querySelectorAll('#family-previews img')].filter(img=>img.complete&&img.naturalWidth).length===5)
  const before=await dl(), files=unzipSync(before)
  for(const style of ['flat','cartoon','wash','ink','neon']){
    const svg=Buffer.from(files['svg/'+style+'.svg']).toString()
    assert.match(svg,/<clipPath/)
    assert.match(svg,/<mask .*mask-type="alpha"/)
    assert.match(svg,/<feGaussianBlur stdDeviation="1.8"/)
    assert.match(svg,/<feOffset .*dy="2"/)
    assert.doesNotMatch(svg,/<text\b|href=/)
    if(style==='neon')assert.match(svg,/<title>Lettering<\/title><path [^>]+fill="#73f6ec"/)
  }
  const png=PNG.sync.read(Buffer.from(files['png/flat.png']))
  const px=(x,y)=>Array.from(png.data.slice((y*png.width+x)*4,(y*png.width+x)*4+4))
  assert.deepEqual(px(0,0),[0,0,0,0])
  assert.ok(px(80,25)[3]>80&&px(80,25)[3]<160,'alpha masked light')
  assert.ok(px(36,14)[3]>0&&px(36,14)[3]<255,'soft halo')
  assert.ok(px(46,24)[3]>245,'lamp lens center')
  assert.equal(px(88,44)[3],0)
  assert.ok(px(46,64)[3]>245,'tower body')
  assert.ok(px(48,79)[3]>0&&px(48,79)[3]<200,'cast shadow outside base')
  await page.getByLabel('Layer and shape').selectOption('svg-shape-3')
  await page.getByLabel('Horizontal offset').fill('3')
  await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='style_family.previews'),button('Apply shape edit').click()])
  const after=unzipSync(await dl())
  for(const style of ['flat','cartoon','wash','ink','neon'])
    assert.notDeepEqual(after['png/'+style+'.png'],files['png/'+style+'.png'])
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
  if(process.env.SPRITEFORGE_EFFECT_PROOF){
    await mkdir(process.env.SPRITEFORGE_EFFECT_PROOF,{recursive:true})
    await writeFile(process.env.SPRITEFORGE_EFFECT_PROOF+'/family-10.zip',before)
  }
  console.log('Chromium: one built-in example from a blank entry, SVG clip/alpha mask/blur/drop shadow/lettering, PNG pixels, five PNG+SVG exports, and one shape edit updates all five styles.')
} finally {
  await browser?.close()
  await server.stop()
}
