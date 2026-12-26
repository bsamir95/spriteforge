import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {Engine} from '../core/index.js'
import {decode,bitmap,blit,png,set} from '../core/raster.js'
import {verifiedUnion} from '../sample/night-variation-integration/compose.mjs'
import {testServer} from './test-server.js'

const out=resolve(process.argv[2]??'output/group-palette-review')
await mkdir(out,{recursive:true})
const ids=['f9abdbe9-c27','b7dec272-630','4a9ad973-566','62783c88-bd3','97297da6-2d9']
const tool='pixel_refinement.palette_preview'
const pins=['#503c42','#d5e3e2']
const e=new Engine(':memory:')
let archive,source,expected
try{
 const {id:projectId}=verifiedUnion(e,[
  {file:'sample/night-vegetation-variations/riverside-grove.spriteforge',assetIds:ids.slice(0,4)},
  {file:'sample/release-06-winter-props/northwind-props.spriteforge',assetIds:ids.slice(4)},
 ])
 const call=(tool,args={})=>{const r=e.call(tool,{projectId,...args});assert.ok(r.ok,r.error?.message);return r}
 const version=e.store.load(projectId).row.version
 archive=Buffer.from(call('project.export_file').result.data,'base64')
 source=ids.map(assetId=>decode(Buffer.from(call('render.preview',{assetId}).result.data,'base64')))
 const review=(assetId,pinnedColors=[])=>call(tool,{assetId,maxColors:16,expectedVersion:version,companionAssetIds:ids.filter(id=>id!==assetId),pinnedColors}).result
 expected=review(ids[0],pins)
 // Real native views of the same read-only group, with each member
 // explicitly made active in a fresh query. No output asset is saved.
 const outputs=ids.map(assetId=>decode(Buffer.from(review(assetId).data,'base64')))
 const unpinned=review(ids[0])
 const w=source.reduce((sum,b)=>sum+b.w+8,8),h=Math.max(...source.map(b=>b.h))*2+24,board=bitmap(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)set(board,x,y,[211,203,185,255])
 let x=8
 for(let i=0;i<source.length;i++){
  blit(board,source[i],x,8);blit(board,outputs[i],x,16+Math.max(...source.map(b=>b.h)))
  x+=source[i].w+8
 }
 await writeFile(join(out,'native-comparison.png'),png(board))
 await writeFile(join(out,'unpinned-group.json'),JSON.stringify({metrics:unpinned.metrics,groupReview:unpinned.groupReview,palette:unpinned.palette},null,2)+'\n')
 assert.equal(e.store.load(projectId).row.version,version)
}finally{e.store.db.close()}

const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const results=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  page.setDefaultTimeout(20000)
  const errors=[],writes=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',r=>{if(r.url().endsWith('/api/call')&&r.method()==='POST'&&r.postDataJSON()?.tool==='pixel_refinement.palette_create_copy')writes.push(r.postDataJSON().tool)})
  const t=key=>page.evaluate(async key=>(await import('/i18n.js')).t(key),key)
  const btn=async(key,scope=page)=>scope.getByRole('button',{name:await t(key),exact:true})
  const dialog=async key=>page.getByRole('dialog',{name:await t(key),exact:true})
  const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const done=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   await page.locator('#project').click()
   await (await btn('Open editable project')).click()
   const opener=await dialog('Open editable project')
   await opener.getByLabel(await t('Spriteforge project file')).setInputFiles({name:'mixed-native.spriteforge',mimeType:'application/json',buffer:archive})
   const loading=wait('project.import_file')
   await (await btn('Open project',opener)).click()
   const projectId=(await done(loading)).result.id
   await opener.waitFor({state:'hidden'})
   const api=(tool,args={})=>done(page.request.post(server.url+'/api/call',{data:{tool,args:{...args,projectId}}}))
   const before=await api('workspace.inspect')
   // Actual Asset Library selection of the original (10-layer) willow.
   const lib=page.locator('#reference-studio-entry')
   if(!await lib.isVisible())await page.locator('[data-do=toggleleft]').click()
   await page.locator('[data-id="'+ids[0]+'"]').click()
   if(!await lib.isVisible())await page.locator('[data-do=toggleleft]').click()
   await lib.click()
   const studio=await dialog('Reference Studio')
   await studio.locator('[data-reference-stage="prepare"]').click()
   await studio.locator('[data-reference-route="adaptivePalette"]').click()
   const d=await dialog('Adaptive shared palette')
   await d.getByText(await t('Review with other sprites'),{exact:true}).click()
   for(const id of ids.slice(1))await d.locator('[data-companion-asset-id="'+id+'"]').check()
   assert.ok(!await (await btn('Save reduced palette copy',d)).isVisible())
   assert.ok(!await (await btn('Save shared palette copies',d)).isVisible())
   assert.ok(!await d.getByLabel(await t('Allow raster copy'),{exact:true}).isVisible())
   await d.getByLabel(await t('Maximum shared colors'),{exact:true}).fill('16')
   // The second pin is not in the active willow; it occurs in the lodge.
   await d.getByLabel(await t('Pinned source colors'),{exact:true}).fill(pins.join(', '))
   const previewing=wait(tool)
   await (await btn('Preview shared palette',d)).click()
   const reviewed=await done(previewing)
   const rows=d.locator('[data-group-palette-asset]')
   await rows.first().waitFor()
   assert.equal(await rows.count(),5)
   assert.equal(reviewed.version,before.version)
   assert.deepEqual(reviewed.result.palette,expected.palette)
   assert.deepEqual(reviewed.result.metrics,expected.metrics)
   assert.deepEqual(reviewed.result.groupReview,expected.groupReview)
   assert.deepEqual(native(reviewed.result.before),source[0])
   assert.equal(reviewed.result.data,expected.data)
   assert.equal(reviewed.result.groupReview.readOnly,true)
   assert.ok(reviewed.result.palette.includes(pins[1]))
   await d.getByLabel(await t('Pixel comparison zoom'),{exact:true}).selectOption('2')
   await d.locator('.refinement-pictures').scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'group-native-preview-'+width+'.png')})
   await rows.first().scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'group-metrics-'+width+'.png')})
   assert.ok(await d.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   assert.ok(!await (await btn('Save reduced palette copy',d)).isVisible())
   assert.ok(!await (await btn('Save shared palette copies',d)).isVisible())
   await d.getByLabel(await t('Maximum shared colors'),{exact:true}).fill('15')
   assert.equal(await rows.count(),0,'settings invalidate old review')
   for(const id of ids.slice(1))await d.locator('[data-companion-asset-id="'+id+'"]').uncheck()
   assert.ok(await (await btn('Save reduced palette copy',d)).isVisible())
   assert.ok(await (await btn('Save reduced palette copy',d)).isDisabled(),'group fingerprint cannot become a single copy')
   await (await btn('Close',d)).click()
   const after=await api('workspace.inspect')
   assert.equal(after.version,before.version)
   assert.deepEqual(after.result.style,before.result.style)
   assert.deepEqual(after.result.assets,before.result.assets)
   for(let i=0;i<ids.length;i++)assert.deepEqual(native((await api('render.preview',{assetId:ids[i]})).result.data),source[i])
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[])
   results.push({width,locale:az?'az':'en',groupMetrics:reviewed.result.metrics,perAsset:reviewed.result.groupReview.assets,
    noSave:true,noWrites:true,invalidated:true,originalAssetsAndStyleExact:true,nativeBeforeAndAfterMatchCore:true,errors})
   console.log('PASS',width,az?'AZ':'EN','5 layered assets, pinned palette, group review read-only, invalidated on change')
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'browser-report.json'),JSON.stringify(results,null,2)+'\n')
}finally{await browser.close()}
function native(data){return decode(Buffer.from(data,'base64'))}
