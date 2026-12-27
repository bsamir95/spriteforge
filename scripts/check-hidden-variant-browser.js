// Actual Village assets are supplied externally; no pack data ships with the app.
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {Engine} from '../core/index.js'
import {digest} from '../core/store.js'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const [archivePath,output]=process.argv.slice(2)
if(!archivePath)throw Error('Pass a layered Village .spriteforge archive')
if(output)await mkdir(output,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'sf-variant-hidden-')),db=join(dir,'test.sqlite')
let e,server,browser
try{
 e=new Engine(db);const raw=await readFile(archivePath),hash=digest(raw)
 const local=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const full=local('project.import_file',{data:raw.toString('base64')}).result.id
 const picks=Object.values(e.store.load(full).p.assets).filter(a=>['01-farmhouse','Prop 01-stone-well'].includes(a.name))
 assert.equal(picks.length,2)
 const subset=local('project.export_file',{projectId:full,assetIds:picks.map(a=>a.id)}).result.data
 const projectId=local('project.import_file',{data:subset}).result.id
 e.store.db.close();e=null;server=await testServer(db)
 const call=async(tool,args={})=>{const r=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool,args:{projectId,...args}})});const j=await r.json();assert.ok(j.ok,j.error?.message);return j}
 const inspect=()=>call('workspace.inspect')
 const asset=async id=>(await call('asset.inspect',{assetId:id})).result.asset
 const png=async id=>decode(Buffer.from(await (await fetch(server.url+'/api/preview?'+new URLSearchParams({projectId,assetId:id,frame:'0'}))).arrayBuffer())).data
 const originals=new Map();for(const a of picks)originals.set(a.id,await asset(a.id))
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})
 const reports=[]
 for(const [language,width] of [['en',1440],['az',390]]){
   const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',x=>errors.push(x.message))
   await page.addInitScript(l=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:l})),language)
   await page.goto(server.url+'/?project='+projectId+'&asset='+picks[0].id)
   if(width<740)await page.locator('[data-do=toggleleft]').click()
   await page.locator('[data-do=kitEdit]').click();await page.locator('[data-kit=variant]').click()
   const d=page.getByRole('dialog'),q=n=>d.locator('[name='+n+']'),btn=k=>d.locator('[data-variant='+k+']')
   const before=await inspect(),count=before.result.assets.length
   const palette=picks.map(a=>a.layers.find(l=>l.name.startsWith('Winter')))
   for(const [i,a] of picks.entries()){
     assert.ok(palette[i]&&!palette[i].visible)
     await q('variantSource').selectOption(a.id)
     await page.waitForFunction(()=>!document.querySelector('[name=variantSource]')?.disabled)
     await btn('own').click()
     await page.waitForFunction(x=>document.querySelector('[name=variantDonor]')?.value===x.source&&document.querySelector('[name=variantLayer]')?.value===x.layer&&!document.querySelector('[name=variantSource]')?.disabled,{source:a.id,layer:palette[i].id})
     await q('variantName').fill(language+' '+a.name+' Snow');await q('variantGrowth').check()
     await btn('add').click()
   }
   const waitTool=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const pre=waitTool('workflow.variant_overlay_preview');await btn('preview').click();const review=await (await pre).json();assert.ok(review.ok,review.error?.message)
   await d.locator('[data-variant-review="1"] img').waitFor();assert.ok(await btn('apply').isEnabled())
   assert.equal(review.result.items.length,2);assert.equal((await inspect()).version,before.version)
   await btn('native').click()
   if(output){await d.locator('[data-variant-review="0"]').scrollIntoViewIfNeeded();await page.screenshot({path:join(output,language+'-direct-variants.png')})}
   const apply=waitTool('workflow.variant_overlay_commit');await btn('apply').click();const committed=await (await apply).json();assert.ok(committed.ok,committed.error?.message)
   assert.equal(committed.version,before.version+1);assert.equal((await inspect()).result.assets.length,count+2)
   for(const [i,id] of committed.result.assetIds.entries()){
      const a=await asset(id),original=originals.get(picks[i].id),expected=original.layers.map(l=>l.id===palette[i].id?{...l,visible:true}:l)
      assert.deepEqual(a.layers,expected);assert.deepEqual(a.frames,original.frames);assert.deepEqual(a.anchor,original.anchor)
      assert.equal(digest(await png(id)),review.result.items[i].frames[0].afterSha256)
   }
   for(const [id,a] of originals)assert.deepEqual(await asset(id),a)
   await d.getByRole('button',{name:language==='en'?'Close':'Bağla',exact:true}).click()
   const undo=waitTool('history.undo');await page.locator('[data-do=undo]').click();assert.ok((await (await undo).json()).ok)
   assert.equal((await inspect()).result.assets.length,count);for(const [id,a] of originals)assert.deepEqual(await asset(id),a)
   assert.deepEqual(errors,[]);reports.push({language,width,outputs:2,noExtraDonorAssets:true,oneUndo:true,allOriginalLayersRetained:true,previewRgbaExact:true});await page.close()
 }
 assert.equal(digest(await readFile(archivePath)),hash)
 console.log(JSON.stringify({reports,sourceArchiveUnchanged:true},null,2))
 if(output)await writeFile(join(output,'hidden-variant-browser-proof.json'),JSON.stringify({reports,sourceArchiveUnchanged:true},null,2))
}finally{e?.store.db.close();await browser?.close();await server?.stop();await rm(dir,{recursive:true,force:true})}
