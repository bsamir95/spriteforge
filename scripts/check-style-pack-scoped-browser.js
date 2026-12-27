// Optional real user project archive (not copied into the repository).
import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {studio} from '../sdk.js'
import {testServer} from './test-server.js'
const path=process.argv[2],out=process.argv[3]
if(out)await mkdir(out,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'sf-pack-ui-')),database=join(dir,'qa.sqlite'),sdk=studio({database})
let s,browser
try{
 s=await testServer(database)
 const go=async(tool,args={})=>{const r=await sdk.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const projectId=path?(await go('project.import_file',{data:(await readFile(path)).toString('base64')})).result.id:'woodland'
 const before=(await go('workspace.inspect',{projectId})).version
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const [lang,width,menu,profile,title,start,next] of [
  ['en',1440,'Palette options','Portable style profile','Production pack preflight','Review pack from start','Next review page'],
  ['az',390,'Palitra seçimləri','Daşına bilən üslub profili','Asset paketinin ilkin yoxlanışı','Paketi əvvəldən yoxla','Növbəti yoxlama səhifəsi'],
 ]){
  const page=await browser.newPage({viewport:{width,height:900}})
  await page.addInitScript(lang=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:lang})),lang)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(s.url+'/?project='+projectId)
  if(width<740)await page.locator('[data-do=toggleright]').click()
  await page.getByRole('button',{name:menu,exact:true}).click()
  await page.getByRole('button',{name:profile,exact:true}).click()
  const dialog=page.getByRole('dialog',{name:profile})
  await dialog.getByText(title,{exact:true}).click()
  const response=()=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool==='quality.review_style_pack')
  const run=async(name)=>{const pending=response();await dialog.getByRole('button',{name,exact:true}).click();return (await (await pending).json())}
  const first=await run(start);assert.ok(first.ok,first.error?.message)
  await dialog.getByText(first.result.assetSummary[0].name,{exact:true}).waitFor()
  assert.equal(first.result.page.offset,0);assert.equal(first.result.reviewedVersion,before)
  await dialog.getByText(first.result.assetSummary[0].name,{exact:true}).scrollIntoViewIfNeeded()
  if(out)await page.screenshot({path:join(out,lang+'-preflight.png')})
  if(first.result.page.nextCursor){
   const second=await run(next);assert.ok(second.ok,second.error?.message)
   assert.equal(second.result.page.offset,first.result.page.reviewedFrames)
   assert.equal(second.result.reviewedVersion,before)
   await dialog.getByText(second.result.assetSummary[0].name,{exact:true}).waitFor()
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
 assert.equal((await go('workspace.inspect',{projectId})).version,before)
 console.log(JSON.stringify({browser:'EN1440/AZ390 actual profile dialog and paged read-only review',projectId,version:before}))
}finally{await browser?.close();await s?.stop();sdk.close();await rm(dir,{recursive:true,force:true})}
