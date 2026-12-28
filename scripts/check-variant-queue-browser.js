// Usage: node scripts/check-variant-queue-browser.js [forest-wood.spriteforge] [proof-dir]
// Real project is optional, loaded into a temporary database without copying it into source.
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright'
import { Engine } from '../core/index.js'
import { digest } from '../core/store.js'
import { decode } from '../core/raster.js'
import { testServer } from './test-server.js'
const archivePath=process.argv[2], output=process.argv[3]
if(output)await mkdir(output,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'sf-variant-queue-')),db=join(dir,'test.sqlite')
let e, server, browser
try{
 e=new Engine(db)
 const local=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 let projectId='woodland',picks=[],sourceArchiveDigest
 if(archivePath){
   const raw=await readFile(archivePath),m=JSON.parse(await readFile(join(dirname(archivePath),'manifest.json'),'utf8'))
   sourceArchiveDigest=digest(raw)
   const full=local('project.import_file',{data:raw.toString('base64')}).result.id
   picks=[['07-field-maple','stump'],['07-field-maple','fallen'],['11-black-alder','fallen']].map(([species,kind])=>{
     const source=m.rows.find(r=>r.species===species&&r.state===kind),donor=m.rows.find(r=>r.species===species&&r.state===kind+'-snow-heavy')
     assert.ok(source&&donor);return {source:source.assetId,donor:donor.assetId,layer:donor.layers.at(-1).id,growth:true,map:[0]}
   })
   const subset=local('project.export_file',{projectId:full,assetIds:picks.flatMap(p=>[p.source,p.donor])}).result.data
   projectId=local('project.import_file',{data:subset}).result.id
 }else{
   const palette=e.store.load('woodland').p.style.palette
   for(let i=0;i<3;i++){
     const source=local('asset.create',{name:'Queue base '+i,width:16,height:16}).result.assetId
     local('draw.stroke',{assetId:source,kind:'rectangle',filled:true,points:[[3,3],[12,12]],color:palette[0]})
     const donor=local('asset.duplicate',{assetId:source,name:'Queue donor '+i}).result.assetId
     const layer=local('layer.create',{assetId:donor,name:'Snow'}).result.layerId
     local('draw.stroke',{assetId:donor,layerId:layer,points:i===1?[[0,0],[1,0]]:[[4,3],[10,3]],color:palette[1]})
     picks.push({source,donor,layer,growth:true,map:[0]})
   }
 }
 const initial=structuredClone(e.store.load(projectId).p.assets)
 e.store.db.close();e=null
 server=await testServer(db)
 const call=async(tool,args={})=>{
   const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args:{projectId,...args}})})
   const j=await r.json();assert.ok(j.ok,j.error?.message);return j
 }
 const inspect=async()=>{const r=await call('workspace.inspect');return r}
 const readAsset=async id=>(await call('asset.inspect',{assetId:id})).result.asset
 const origAssets=new Map()
 const origHashes=new Map()
 const getPng=async(id,frame=0)=>{
   const r=await fetch(server.url+'/api/preview?'+new URLSearchParams({projectId,assetId:id,frame:String(frame)}))
   assert.equal(r.ok,true);return decode(Buffer.from(await r.arrayBuffer()))
 }
 for(const id of picks.flatMap(p=>[p.source,p.donor])){origAssets.set(id,await readAsset(id));origHashes.set(id,digest((await getPng(id)).data))}
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})
 const reports=[]
 for(const [lang,width] of [['en',1440],['az',390]]){
   const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(15000)
   const errors=[];page.on('pageerror',error=>errors.push(error.message))
   await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),lang)
   await page.goto(server.url+'/?project='+projectId+'&asset='+picks[0].source)
   if(width<740)await page.locator('[data-do=toggleleft]').click()
   await page.locator('[data-do=kitEdit]').click()
   await page.locator('[data-kit=variant]').click()
   const d=page.getByRole('dialog'),q=n=>d.locator('[name='+n+']'),btn=k=>d.locator('[data-variant='+k+']')
   const before=await inspect(),baseCount=before.result.assets.length,selected=await page.locator('.tab.current').getAttribute('data-do')
   const config=async(p,name)=>{
     await q('variantSource').selectOption(p.source)
     await page.waitForFunction(()=>!document.querySelector('[name=variantSource]')?.disabled)
     await q('variantDonor').selectOption(p.donor)
     await page.waitForFunction(id=>document.querySelector('[name=variantLayer]')?.value===id&&!document.querySelector('[name=variantDonor]')?.disabled,p.layer)
     await q('variantName').fill(name);await q('variantFrames').fill(p.map.join(','));await q('variantGrowth').setChecked(p.growth)
   }
   const waitTool=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const preview=async()=>{
     const pending=waitTool('workflow.variant_overlay_preview');await btn('preview').click();return (await (await pending).json())
   }
   // Verify the untouched single-variant path first.
   await config(picks[0],lang+' single probe')
   const single=await preview();assert.ok(single.ok,single.error?.message);assert.equal(single.result.items.length,1)
   await d.locator('#variant-review img').waitFor();assert.ok(await btn('apply').isEnabled())
   for(const [i,p] of picks.entries()){
     await config(p,lang+' reviewed '+i)
     assert.ok(await btn('add').isEnabled());await btn('add').click()
     assert.equal(await d.locator('[data-variant-entry]').count(),i+1)
     assert.ok(await btn('add').isDisabled(),'exact duplicate must be disabled')
     assert.ok(await btn('apply').isDisabled(),'queue edit invalidates prior preview')
   }
   const rejected=await preview()
   assert.equal(rejected.ok,false);assert.match(rejected.error.message,new RegExp('^Variant 2 \\['+lang+' reviewed 1'))
   await d.locator('#err').getByText(new RegExp(lang==='en'?'Variant 2':'Variasiya 2')).waitFor()
   assert.equal((await inspect()).version,before.version);assert.ok(await btn('apply').isDisabled())
   if(output)await page.screenshot({path:join(output,lang+'-variant-failure.png')})
   await d.locator('[data-variant-remove="1"]').click()
   assert.equal(await d.locator('[data-variant-entry]').count(),2)
   await q('variantName').fill('');await q('variantFrames').fill('')
   const batch=await preview();assert.ok(batch.ok,batch.error?.message);assert.equal(batch.result.items.length,2)
   await d.locator('[data-variant-review="1"] img').waitFor()
   assert.deepEqual(batch.result.items.map(x=>x.name),[lang+' reviewed 0',lang+' reviewed 2'])
   assert.ok(await btn('apply').isEnabled());assert.equal((await inspect()).version,before.version)
   // Compare each actual browser image with the exact core before/after contact sheet.
   const sheet=decode(Buffer.from(batch.result.data,'base64'));let y=0,reviewPixels=0
   for(const [i,item] of batch.result.items.entries()){
     const uri=await d.locator('[data-variant-review="'+i+'"] img').getAttribute('src')
     const image=decode(Buffer.from(uri.split(',')[1],'base64'))
     assert.deepEqual([image.w,image.h],[item.width*2,(item.height+1)*item.frames.length])
     for(let j=0;j<item.frames.length;j++)for(let sy=0;sy<item.height;sy++)for(let k=0;k<2;k++){
       const source=(y+j*(item.height+1)+sy)*sheet.w*4+k*batch.result.layout.columnWidth*4
       const target=(j*(item.height+1)+sy)*image.w*4+k*item.width*4
       assert.deepEqual(image.data.subarray(target,target+item.width*4),sheet.data.subarray(source,source+item.width*4))
       reviewPixels+=item.width
     }
     y+=image.h
   }
   await btn('native').click()
   assert.ok(await d.locator('[data-variant-review="0"] img').evaluate(im=>parseFloat(im.style.width)===Number(im.dataset.nativeWidth)))
   await btn('zoom').click()
   const bounds=await d.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,viewport:window.innerWidth,review:el.querySelector('#variant-review').getBoundingClientRect().width}))
   assert.ok(bounds.left>=-1&&bounds.right<=bounds.viewport+1)
   if(output){await d.locator('[data-variant-review="0"]').scrollIntoViewIfNeeded();await page.screenshot({path:join(output,lang+'-variant-queue.png')})}
   // Explicit draft edit invalidates acceptance; same queue can be previewed again.
   await q('variantName').fill('Unqueued draft')
   assert.ok(await btn('apply').isDisabled())
   const confirmed=await preview();assert.ok(confirmed.ok);assert.equal(confirmed.result.items.length,2)
   await d.locator('[data-variant-review="1"] img').waitFor();assert.ok(await btn('apply').isEnabled())
   const saved=waitTool('workflow.variant_overlay_commit');await btn('apply').click()
   const committed=await (await saved).json();assert.ok(committed.ok,committed.error?.message)
   await d.locator('#variant-status').getByText(new RegExp(lang==='en'?'2 variants saved':'2 variasiya saxlanıldı')).waitFor()
   assert.equal(committed.version,before.version+1);assert.equal(committed.result.assetIds.length,2)
   assert.equal((await inspect()).result.assets.length,baseCount+2)
   for(const [i,id] of committed.result.assetIds.entries()){
     const result=await readAsset(id),src=origAssets.get(picks[i===0?0:2].source)
     assert.deepEqual(result.layers.slice(0,-1),src.layers)
     assert.equal(digest((await getPng(id)).data),confirmed.result.items[i].frames[0].afterSha256)
   }
   for(const [id,original] of origAssets){assert.deepEqual(await readAsset(id),original);assert.equal(digest((await getPng(id)).data),origHashes.get(id))}
   assert.equal(await page.locator('.tab.current').getAttribute('data-do'),selected)
   assert.equal(await d.locator('[data-variant-entry]').count(),0)
   await d.getByRole('button',{name:lang==='en'?'Close':'Bağla',exact:true}).click()
   const undone=waitTool('history.undo');await page.locator('[data-do=undo]').click()
   assert.ok((await (await undone).json()).ok)
   assert.equal((await inspect()).result.assets.length,baseCount)
   for(const [id,original] of origAssets)assert.deepEqual(await readAsset(id),original)
   assert.deepEqual(errors,[])
   let capacity
   if(lang==='en'){
     if(width<740)await page.locator('[data-do=toggleleft]').click()
     await page.locator('[data-do=kitEdit]').click();await page.locator('[data-kit=variant]').click()
     await config(picks[0],'Capacity 0')
     for(let i=0;i<8;i++){await q('variantName').fill('Capacity '+i);await btn('add').click()}
     assert.equal(await d.locator('[data-variant-entry]').count(),8)
     await q('variantName').fill('Ninth mapping');assert.ok(await btn('add').isDisabled())
     const all=await preview();assert.ok(all.ok,all.error?.message);assert.equal(all.result.items.length,8)
     await d.locator('[data-variant-review="7"] img').waitFor()
     await d.locator('[data-variant-remove="0"]').click();assert.ok(await btn('apply').isDisabled());assert.ok(await btn('add').isEnabled())
     assert.equal(await d.locator('[data-variant-entry]').count(),7)
     capacity={staged:8,wholeBatchPreviewItems:all.result.items.length,ninthBlocked:true,removeInvalidates:true}
   }
   reports.push({language:lang,width,capacity,accepted:2,rejected:1,previewNativePixelsExact:reviewPixels,oneCommitRevision:true,oneUndo:true,originalSourceAndDonorsExact:origAssets.size,selectedAssetPreserved:true})
   await page.close()
 }
 if(archivePath)assert.equal(digest(await readFile(archivePath)),sourceArchiveDigest)
 const proof={realArchive:!!archivePath,sourceArchiveUnchanged:true,reports};console.log(JSON.stringify(proof,null,2))
 if(output)await writeFile(join(output,'variant-queue-browser-proof.json'),JSON.stringify(proof,null,2))
}finally{e?.store.db.close();await browser?.close();await server?.stop();await rm(dir,{recursive:true,force:true})}
