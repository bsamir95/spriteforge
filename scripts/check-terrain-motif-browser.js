import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
import {captureTerrainMotif,terrainMotifPoints} from '../public/draw-geometry.js'
const fixture=JSON.parse(readFileSync('tests/fixtures/terrain-motif-road.json'))
const out=resolve(process.argv[2]??'output/terrain-motif-browser');mkdirSync(out,{recursive:true})
const rows=Array.from({length:16},()=>Array(16).fill('0'))
for(let y=0;y<fixture.sourceRows.length;y++)for(let x=0;x<fixture.sourceRows[y].length;x++)rows[y+1][x+1]=fixture.sourceRows[y][x]
for(const [x,y] of fixture.linkCells)rows[y][x]='1'
const grid=rows.map(row=>row.join('')),motif=captureTerrainMotif(grid,[1,1],[5,6],true),copy=grid.map(r=>[...r])
terrainMotifPoints(grid,motif,fixture.origins,(x,y,bit)=>copy[y][x]=String(bit))
const expectedGrid=copy.map(r=>r.join(''))
const b64=name=>readFileSync('sample/asset-production-pro/pilot10-quiet-materials/'+name+'.png').toString('base64')
const baseTiles={foregroundPng:b64('quiet-track-a'),backgroundPng:b64('quiet-meadow-a'),foregroundVariantPngs:[b64('quiet-track-b')],backgroundVariantPngs:[b64('quiet-meadow-b')],variants:true}
const server=await testServer()
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,JSON.stringify(r.error));return r}
 const saved=(await call('tileset.save',{baseTiles,grid})).result,assetId=saved.assetId
 const stage=(await call('scene.stage.save',{scene:{mapId:assetId,spawn:[0,0],props:[],blocked:[[15,15]]}})).result.assetId
 const before=(await call('export.asset',{assetId:stage,format:'png'})).result.data,expected=(await call('tileset.preview',{assetId,grid:expectedGrid})).result
 const version=(await call('workspace.inspect')).version
 async function open(p,id,az=false){
   await p.goto(server.url+'?asset='+id)
   await p.waitForFunction(async id=>(await import('/app.js')).s.id===id,id)
   await p.getByRole('button',{name:az?'Mühit':'Environment',exact:true}).click()
   const d=p.getByRole('dialog')
   await d.getByRole('button',{name:az?'Tayl dəsti yaradıcısı':'Tileset Creator',exact:true}).click()
   const button=d.locator('[data-terrain=existing]')
   await button.click()
   await d.getByText(az?'Önizləmə hazırdır.':'Preview ready.',{exact:true}).waitFor()
   await d.locator('#terrain-motif-panel summary').click()
   return d
 }
 const d=await open(page,assetId),btn=k=>d.locator('[data-terrain='+k+']'),cell=(x,y)=>d.locator('[data-terrain-cell="'+x+','+y+'"]')
 assert.ok(await btn('motifCapture').isEnabled())
 await btn('motifCapture').click();await cell(1,1).click();await cell(5,6).click()
 assert.equal(await d.locator('[name=motifRows]').inputValue(),motif.join('\n'))
 await btn('motifDestinations').click()
 for(const [x,y] of fixture.origins)await cell(x,y).click()
 await btn('motifPreview').click()
 await d.locator('#motif-preview img').waitFor()
 assert.equal(await d.locator('#motif-preview img').getAttribute('src'),'data:image/png;base64,'+expected.data)
 assert.equal((await call('workspace.inspect')).version,version)
 assert.equal((await call('export.asset',{assetId:stage,format:'png'})).result.data,before)
 await d.locator('#terrain-motif-panel').scrollIntoViewIfNeeded()
 await page.screenshot({path:join(out,'motif-review-desktop.png')})
 await btn('motifApply').click()
 await d.getByText('Motif applied to the saved map. One Undo restores it.',{exact:true}).waitFor()
 assert.equal((await call('workspace.inspect')).version,version+1)
 const after=(await call('tileset.preview',{assetId})).result
 assert.equal(after.data,expected.data);assert.deepEqual(after.map.grid,expectedGrid)
 const live=(await call('scene.stage.preview',{assetId:stage})).result.data,cached=(await call('export.asset',{assetId:stage,format:'png'})).result.data
 assert.equal(live,cached);assert.notEqual(cached,before)
 await call('history.undo')
 assert.equal((await call('tileset.preview',{assetId})).result.data,(await call('tileset.preview',{assetId,grid})).result.data)
 assert.equal((await call('export.asset',{assetId:stage,format:'png'})).result.data,before)
 // Keep the desktop page open for its API request context.
 const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 mobile.on('pageerror',e=>errors.push(e.message))
 await mobile.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 const md=await open(mobile,assetId,true)
 await md.getByRole('button',{name:'Naxışın künclərini seç',exact:true}).click()
 await md.locator('[data-terrain-cell="1,1"]').tap();await md.locator('[data-terrain-cell="5,6"]').tap()
 assert.equal(await md.locator('[name=motifRows]').inputValue(),motif.join('\n'))
 await md.locator('#terrain-motif-panel').scrollIntoViewIfNeeded()
 await mobile.screenshot({path:join(out,'motif-az-mobile.png')})
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await mobile.close()
 const large=(await call('tileset.save',{baseTiles,grid:Array(16).fill('0'.repeat(17))})).result
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 const ld=await open(p,large.assetId)
 assert.ok(await ld.locator('[data-terrain=motifCapture]').isDisabled())
 assert.match(await ld.locator('#motif-status').textContent(),/512 px/)
 await p.close()
 assert.deepEqual(errors,[])
 writeFileSync(join(out,'browser-proof.json'),JSON.stringify({desktop:true,nativePreviewExact:true,readOnlyReview:true,oneUndo:true,linkedSceneExact:true,AZ390Capture:true,oversizeDisabled:true,errors},null,2)+'\n')
 console.log('Terrain motif Chromium desktop/AZ390, native review, saved-map one Undo, linked scene and oversize guard PASS')
}finally{await browser?.close();await server.stop()}
