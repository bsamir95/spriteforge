import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'
const output=resolve(process.argv[2]??'output/scene-collision-browser'),server=await testServer(),grid=['11011','11011','11011','11011']
await mkdir(output,{recursive:true})
let browser
try {
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 const report=[]
 for(const [az,width] of [[false,1440],[true,390]]){
  const page=await browser.newPage({viewport:{width,height:950},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>console.error('Request failed',r.url(),r.failure()?.errorText));page.setDefaultTimeout(25000)
  const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const map=(await api('tileset.save',{name:'Collision review '+width,grid,seed:81})).result
  const expectedVersion=(await api('workspace.inspect')).version
  await page.goto(server.url);await page.waitForFunction(async v=>{try{return (await import('/app.js')).s.version===v}catch{return false}},expectedVersion)
  const d=page.getByRole('dialog'),b=(en,a,root=d)=>root.getByRole('button',{name:az?a:en,exact:true}),sel=n=>d.locator('[name='+n+']')
  const pending=tool=>page.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const capture=async(tool,fn)=>{const p=pending(tool);await fn();return (await p).json()}
  const ready=()=>d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  const open=async()=>{await b('Environment','Mühit',page).click();await b('Scene Editor','Səhnə redaktoru').click();await ready()}
  const cell=(x,y)=>d.locator('[data-stage-cell="'+x+','+y+'"]')
  const put=async(x,y)=>{const r=await capture('scene.stage.preview',()=>cell(x,y).click());assert.ok(r.ok,r.error?.message);await ready();return r.result}
  await open()
  await sel('stageMap').selectOption(map.assetId);await ready()
  await d.locator('#stage-terrain-collision summary').click()
  let r=await capture('scene.stage.preview',()=>sel('stageTerrainClass').selectOption('0'))
  assert.ok(!r.ok);assert.match(r.error.message,/Player start is blocked/)
  assert.ok(await b('Save scene','Səhnəni saxla').isDisabled())
  assert.equal(await d.locator('#stage-board [data-blocked]').count(),4)
  await sel('stageMode').selectOption('spawn');await put(0,1)
  await sel('stageMode').selectOption('passable');let preview=await put(2,1)
  assert.deepEqual(preview.scene.terrainCollision,{blockedClass:'0',passable:[[2,1]]})
  assert.equal(await cell(2,1).getAttribute('data-passable'),'')
  assert.equal(await cell(2,1).getAttribute('data-blocked'),null)
  await sel('stageMode').selectOption('blocked');preview=await put(4,0)
  assert.deepEqual(preview.effectiveBlocked,[[2,0],[4,0],[2,2],[2,3]])
  assert.deepEqual(preview.scene.blocked,[[4,0]])
  await sel('stageName').fill('Collision reviewed '+width)
  const saved=await capture('scene.stage.save',()=>b('Save scene','Səhnəni saxla').click())
  assert.ok(saved.ok,saved.error?.message)
  await b('Close','Bağla').click();await open()
  await sel('stageSaved').selectOption(saved.result.assetId)
  const reopened=await capture('scene.stage.preview',()=>b('Open saved scene','Saxlanmış səhnəni aç').click())
  assert.ok(reopened.ok,reopened.error?.message);await ready()
  assert.deepEqual(reopened.result,preview);assert.equal(await sel('stageTerrainClass').inputValue(),'0')
  assert.equal(await cell(2,1).getAttribute('data-passable'),'')
  assert.equal(await d.locator('#stage-board [data-blocked]').count(),4)
  assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth+2),false)
  await d.locator('#stage-terrain-collision').scrollIntoViewIfNeeded()
  await d.screenshot({path:join(output,(az?'az390':'en1440')+'.png')})
  await d.locator('#stage-board').screenshot({path:join(output,(az?'az390':'en1440')+'-board.png')})
  r=await capture('scene.stage.preview',()=>sel('stageTerrainClass').selectOption(''))
  assert.ok(r.ok,r.error?.message)
  assert.equal(r.result.scene.terrainCollision,undefined)
  assert.equal(r.result.effectiveBlocked,undefined)
  assert.equal(await d.locator('#stage-board [data-blocked]').count(),1)
  assert.deepEqual(errors,[])
  report.push({locale:az?'az':'en',width,blockedSpawnGate:true,effectiveBlocked:preview.effectiveBlocked,manual:preview.scene.blocked,bridgeOverride:true,saveReopen:true,manualOnlyRestored:true,noOverflow:true})
  await page.close()
 }
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: EN1440/AZ390 reviewed terrain collision UI, spawn rejection, bridge, manual, save/reopen and disable.')
}finally{await browser?.close();await server.stop()}
