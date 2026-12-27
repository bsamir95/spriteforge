import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { Engine } from '../core/index.js'
import { testServer } from './test-server.js'
import { createFrameArtworkFixture } from './frame-artwork-copy-fixture.js'

const dir=mkdtempSync(join(tmpdir(),'sf-artwork-browser-')),db=join(dir,'studio.sqlite')
const e=new Engine(db)
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
let browser,server
try{
 const fixtures=[]
 for(const [locale,mode] of [['en','explicit'],['az','base']])fixtures.push({locale,...await createFrameArtworkFixture(call,mode)})
 server=await testServer(db)
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const fixture of fixtures){
  const {locale,assetId,layerId}=fixture,state=()=>e.store.load('woodland')
  const ctx=await browser.newContext({viewport:{width:locale==='en'?1440:390,height:900}})
  const page=await ctx.newPage(),errors=[]
  page.setDefaultTimeout(12000);page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(language=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language})),locale)
  await page.goto(server.url+'/?asset='+encodeURIComponent(assetId))
  await page.waitForFunction(async id=>(await import('/app.js')).s.id===id&&!!(await import('/app.js')).s.p,assetId)
  const t=(key,args={})=>page.evaluate(async ([key,args])=>(await import('/i18n.js')).t(key,args),[key,args])
  await page.getByRole('button',{name:await t('Animation'),exact:true}).click()
  await page.locator('[data-do="frameSelectionMode"]').click()
  await page.locator('[data-do="frame:1"]').click()
  await page.locator('[data-do="frame:3"]').click({modifiers:['Control']})
  assert.equal(await page.locator('.frames button[aria-pressed=true]').count(),2)
  const openDialog=async()=>{
    await page.locator('[data-do="editSelected"]').click()
    const d=page.getByRole('dialog')
    await d.locator('select[name=operation]').selectOption('copy-artwork')
    await d.locator('select[name=artworkLayer]').selectOption(layerId)
    await d.locator('select[name=artworkSource]').selectOption('0')
    assert.equal(await d.locator('[data-artwork-copy-count]').textContent(),await t('{count} target frames · one Undo',{count:2}))
    assert.equal(await d.locator('select[name=artworkSource] option[value="1"],select[name=artworkSource] option[value="3"]').count(),0)
    return d
  }
  const initial=state(),initialAsset=initial.p.assets[assetId]
  let dialog=await openDialog()
  if(process.env.SPRITEFORGE_ARTWORK_PROOF_DIR)await page.screenshot({path:join(process.env.SPRITEFORGE_ARTWORK_PROOF_DIR,'frame-artwork-copy-'+locale+'.png')})
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  assert.deepEqual(state(),initial,'cancel makes no revision')
  dialog=await openDialog()
  call('asset.update',{assetId,patch:{description:'External edit before commit'}})
  let stale=state()
  await dialog.locator('.actions .primary').click()
  await dialog.locator('#err').waitFor({state:'visible'})
  await page.waitForFunction(()=>document.querySelector('dialog #err')?.textContent?.length>0)
  assert.deepEqual(state(),stale,'stale plan should make no revision')
  await page.keyboard.press('Escape')
  await page.goto(server.url+'/?asset='+encodeURIComponent(assetId))
  await page.waitForFunction(async id=>(await import('/app.js')).s.id===id&&!!(await import('/app.js')).s.p,assetId)
  await page.getByRole('button',{name:await t('Animation'),exact:true}).click()
  await page.locator('[data-do="frameSelectionMode"]').click()
  await page.locator('[data-do="frame:1"]').click();await page.locator('[data-do="frame:3"]').click({modifiers:['Control']})
  dialog=await openDialog()
  const before=state(),a=before.p.assets[assetId]
  const donor=a.frames[0].overrides[layerId]?.pixels??a.layers[0].pixels
  await dialog.locator('.actions .primary').click()
  await dialog.waitFor({state:'hidden'})
  const after=state(),b=after.p.assets[assetId]
  assert.equal(after.row.version,before.row.version+1)
  for(let i=0;i<6;i++){
   const expected=structuredClone(a.frames[i])
   if([1,3].includes(i)){expected.overrides[layerId]={...expected.overrides[layerId],pixels:donor};delete expected.overrides[layerId].celLink}
   assert.deepEqual(b.frames[i],expected)
  }
  call('history.undo')
  assert.deepEqual(state().p,before.p)
  assert.deepEqual(errors,[])
  await ctx.close()
  console.log(locale+' actual browser: cancel, stale, exact two nonadjacent target cels, one Undo')
 }
}finally{await browser?.close();await server?.stop();e.store.db.close();rmSync(dir,{recursive:true,force:true})}
