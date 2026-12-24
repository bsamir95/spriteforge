import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
import {translations} from '../../../public/locales.js'
const gallery=await readFile('docs/ANIMATION-GALLERY.md','utf8')
const tags=[...gallery.matchAll(/images\/animation-gallery\/([\w-]+)\.gif/g)].map(m=>m[1]).sort()
assert.equal(tags.length,37)
for(const t of tags){assert.ok(translations['animation-tag:'+t]?.length===2,t);for(const label of translations['animation-tag:'+t])assert.ok(label.trim()&&label!==t,t)}
const out=resolve(process.argv[2]??'sample/character-animation-catalog-audit/ui/evidence');await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'sf-catalog-locale-')),server=await testServer(join(temp,'locale.sqlite')),browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
 await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
 await page.locator('#tabs [data-do=new]').click();await page.getByRole('button',{name:'Build your character',exact:true}).click()
 const dialog=page.getByRole('dialog')
 await dialog.getByRole('button',{name:'Start from a built-in template',exact:true}).click()
 await dialog.locator('[name=facing]').selectOption('right');await dialog.locator('[name=archetype]').selectOption('farmer');await dialog.locator('[name=actionPack]').selectOption('extended')
 const generated=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='generator.create_character')
 await dialog.getByRole('button',{name:'Generate',exact:true}).click();const res=await generated,j=await res.json();assert.ok(j.ok,j.error?.message)
 await dialog.waitFor({state:'hidden'});await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version===v),j.version)
 const version=j.version,records=[]
 for(const [language,i]of [['az',0],['ru',1],['en',-1]]){
  // Actual Preferences UI updates the option display language; stable IDs
  // must remain the same and workspace version must not change.
  await page.locator('[data-do=settings]').click()
  await page.locator('#studio-preferences [name=language]').selectOption(language)
  await page.locator('#studio-preferences [type=submit]').click()
  await page.waitForFunction(l=>document.documentElement.lang===l,language)
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
  const generic=await page.evaluate(async()=>{const {animationLabel,optionLabel}=await import('/i18n.js');return {material:optionLabel('water'),motion:animationLabel('water'),custom:animationLabel('custom-example')}})
  assert.deepEqual(generic,{material:['Su','Вода','water'][i<0?2:i],motion:i<0?'water':translations['animation-tag:water'][i],custom:'custom-example'})
  const timeline=await page.locator('#clip option').evaluateAll(o=>o.filter(x=>x.value).map(x=>({id:x.value,label:x.textContent})))
  assert.deepEqual(timeline.map(x=>x.id).sort(),tags)
  for(const x of timeline)assert.equal(x.label,i===-1?x.id:translations['animation-tag:'+x.id][i],language+' '+x.id)
  await page.locator('#dock [data-do=directionBoard]').click();await dialog.waitFor()
  const board=await dialog.locator('[name=tag] option').evaluateAll(o=>o.filter(x=>x.value).map(x=>({id:x.value,label:x.textContent})))
  assert.deepEqual(board.map(x=>x.id).sort(),tags)
  for(const x of board)assert.equal(x.label,i===-1?x.id:translations['animation-tag:'+x.id][i],language+' '+x.id)
  await dialog.locator('[name=tag]').selectOption('heavy-attack')
  assert.equal(await dialog.locator('[name=tag]').inputValue(),'heavy-attack')
  await page.screenshot({path:join(out,'localized-'+language+'.png')})
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
  const state=await page.evaluate(()=>import('/app.js').then(a=>a.api('workspace.inspect')))
  assert.equal(state.version,version)
  records.push({language,generic,timeline,board,stableIds:true,optionCount:37,projectReadOnly:true})
 }
 assert.deepEqual(errors,[])
 await writeFile(join(out,'locale-after-proof.json'),JSON.stringify({documentedTags:tags,records,errors},null,2))
 console.log('All 37×3 timeline + 37×3 board labels exact; stable API ids; no project writes')
}finally{await browser.close();await server.stop();await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:50})}
