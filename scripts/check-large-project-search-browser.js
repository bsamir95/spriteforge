// Real authored archive supplied by caller (Rural Craft Q, not bundled in the
// application package). Tests search and selection without mutating the pack.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'

const [file,outputArg]=process.argv.slice(2)
assert.ok(file,'Supply the actual Rural Craft Q native editable project archive.')
const bytes=await readFile(resolve(file))
const source=JSON.parse(bytes).project
const output=resolve(outputArg??'output/large-project-search')
await mkdir(output,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex')
const firstName='02-stone-cottage / door / glazed'
const secondName='06-red-barn / roof / long-panels'
const repairName='Rural O · Daş ev · Təmir edilmiş'
const motionName='Rural modular motion / Ventilated barn doors'
assert.equal(Object.keys(source.assets).length,255)
for(const name of [firstName,secondName,repairName,motionName])
 assert.ok(Object.values(source.assets).some(a=>a.name===name),'Actual source missing: '+name)
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
const proof=[]
try{
 for(const width of [1440,390]){
  const az=width===390
  const server=await testServer()
  const page=await browser.newPage({viewport:{width,height:az?844:960},acceptDownloads:true})
  page.setDefaultTimeout(30000)
  const errors=[],posts=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().endsWith('/api/call')&&r.method()==='POST')posts.push(r.postDataJSON()?.tool)})
  const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const read=async promise=>{const r=await(await promise).json();assert.ok(r.ok,r.error?.message);return r}
  const translate=(key,params={})=>page.evaluate(async ({key,params})=>(await import('/i18n.js')).t(key,params),{key,params})
  const button=async(key,scope=page)=>scope.getByRole('button',{name:await translate(key),exact:true})
  const openLibrary=async()=>{if(!await page.locator('#search').isVisible())await page.locator('[data-do=toggleleft]').click()}
  const ready=()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url)
   await page.waitForFunction(()=>import('/app.js').then(m=>!!m.s.p))
   await page.locator('#project').click()
   await (await button('Open editable project')).click()
   const d=page.getByRole('dialog')
   await d.getByLabel(await translate('Spriteforge project file')).setInputFiles({name:'Rural-Craft-Village-Q-Modular.spriteforge',mimeType:'application/json',buffer:bytes})
   const importing=wait('project.import_file')
   await (await button('Open project',d)).click()
   const projectId=(await read(importing)).result.id
   await d.waitFor({state:'hidden'})
   await page.waitForFunction(id=>import('/app.js').then(m=>m.s.projectId===id&&m.s.p.assets.length===255),projectId)
   const api=(tool,args={})=>read(page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
   const baseline=await api('workspace.inspect')
   const assets=baseline.result.assets, id=name=>assets.find(a=>a.name===name).id
   assert.deepEqual(assets.map(a=>a.id),Object.keys(source.assets))
   const original=(await api('project.export_file')).result.data
   await openLibrary()
   const query=page.locator('#search')
   const libraryCount=page.locator('#asset-search-count')
   const countText=(visible,total)=>translate('{visible} of {total} assets',{visible,total})
   assert.equal(await libraryCount.textContent(),await countText(255,255))
   const searches=[]
   for(const [q,expected,expectedCount] of [
    ['stone cottage glazed door',firstName,1],['DAS EV TEMIR',repairName,2],
    ['daş ev təmir',repairName,2],['barn ventilated doors',motionName,1],
    ['long panels barn roof',secondName,1]
   ]){
    await query.fill(q)
    const matches=await page.locator('#assets .asset').evaluateAll(xs=>xs.map(x=>x.dataset.id))
    assert.ok(matches.includes(id(expected)),q)
    assert.equal(matches.length,expectedCount,q+' incorrect result count')
    assert.equal(await libraryCount.textContent(),await countText(matches.length,255))
    assert.ok(await query.evaluate(e=>document.activeElement===e),q+' lost search focus')
    const sdkLike=(await api('library.search',{query:q})).result.assets.map(a=>a.id)
    assert.deepEqual(matches,sdkLike,q+' UI and REST core results differ')
    searches.push({query:q,count:matches.length,expected})
   }
   await query.fill('02-stone-cottage')
   assert.equal(await page.locator('#assets .asset').count(),16)
   await query.fill('no-match-999999')
   assert.equal(await page.locator('#assets .asset').count(),0)
   assert.equal(await libraryCount.textContent(),await countText(0,255))
   await query.fill('')
   assert.equal(await page.locator('#assets .asset').count(),255)
   await page.locator('#filter [data-do=filter]').click()
   const category='Rural modular sources'
   await page.locator('#popover [data-do="category:'+category+'"]').click()
   assert.equal(await page.locator('#assets .asset').count(),32)
   await query.fill('barn roof')
   assert.equal(await page.locator('#assets .asset').count(),2)
   assert.equal(await libraryCount.textContent(),await countText(2,32))
   await page.locator('#filter [data-do=filter]').click()
   await page.locator('#popover [data-do="category:All assets"]').click()
   await query.fill('stone cottage glazed door')
   await page.screenshot({path:join(output,'library-'+width+'.png')})
   await page.locator('#assets [data-id="'+id(firstName)+'"]').click()
   await ready()
   assert.equal(await page.evaluate(()=>import('/app.js').then(m=>m.s.id)),id(firstName))
   await openLibrary()
   await page.locator('[data-do=exportReusablePack]').click()
   let pack=page.getByRole('dialog',{name:await translate('Export reusable asset pack ZIP')})
   const picker=pack.locator('input[type=search]')
   const rows=pack.locator('.asset-picker-row')
   const searchStatus=pack.locator('#pack-search-count')
   const cb=name=>pack.getByRole('checkbox',{name,exact:true})
   assert.equal(await rows.count(),255)
   assert.equal(await searchStatus.textContent(),await countText(255,255))
   await picker.fill('glazed stone cottage door')
   const visibleRows=()=>pack.locator('.asset-picker-row:visible').count()
   assert.equal(await visibleRows(),1)
   await cb(firstName).check()
   await picker.fill('long panels barn roof')
   await cb(secondName).check()
   const hidden=await translate('Selected outside search: {count}',{count:1})
   assert.ok((await searchStatus.textContent()).includes(hidden))
   const postCount=posts.filter(t=>t==='export.reusable_pack').length
   await picker.press('Enter')
   assert.equal(posts.filter(t=>t==='export.reusable_pack').length,postCount)
   assert.ok(await pack.isVisible(),'Enter must not export')
   await picker.fill('not found 999999')
   assert.equal(await visibleRows(),0)
   assert.ok((await searchStatus.textContent()).includes(await translate('Selected outside search: {count}',{count:2})))
   await page.screenshot({path:join(output,'selected-hidden-'+width+'.png')})
   await picker.fill('')
   assert.equal(await visibleRows(),255)
   assert.equal(await pack.locator('input[type=checkbox]:checked').count(),2)
   assert.ok(await cb(firstName).isChecked());assert.ok(await cb(secondName).isChecked())
   // Fill the existing 12-item cap while the first two choices are hidden.
   await picker.fill('Rural buildings')
   const other=assets.filter(a=>a.category==='Rural buildings').slice(0,10)
   for(const a of other)await cb(a.name).check()
   assert.equal(await pack.locator('input[type=checkbox]:checked').count(),12)
   await picker.fill('stone cottage glazed door')
   assert.ok(!await cb(firstName).isDisabled())
   await picker.fill('barn ventilated doors')
   assert.ok(await cb(motionName).isDisabled())
   await picker.fill('Rural buildings')
   for(const a of other)await cb(a.name).uncheck()
   assert.equal(await pack.locator('input[type=checkbox]:checked').count(),2)
   await picker.fill('long panels barn roof')
   await page.screenshot({path:join(output,'filtered-reusable-'+width+'.png')})
   const response=wait('export.reusable_pack'),dl=page.waitForEvent('download')
   await (await button('Download pack ZIP',pack)).click()
   const resp=await response, args=resp.request().postDataJSON().args
   const expectedIds=assets.filter(a=>[firstName,secondName].includes(a.name)).map(a=>a.id)
   assert.deepEqual(args.assetIds,expectedIds)
   const result=(await read(Promise.resolve(resp))).result
   const downloaded=await readFile(await(await dl).path())
   assert.deepEqual(downloaded,Buffer.from(result.data,'base64'))
   const members=unzipSync(downloaded),manifest=JSON.parse(Buffer.from(members['manifest.json']))
   assert.equal(manifest.assets.length,2)
   for(const [i,part] of manifest.assets.entries()){
    const preview=(await api('render.preview',{assetId:expectedIds[i]})).result.data
    assert.deepEqual(decode(Buffer.from(members[part.image])),decode(Buffer.from(preview,'base64')))
   }
   await pack.waitFor({state:'hidden'})

   // Select the same native assets in the layered kit, retaining the active
   // asset's original preselection and exact existing order. Hide first choice.
   if(az&&await page.evaluate(()=>document.body.classList.contains('mobile-left')))await page.locator('[data-do=toggleleft]').click()
   await page.locator('[data-do=export]').click()
   await page.locator('#export-editable-kit').click()
   pack=page.getByRole('dialog',{name:await translate('Export editable kit ZIP')})
   const esearch=pack.locator('input[type=search]')
   const ecount=()=>pack.locator('.asset-picker-row:visible').count()
   const eligible=await pack.locator('input[type=checkbox]').count()
   assert.equal(eligible,247)
   assert.ok(await cb(firstName).isChecked())
   await esearch.fill('long panels barn roof')
   assert.equal(await ecount(),1)
   await cb(secondName).check()
   assert.equal(await pack.locator('input[type=checkbox]:checked').count(),2)
   assert.ok(await pack.getByRole('status').filter({hasText:hidden}).isVisible())
   await esearch.fill('Rural buildings')
   await cb(other[0].name).check();await cb(other[1].name).check()
   await cb(other[2].name).check();await cb(other[3].name).check()
   assert.ok(await cb(other[4].name).isDisabled())
   for(const a of other.slice(0,4))await cb(a.name).uncheck()
   await esearch.fill('missing 999999')
   assert.equal(await ecount(),0)
   await esearch.press('Enter')
   assert.ok(await pack.isVisible())
   assert.equal(await pack.locator('input[type=checkbox]:checked').count(),2)
   await esearch.fill('long panels barn roof')
   await page.screenshot({path:join(output,'filtered-editable-'+width+'.png')})
   const er=wait('editable_kit.export'),edl=page.waitForEvent('download')
   await (await button('Download editable kit',pack)).click()
   const eResponse=await er, eArgs=eResponse.request().postDataJSON().args
   assert.deepEqual(eArgs.assetIds,[id(firstName),id(secondName)])
   const eResult=(await read(Promise.resolve(eResponse))).result
   const eBytes=await readFile(await(await edl).path())
   assert.deepEqual(eBytes,Buffer.from(eResult.data,'base64'))
   const expectedKit=(await api('editable_kit.export',{assetIds:eArgs.assetIds,name:eArgs.name})).result
   assert.deepEqual(eBytes,Buffer.from(expectedKit.data,'base64'))
   await pack.waitFor({state:'hidden'})
   const restored=(await api('editable_kit.preview',{data:eBytes.toString('base64')})).result.metadata
   assert.equal(restored.count,2)
   assert.deepEqual(restored.items.map(a=>a.name),[firstName,secondName])
   assert.equal((await api('project.export_file')).result.data,original,'Source native archive changed')
   const final=await api('workspace.inspect')
   assert.equal(final.version,baseline.version)
   assert.deepEqual(final.result,baseline.result)
   assert.deepEqual(errors,[])
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   proof.push({width,locale:az?'az':'en',assets:255,searches,reusablePicker:255,editablePicker:247,
    reusableSelected:2,editableSelected:2,reusableHash:hash(downloaded),editableHash:hash(eBytes),projectVersion:final.version,sourceArchiveUnchanged:true,errors})
   console.log('PASS',width,az?'AZ':'EN',JSON.stringify(proof.at(-1)))
  }finally{await page.close();await server.stop()}
 }
}finally{await browser.close()}
await writeFile(join(output,'report.json'),JSON.stringify({sourceSha256:hash(bytes),proof},null,2))
