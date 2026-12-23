import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const positional=process.argv.slice(2).filter(v=>v!=='--organic')
const organic=process.argv.includes('--organic')
const output=resolve(positional[0]??'output/terrain-brush-browser')
const manifest=resolve(positional[1]??'sample/asset-production-pro/pilot8-terrain-variants/browser-manifest.json')
const material=JSON.parse(await readFile(manifest,'utf8'))
await mkdir(output,{recursive:true})
const grid=['0000000','0000000','0000000','0000000','0000000','0000000','0000000']
const server=await testServer()
let browser
try {
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 const errors=[]; page.on('pageerror',e=>errors.push(e.message))
 const d=page.getByRole('dialog'),button=name=>d.getByRole('button',{name,exact:true})
 const ready=()=>d.getByText('Preview ready.',{exact:true}).waitFor()
 const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
 async function open(p=page,az=false){
  await p.getByRole('button',{name:az?'Mühit':'Environment',exact:true}).click()
  await p.getByRole('dialog').getByRole('button',{name:az?'Tayl dəsti yaradıcısı':'Tileset Creator',exact:true}).click()
  await p.getByRole('dialog').getByText(az?'Önizləmə hazırdır.':'Preview ready.',{exact:true}).waitFor()
 }
 await page.goto(server.url);await open()
 const originalVersion=(await call('workspace.inspect')).version
 await d.getByText('Edit map rows (0 or 1)',{exact:true}).click()
 const rows=d.locator('[name=terrainRows]'),brush=d.locator('[name=terrainBrush]'),radius=d.locator('[name=terrainRadius]')
 await rows.fill(grid.join('\n'))
 await d.getByText('Build atlas from two PNG tiles',{exact:true}).click()
 await d.getByText('Reduce repeated textures',{exact:true}).click()
 for(const [field,value] of Object.entries({baseForeground:material.foreground,baseBackground:material.background,foregroundVariantPngs:material.foregroundVariants,backgroundVariantPngs:material.backgroundVariants})){
  await d.locator('[name='+field+']').setInputFiles([value].flat().map(p=>resolve(dirname(manifest),p)))
 }
 if (organic) {
  await d.getByText('Natural material boundary',{exact:true}).click()
  await d.locator('[name=baseBoundaryStrength]').selectOption({value:'2'})
  await d.locator('[name=baseBoundarySeed]').fill('418')
 }
 const generate=button('Generate 47-tile atlas')
 await page.waitForFunction(()=>!document.querySelector('[data-terrain=baseTiles]').disabled)
 await generate.click();await ready()
 const preview=d.locator('#terrain-preview img'),baseImage=await preview.getAttribute('src')
 const cell=(x,y)=>d.locator('[data-terrain-cell="'+x+','+y+'"]')
 const exact=async rowsExpected=>{assert.equal(await rows.inputValue(),rowsExpected.join('\n'));await ready()}
 await brush.selectOption('draw');await radius.selectOption({value:'2'})
 await cell(3,3).click();await exact(['0000000','0001000','0011100','0111110','0011100','0001000','0000000'])
 const painted=await preview.getAttribute('src');assert.notEqual(painted,baseImage)
 await brush.selectOption('inspect');await cell(3,3).click()
 const note=d.locator('#terrain-inspection')
 const noteText=await note.innerText();assert.match(noteText,/Automatic tile \d+ · column 4, row 4 · Mask 255/)
 assert.ok(await button('Download tileset ZIP').isEnabled())
 assert.equal(await preview.getAttribute('src'),painted)
 await d.locator('[name=terrainBrush]').evaluate(el=>el.scrollIntoView({block:'start'}))
 await page.screenshot({path:join(output,'desktop-diamond-inspection.png')})
 await brush.selectOption('fillErase');await cell(3,3).click();await exact(grid)
 assert.equal(await preview.getAttribute('src'),baseImage)
 await button('Undo map stroke').click();await ready();assert.equal(await preview.getAttribute('src'),painted)
 await button('Undo map stroke').click();await ready();assert.equal(await preview.getAttribute('src'),baseImage)
 await brush.selectOption('draw');await radius.selectOption({value:'1'})
 // Real drag across a skipped cell; diamond stamps expand the whole path and clip to edge.
 await cell(0,0).scrollIntoViewIfNeeded()
 const p=await cell(0,0).boundingBox(),q=await cell(2,0).boundingBox()
 assert.equal(await radius.inputValue(),'1')
 await page.mouse.move(p.x+p.width/2,p.y+p.height/2);await page.mouse.down();await page.mouse.move(q.x+q.width/2,q.y+q.height/2);await page.mouse.up()
 const path=['1111000','1110000',...grid.slice(2)]
 await exact(path)
 await brush.selectOption('fill');await cell(6,6).click();await exact(grid.map(()=> '1111111'))
 await button('Undo map stroke').click();await exact(path)
 const [download]=await Promise.all([page.waitForEvent('download'),button('Download tileset ZIP').click()])
 const files=unzipSync(await readFile(await download.path())),map=JSON.parse(Buffer.from(files['map.json'])),meta=JSON.parse(Buffer.from(files['tileset.json']))
 assert.deepEqual(map.grid,path);assert.equal(meta.authored.distribution,'neighbor')
 if (organic) {assert.equal(meta.authored.boundary?.mode,'organic');assert.equal(meta.authored.boundary?.strength,2);assert.equal(meta.authored.boundary?.seed,418)}
 assert.equal((await call('workspace.inspect')).version,originalVersion,'Preview, paint, inspect and ZIP are nonmutating')
 const saveResponse=page.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().postDataJSON()?.tool==='tileset.save')
 await button('Save editable tileset').click()
 const saved=await(await saveResponse).json(); assert.ok(saved.ok)
 await d.getByText('Editable tileset saved to Asset Library.',{exact:true}).waitFor()
 const id=saved.result.assetId
 const stored=await call('tileset.preview',{assetId:id});assert.deepEqual(stored.result.map.grid,path)
 assert.deepEqual(stored.result.map.cells,map.cells)
 assert.deepEqual(stored.result.tileset.authored?.boundary,meta.authored.boundary)
 assert.equal(stored.result.map.sha256.rgba,map.sha256.rgba)
 // Same published tool can reproduce the UI's edits from blank using shared brush geometry.
 const other=await call('tileset.save',{assetId:id,grid})
 await call('tilemap.paint',{assetId:other.result.assetId,points:[[0,0],[2,0]],terrain:1,radius:1,continuous:true})
 const sdk=await call('tileset.preview',{assetId:other.result.assetId})
 assert.deepEqual(sdk.result.tileset.authored?.boundary,meta.authored.boundary);assert.deepEqual(sdk.result.map.cells,map.cells);assert.equal(sdk.result.map.sha256.rgba,map.sha256.rgba)
 assert.deepEqual(errors,[])
 const az=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 const mobileErrors=[];az.on('pageerror',e=>mobileErrors.push(e.message))
 await az.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 await az.goto(server.url);await open(az,true)
 const ad=az.getByRole('dialog')
 const ar=ad.locator('[name=terrainRows]');await ad.getByText('Xəritə sətirlərini dəyiş (0 və ya 1)',{exact:true}).click();await ar.fill(grid.join('\n'))
 await ad.getByRole('button',{name:'Əraziyə öncədən bax',exact:true}).click()
 await ad.getByText('Önizləmə hazırdır.',{exact:true}).waitFor()
 await ad.locator('[name=terrainBrush]').selectOption('draw');await ad.locator('[name=terrainRadius]').selectOption({value:'1'})
 const touch=ad.locator('[data-terrain-cell="3,3"]')
 await touch.tap();await ad.getByText('Önizləmə hazırdır.',{exact:true}).waitFor()
 assert.equal(await ar.inputValue(),['0000000','0000000','0001000','0011100','0001000','0000000','0000000'].join('\n'))
 await ad.locator('[name=terrainBrush]').selectOption('inspect');await touch.tap();assert.match(await ad.locator('#terrain-inspection').innerText(),/Avtomatik tayl/)
 await ad.locator('[name=terrainBrush]').evaluate(el=>el.scrollIntoView({block:'start'}))
 await az.screenshot({path:join(output,'az-mobile-touch.png')})
 assert.ok(await az.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(mobileErrors,[])
 await writeFile(join(output,'report.json'),JSON.stringify({desktop:true,mobileTouch:true,sharedCoreParity:true,previewReadonly:true,saveReopen:true,autoTileInspection:noteText,manualVariantOverride:false,organic,sourceManifest:manifest,errors},null,2))
 console.log('Terrain brush: native authored preview, drag, fill, undo, inspect, saved/ZIP parity, AZ390 touch passed')
} finally {await browser?.close();await server.stop()}
