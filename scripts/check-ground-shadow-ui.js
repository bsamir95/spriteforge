import {chromium} from 'playwright'
import {testServer} from './test-server.js'
import {PNG} from 'pngjs'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const target=process.argv[2];if(target)await mkdir(target,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
try{
 for(const [width,locale] of [[1440,'en'],[390,'az']]){
  const s=await testServer(),p=await browser.newPage({viewport:{width,height:900}});p.setDefaultTimeout(8000)
  const errors=[];p.on('pageerror',e=>errors.push(e.message));const wait=tool=>p.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  try{
   await p.goto(s.url)
   const started=p.getByRole('button',{name:'Start here',exact:true});if(await started.isVisible())await started.click()
   const blank=p.getByRole('button',{name:'Start a blank project',exact:true});if(await blank.isVisible()){
    await blank.click();const d=p.getByRole('dialog',{name:'New project'});await d.locator('[name=name]').fill('Ground shadow proof');const pending=wait('project.create');await d.getByRole('button',{name:'Create',exact:true}).click();assert.ok((await(await pending).json()).ok);await d.waitFor({state:'hidden'})
   }
   const png=new PNG({width:48,height:24});for(let y=8;y<15;y++)for(let x=5;x<43;x++)png.data.set([128,80,50,255],(y*48+x)*4)
   const load=wait('image.import');await p.locator('#import').setInputFiles({name:'Ground log.png',mimeType:'image/png',buffer:PNG.sync.write(png)});const loaded=await(await load).json();assert.ok(loaded.ok,loaded.error?.message)
   if(locale==='az'){await p.evaluate(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})));await p.reload()}
   const heading=locale==='az'?'Piksel effektləri':'Pixel effects'
   const entry=p.locator('[data-do=pixelEffects]')
   if(!await entry.isVisible()){
    const props=p.locator('[data-do=properties]')
    if(!await props.isVisible())await p.locator('[data-do=toggleright]').click()
    await props.click()
   }
   await entry.click();const d=p.getByRole('dialog',{name:heading});await d.waitFor()
   const type=d.locator('select').first();await type.selectOption('ground-shadow')
   const h=d.getByLabel(locale==='az'?'Təxmini hündürlük (piksel)':'Estimated height (px)',{exact:true});await h.fill('5')
   const pending=wait('pixel_effect.preview');await d.getByRole('button',{name:locale==='az'?'Effektə bax':'Preview effect',exact:true}).click();const response=await(await pending).json();assert.ok(response.ok,response.error?.message);assert.equal(response.result.groundShadow.estimatedHeight,5)
   const save=d.getByRole('button',{name:locale==='az'?'Ayrıca kölgə yarat':'Create shadow companion',exact:true});assert.equal(await save.isDisabled(),false)
   if(target)await d.screenshot({path:target+'/ground-shadow-'+locale+width+'.png'})
   const commit=wait('pixel_effect.apply');await save.click();const saved=await(await commit).json();assert.ok(saved.ok,saved.error?.message);assert.notEqual(saved.result.assetId,loaded.result.assetId);assert.deepEqual(saved.result.groundShadow.anchor,response.result.groundShadow.anchor)
   assert.deepEqual(errors,[]);console.log('PASS',locale,width,'ground shadow preview and companion save')
  }finally{await p.close();await s.stop()}
 }
}finally{await browser.close()}
