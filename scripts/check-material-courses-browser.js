import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const server=await testServer();let browser
const palette=['#614837','#9c7652','#705137','#bd9569','#d3aa7d']
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
 const errors=[]
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:960}})
  page.on('pageerror',e=>{console.log('PAGE ERROR',e.message);errors.push(e.message)});page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())})
  page.setDefaultTimeout(7000); console.log('width',width)
  if(width===390)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  await page.goto(server.url);await page.waitForSelector('#canvas[data-ready]')
  const change=(tool,args,open=false)=>page.evaluate(async ([tool,args,open])=>(await import('/app.js')).change(tool,args,open),[tool,args,open])
  const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
  await change('style.update',{patch:{palette,locked:true}})
  async function create(name,open){
   const a=await change('asset.create',{name,width:64,height:64},open),args={assetId:a.assetId,layerId:a.asset.layers[0].id}
   await change('draw.stroke',{...args,kind:'polygon',filled:true,color:palette[1],points:[[9,9],[54,9],[54,48],[9,48]]})
   await change('selection.create_mask',{assetId:args.assetId,mode:'rectangle',x:10,y:10,width:43,height:37})
   return args
  }
  const expected=await create('Core expected '+width,false)
  await change('draw.material_courses',{...expected,baseColors:[palette[1]],joint:palette[2],highlight:palette[3]})
  const actual=await create('UI courses '+width,true)
  const read=id=>api('render.preview',{assetId:id})
  const before=await read(actual.assetId)
  await page.waitForFunction(id=>document.querySelector('#canvas').dataset.ready?.includes(id),actual.assetId)
  const click=key=>page.locator('[data-do="'+key+'"]').click()
  if(width===390)await click('toggleright');await click('properties');await click('pixelEffects')
  console.log('effects open')
  const az=width===390, name=az?'Material tikişləri':'Material courses'
  await page.getByRole('button',{name,exact:true}).click()
  const dialog=page.getByRole('dialog',{name,exact:true})
  await dialog.getByRole('checkbox',{name:palette[1],exact:true}).check()
  await dialog.getByLabel(az?'Tikiş rəngi':'Joint color',{exact:true}).selectOption(palette[2])
  await dialog.getByLabel(az?'İstəyə görə işıq rəngi':'Optional highlight color',{exact:true}).selectOption(palette[3])
  const apply=dialog.getByRole('button',{name:az?'Material tikişlərini tətbiq et':'Apply material courses'})
  assert.equal(await apply.isDisabled(),true)
  await dialog.getByRole('button',{name:az?'Effektə bax':'Preview effect',exact:true}).click()
  await apply.waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
  console.log("preview unlocked")
  const afterPreview=await read(actual.assetId);assert.equal(afterPreview.version,before.version);assert.equal(afterPreview.result.data,before.result.data)
  // Parameter change invalidates approval.
  const spacing=dialog.getByLabel(az?'Sıra aralığı (px)':'Course spacing (px)',{exact:true})
  await spacing.fill('8');assert.ok(await apply.isDisabled());await spacing.fill('7')
  await dialog.getByRole('button',{name:az?'Effektə bax':'Preview effect',exact:true}).click()
  await page.waitForFunction(()=>!document.querySelector('dialog[open] button.primary').disabled)
  if(process.argv[2])await page.screenshot({path:process.argv[2]+'-'+width+'.png'})
  await apply.click();await dialog.waitFor({state:'hidden'})
  const final=await read(actual.assetId);assert.equal(final.version,before.version+1);assert.equal(final.result.data,(await read(expected.assetId)).result.data)
  await change('history.undo');assert.equal((await read(actual.assetId)).result.data,before.result.data)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.close()
 }
 assert.deepEqual(errors,[]);console.log('PASS: desktop and AZ 390px material courses preview/commit/undo exact core; parameters invalidate approval.')
}finally{await browser?.close();await server.stop()}
